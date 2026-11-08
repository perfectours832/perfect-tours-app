#!/usr/bin/env bash
set -euo pipefail

# This runner starts a disposable, network-isolated local database. It never reads
# app credentials, connects to Supabase, publishes a port, or mounts customer data.
script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_dir="$(cd -- "$script_dir/.." && pwd)"
container_name="perfect-tours-feedback-postgres-test-$$-$RANDOM"
image="postgres:17-alpine"
log_dir="$(mktemp -d "${TMPDIR:-/tmp}/perfect-tours-db-test.XXXXXX")"

db_docker() {
  env -u DOCKER_HOST -u DOCKER_CONTEXT -u DOCKER_TLS -u DOCKER_TLS_VERIFY -u DOCKER_CERT_PATH \
    docker --host=unix:///var/run/docker.sock "$@"
}

cleanup() {
  db_docker rm -f "$container_name" >/dev/null 2>&1 || true
  rm -rf -- "$log_dir"
}
trap cleanup EXIT INT TERM

db_docker info --format '{{.ServerVersion}}' >/dev/null
if ! db_docker image inspect "$image" >/dev/null 2>&1; then
  db_docker pull "$image"
fi
db_docker run --detach --rm --name "$container_name" --network none \
  -e POSTGRES_PASSWORD=synthetic-local-database-test-only \
  -e POSTGRES_DB=feedback_test "$image" >/dev/null

ready=false
for _ in {1..60}; do
  if db_docker exec "$container_name" psql -X -U postgres -d feedback_test -c 'SELECT 1' >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 1
done
if [[ "$ready" != true ]]; then
  db_docker logs "$container_name"
  echo 'Disposable PostgreSQL test database did not become ready.' >&2
  exit 1
fi

run_sql() {
  local database_name="$1"
  db_docker exec -i "$container_name" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d "$database_name"
}

run_sql feedback_test < "$repo_dir/test/database/fixture.sql"
run_sql feedback_test < "$repo_dir/supabase/migrations/20261106070833_perfect_tours_feedback_v1.sql"
run_sql feedback_test < "$repo_dir/test/database/assertions.sql"

run_sql feedback_test < "$repo_dir/test/database/vacation-fixture.sql"
run_sql feedback_test < "$repo_dir/supabase/migrations/20261108015359_vacation_presentation_drafts.sql"
run_sql feedback_test < "$repo_dir/test/database/vacation-assertions.sql"

# Exercise real row-lock contention, rather than merely replaying stale calls.
# Publisher A consumes the draft but holds its transaction open. Publisher B
# must block on A's trip row, then reject the consumed revisions after A commits.
run_sql feedback_test <<'SQL'
CREATE TABLE test_support.publish_race_context AS
SELECT id AS trip_id, updated_at AS public_revision, NULL::timestamptz AS draft_revision
FROM public.trips WHERE id='10000000-0000-0000-0000-000000000001';
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',false);
UPDATE test_support.publish_race_context r SET draft_revision =
  (public.pt_trip_save_draft(r.trip_id,'{"hotel_name":"Concurrent publication TEST ONLY"}',r.public_revision,NULL)->'draft'->>'updated_at')::timestamptz;
GRANT SELECT ON test_support.publish_race_context TO authenticated;
SQL
mkfifo "$log_dir/publisher-a.sql"
db_docker exec -i "$container_name" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d feedback_test \
  < "$log_dir/publisher-a.sql" > "$log_dir/publisher-a.log" 2>&1 &
publisher_a_pid=$!
exec 3> "$log_dir/publisher-a.sql"
cat >&3 <<'SQL'
SET application_name='pt_vacation_publisher_a_starting';
BEGIN;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',false);
SELECT public.pt_trip_publish_draft(trip_id,public_revision,draft_revision) FROM test_support.publish_race_context;
SET application_name='pt_vacation_publisher_a';
SQL
publisher_a_ready=false
for _ in {1..100}; do
  observed="$(db_docker exec "$container_name" psql -X -At -U postgres -d feedback_test -c \
    "SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='pt_vacation_publisher_a' AND state='idle in transaction')")"
  if [[ "$observed" == 't' ]]; then publisher_a_ready=true; break; fi
  if ! kill -0 "$publisher_a_pid" 2>/dev/null; then break; fi
  sleep .05
done
if [[ "$publisher_a_ready" != true ]]; then
  cat "$log_dir/publisher-a.log"
  echo 'Publisher A did not reach the controlled transaction barrier.' >&2
  exit 1
fi
db_docker exec -i "$container_name" psql -X -q -v ON_ERROR_STOP=1 -v VERBOSITY=verbose -U postgres -d feedback_test \
  > "$log_dir/publisher-b.log" 2>&1 3>&- <<'SQL' &
SET application_name='pt_vacation_publisher_b';
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',false);
SELECT public.pt_trip_publish_draft(trip_id,public_revision,draft_revision) FROM test_support.publish_race_context;
SQL
publisher_b_pid=$!
publisher_b_blocked=false
for _ in {1..100}; do
  observed="$(db_docker exec "$container_name" psql -X -At -U postgres -d feedback_test -c \
    "SELECT EXISTS(SELECT 1 FROM pg_stat_activity a JOIN pg_stat_activity b ON a.pid=ANY(pg_blocking_pids(b.pid)) WHERE a.application_name='pt_vacation_publisher_a' AND b.application_name='pt_vacation_publisher_b' AND b.wait_event_type='Lock')")"
  if [[ "$observed" == 't' ]]; then publisher_b_blocked=true; break; fi
  if ! kill -0 "$publisher_b_pid" 2>/dev/null; then break; fi
  sleep .05
done
if [[ "$publisher_b_blocked" != true ]]; then
  cat "$log_dir/publisher-a.log" "$log_dir/publisher-b.log"
  echo 'Publisher B did not block on the first publisher trip lock.' >&2
  exit 1
fi
printf 'COMMIT;\n' >&3
exec 3>&-
wait "$publisher_a_pid"
if wait "$publisher_b_pid"; then
  echo 'The second concurrent publisher unexpectedly succeeded.' >&2
  exit 1
fi
if [[ "$(< "$log_dir/publisher-b.log")" != *'40001'* ]]; then
  cat "$log_dir/publisher-b.log"
  echo 'Concurrent publication failed without the expected revision-conflict code.' >&2
  exit 1
fi
run_sql feedback_test <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.trips t JOIN test_support.publish_race_context r ON r.trip_id=t.id
    WHERE t.hotel_name='Concurrent publication TEST ONLY' AND t.updated_at>r.public_revision)
    OR EXISTS(SELECT 1 FROM public.pt_trip_drafts d JOIN test_support.publish_race_context r ON r.trip_id=d.trip_id) THEN
    RAISE EXCEPTION 'Concurrent publication did not produce one published trip and consume its draft.';
  END IF;
END $$;
SQL
echo 'PASS: concurrent publishers serialize on the trip row and only one can publish the draft'

# A failed preflight must leave every feedback object unapplied.
for scenario in rls_disabled wrong_itinerary_type; do
  database_name="feedback_preflight_$scenario"
  db_docker exec "$container_name" createdb -U postgres "$database_name"
  # Fixture roles are cluster-wide and already exist in the main database.
  sed '/^CREATE ROLE anon NOLOGIN;$/d; /^CREATE ROLE authenticated NOLOGIN;$/d' \
    "$repo_dir/test/database/fixture.sql" | run_sql "$database_name"
  if [[ "$scenario" == rls_disabled ]]; then
    run_sql "$database_name" <<'SQL'
ALTER TABLE public.trips DISABLE ROW LEVEL SECURITY;
SQL
  else
    run_sql "$database_name" <<'SQL'
ALTER TABLE public.trips ALTER COLUMN itinerary TYPE text USING itinerary::text;
SQL
  fi
  if run_sql "$database_name" < "$repo_dir/supabase/migrations/20261106070833_perfect_tours_feedback_v1.sql" >"$log_dir/$scenario.log" 2>&1; then
    echo "Expected migration preflight to reject $scenario." >&2
    exit 1
  fi
  remaining="$(run_sql "$database_name" <<'SQL'
SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname LIKE 'pt_feedback_%';
SQL
  )"
  if [[ "$remaining" != *'0'* ]]; then
    echo "Preflight failure left feedback objects behind: $scenario" >&2
    exit 1
  fi
  echo "PASS: migration preflight fails atomically for $scenario"
done

# The second migration also fails atomically before adding presentation fields,
# draft storage or changing the legacy public reader.
for scenario in rls_disabled wrong_cover_focus_type; do
  database_name="vacation_preflight_$scenario"
  db_docker exec "$container_name" createdb -U postgres "$database_name"
  sed '/^CREATE ROLE anon NOLOGIN;$/d; /^CREATE ROLE authenticated NOLOGIN;$/d' \
    "$repo_dir/test/database/fixture.sql" | run_sql "$database_name"
  run_sql "$database_name" < "$repo_dir/supabase/migrations/20261106070833_perfect_tours_feedback_v1.sql"
  run_sql "$database_name" < "$repo_dir/test/database/vacation-fixture.sql"
  if [[ "$scenario" == rls_disabled ]]; then
    run_sql "$database_name" <<'SQL'
ALTER TABLE public.trips DISABLE ROW LEVEL SECURITY;
SQL
  else
    run_sql "$database_name" <<'SQL'
ALTER TABLE public.trips ADD COLUMN cover_focus_x text;
SQL
  fi
  if run_sql "$database_name" < "$repo_dir/supabase/migrations/20261108015359_vacation_presentation_drafts.sql" >"$log_dir/vacation_$scenario.log" 2>&1; then
    echo "Expected vacation migration preflight to reject $scenario." >&2
    exit 1
  fi
  run_sql "$database_name" <<'SQL'
DO $$ BEGIN
  IF to_regclass('public.pt_trip_drafts') IS NOT NULL
     OR EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname LIKE '%pt_trip_%')
     OR EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid='public.trips'::regclass AND NOT attisdropped
       AND attname IN ('cover_image_url','cover_focus_y','destination_timezone'))
     OR (SELECT count(*)<>1 FROM public.get_public_trip('22222222222222222222222222222222')) THEN
    RAISE EXCEPTION 'Vacation preflight failure left partial presentation/draft objects or changed the legacy reader.';
  END IF;
END $$;
SQL
  echo "PASS: vacation migration preflight fails atomically for $scenario"
done
echo 'Disposable local PostgreSQL feedback and vacation checks passed.'
