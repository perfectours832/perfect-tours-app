\set ON_ERROR_STOP on
SELECT set_config('test.assertions','0',false);
CREATE FUNCTION test_support.expect_state(p_sql text,p_state text,p_label text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE <> p_state THEN RAISE EXCEPTION 'FAIL: %: expected %, got % (%)',p_label,p_state,SQLSTATE,SQLERRM; END IF;
    PERFORM test_support.assert_true(true,p_label); RETURN;
  END;
  RAISE EXCEPTION 'FAIL: expected SQLSTATE %: %',p_state,p_label;
END;
$$;
GRANT EXECUTE ON FUNCTION test_support.expect_state(text,text,text) TO anon,authenticated;
SELECT test_support.assert_true(
  NOT EXISTS(SELECT 1 FROM public.trips WHERE cover_image_url IS NOT NULL OR cover_focus_x IS NOT NULL OR cover_focus_y IS NOT NULL OR destination_timezone IS NOT NULL)
  AND NOT EXISTS((SELECT to_jsonb(t)-ARRAY['cover_image_url','cover_focus_x','cover_focus_y','destination_timezone'] FROM public.trips t EXCEPT SELECT original FROM test_support.before_vacation_trips)
    UNION ALL (SELECT original FROM test_support.before_vacation_trips EXCEPT SELECT to_jsonb(t)-ARRAY['cover_image_url','cover_focus_x','cover_focus_y','destination_timezone'] FROM public.trips t)),
  'additive migration leaves every original trip field unchanged and settings null');
SELECT test_support.assert_true(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.pt_trip_drafts'::regclass)
  AND NOT has_table_privilege('anon','public.pt_trip_drafts','SELECT,INSERT,UPDATE,DELETE')
  AND NOT has_table_privilege('authenticated','public.pt_trip_drafts','SELECT,INSERT,UPDATE,DELETE'),
  'working drafts enable RLS and deny direct client table access');
SELECT test_support.assert_true(
  (SELECT count(*)=4 AND bool_and(prosecdef AND proconfig @> ARRAY['search_path=""'])
    FROM pg_proc WHERE oid IN ('public.pt_trip_get_draft(uuid)'::regprocedure,'public.pt_trip_save_draft(uuid,jsonb,timestamptz,timestamptz)'::regprocedure,
      'public.pt_trip_publish_draft(uuid,timestamptz,timestamptz)'::regprocedure,'public.pt_trip_discard_draft(uuid,timestamptz)'::regprocedure))
  AND NOT EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
    WHERE p.pronamespace='public'::regnamespace AND p.proname LIKE 'pt_trip_%' AND a.grantee=0 AND a.privilege_type='EXECUTE'),
  'all four draft entrypoints use empty search paths and revoke PUBLIC execution');
SELECT set_config('test.base_revision',updated_at::text,false),set_config('test.original_itinerary',itinerary::text,false),
  set_config('test.original_trip',to_jsonb(t)::text,false)
  FROM public.trips t WHERE id='10000000-0000-0000-0000-000000000001';

SET ROLE anon;
SELECT set_config('request.jwt.claim.sub','',false);
SELECT test_support.expect_state($sql$SELECT * FROM public.pt_trip_drafts$sql$,'42501','anonymous direct draft read is denied');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_get_draft('10000000-0000-0000-0000-000000000001')$sql$,'42501','anonymous draft RPC is denied');
SELECT test_support.assert_true((SELECT count(*)=0 FROM public.get_public_trip('22222222222222222222222222222222')),
  'legacy public reader now withholds unpublished trips');
SELECT test_support.assert_true((SELECT count(*)=0 FROM public.get_public_trip('44444444444444444444444444444444')),
  'legacy public reader withholds unowned trips');
SELECT test_support.assert_true((SELECT count(*)=1 FROM public.get_public_trip('11111111111111111111111111111111'))
  AND NOT (SELECT to_jsonb(t) ?| ARRAY['owner_id','client_phone','future_private_field'] FROM public.get_public_trip('11111111111111111111111111111111') t),
  'legacy published reader retains exact public-only return shape');
SELECT test_support.assert_true((SELECT count(*)=20 FROM jsonb_object_keys(public.pt_feedback_public_trip('11111111111111111111111111111111')))
  AND NOT(public.pt_feedback_public_trip('11111111111111111111111111111111') ?| ARRAY['data','draft','owner_id','client_phone','future_private_field']),
  'current public reader adds four presentation fields without private data');
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',false);
SELECT test_support.expect_state($sql$SELECT public.pt_trip_get_draft('10000000-0000-0000-0000-000000000001')$sql$,'42501','another owner cannot read working draft');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{}',NULL,NULL)$sql$,'42501','another owner cannot save working draft');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_publish_draft('10000000-0000-0000-0000-000000000001',NULL,NULL)$sql$,'42501','another owner cannot publish working draft');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_discard_draft('10000000-0000-0000-0000-000000000001',NULL)$sql$,'42501','another owner cannot discard working draft');
SELECT set_config('request.jwt.claim.sub','',false);
SELECT test_support.expect_state($sql$SELECT public.pt_trip_get_draft('10000000-0000-0000-0000-000000000001')$sql$,'42501','authenticated role without verified user is denied');
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',false);
SELECT test_support.expect_state($sql$SELECT * FROM public.pt_trip_drafts$sql$,'42501','owner also uses RPC rather than direct draft table access');
SELECT test_support.assert_true(public.pt_trip_get_draft('10000000-0000-0000-0000-000000000001')='{"version":1,"draft":null}'::jsonb,
  'owning agent receives explicit empty draft envelope');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{}','2020-01-01',NULL)$sql$,'40001','stale public revision cannot save a draft');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{}',current_setting('test.base_revision')::timestamptz,now())$sql$,'40001','absent draft rejects non-null expected draft revision');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"owner_id":"20000000-0000-0000-0000-000000000002"}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','draft cannot spoof ownership');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"updated_at":"2020-01-01"}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','server revision field cannot enter draft payload');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','[]',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','non-object draft payload is rejected');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"cover_image_url":"javascript:alert(1)"}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','unsafe cover protocol is rejected');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"cover_image_url":"https://user:password@image.example.test/cover.jpg"}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','credential-bearing cover URL is rejected');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"cover_image_url":"data:image/svg+xml;base64,PHN2Zz4="}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','active inline image formats are rejected');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001',jsonb_build_object('cover_image_url','data:image/jpeg;base64,'||repeat('A',750000)),current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','oversized cover data is rejected before persistence');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"cover_image_url":"data:image/jpeg;base64,abc"}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','malformed base64 cover is rejected');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"cover_focus_x":101}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','focus outside crop bounds is rejected');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"cover_focus_x":"50"}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','focus rejects ambiguous text values');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"destination_timezone":"Invalid/City"}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','unknown destination timezone is rejected');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"end_date":"2026-11-09"}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','return before departure is rejected');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"start_date":"2026-02-30"}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'22023','nonexistent calendar date is rejected');
SELECT test_support.expect_state($sql$UPDATE public.trips SET cover_focus_y=-1 WHERE id='10000000-0000-0000-0000-000000000001'$sql$,'23514','direct owner writes also enforce crop bounds');
SELECT test_support.expect_state($sql$UPDATE public.trips SET destination_timezone='Invalid/City' WHERE id='10000000-0000-0000-0000-000000000001'$sql$,'23514','direct owner writes also enforce timezone validity');
SELECT set_config('test.draft_revision',(public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001',
  '{"hotel_name":"Private unsent synthetic hotel","cover_image_url":"https://images.example.test/cover.jpg","cover_focus_x":25,"cover_focus_y":80,"destination_timezone":"Europe/Rome"}',
  current_setting('test.base_revision')::timestamptz,NULL)->'draft'->>'updated_at'),false);
SELECT test_support.assert_true(public.pt_trip_get_draft('10000000-0000-0000-0000-000000000001')->'draft'->'data'->>'hotel_name'='Private unsent synthetic hotel',
  'working draft survives a separate read by its owner');
SELECT test_support.assert_true((SELECT to_jsonb(t)=current_setting('test.original_trip')::jsonb FROM public.trips t WHERE id='10000000-0000-0000-0000-000000000001'),
  'saving a working draft leaves public trip and its revision exactly unchanged');
RESET ROLE;
SET ROLE anon;
SELECT test_support.assert_true(public.pt_feedback_public_trip('11111111111111111111111111111111')->>'cover_image_url' IS NULL
  AND public.pt_feedback_public_trip('11111111111111111111111111111111')->>'hotel_name' IS NULL,
  'public customer sees none of the unsent draft cover or hotel');
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',false);
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{}',current_setting('test.base_revision')::timestamptz,NULL)$sql$,'40001','a second editor cannot overwrite an existing draft without its revision');
SELECT set_config('test.next_draft_revision',(public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001',
  jsonb_build_object('hotel_name','Published synthetic hotel','itinerary',current_setting('test.original_itinerary')::jsonb,
    'documents','[{"name":"Synthetic ticket","url":"https://documents.example.test/test.pdf","private_metadata":{"retain":true}}]'::jsonb,
    'cover_image_url','data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO2J9yQAAAAASUVORK5CYII=',
    'cover_focus_x',25,'cover_focus_y',80,'destination_timezone','Europe/Rome'),
  current_setting('test.base_revision')::timestamptz,current_setting('test.draft_revision')::timestamptz)->'draft'->>'updated_at'),false);
SELECT test_support.assert_true(current_setting('test.next_draft_revision')::timestamptz>current_setting('test.draft_revision')::timestamptz,
  'consecutive saves produce a new monotonic draft revision');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_publish_draft('10000000-0000-0000-0000-000000000001',current_setting('test.base_revision')::timestamptz,current_setting('test.draft_revision')::timestamptz)$sql$,'40001','publishing rejects an older working draft revision');
SELECT set_config('test.published_revision',(public.pt_trip_publish_draft('10000000-0000-0000-0000-000000000001',
  current_setting('test.base_revision')::timestamptz,current_setting('test.next_draft_revision')::timestamptz)->'trip'->>'updated_at'),false);
SELECT test_support.assert_true(public.pt_trip_get_draft('10000000-0000-0000-0000-000000000001')->'draft'='null'::jsonb,
  'publishing atomically consumes the working draft');
SELECT test_support.assert_true((SELECT hotel_name='Published synthetic hotel' AND itinerary=current_setting('test.original_itinerary')::jsonb
  AND documents->0->'private_metadata'='{"retain":true}'::jsonb AND future_private_field='SYNTHETIC-PRIVATE-CANARY'
  AND owner_id='20000000-0000-0000-0000-000000000001' AND public_id='11111111111111111111111111111111'
  FROM public.trips WHERE id='10000000-0000-0000-0000-000000000001'),
  'publish retains legacy itinerary metadata unknown columns and protected identity');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_publish_draft('10000000-0000-0000-0000-000000000001',current_setting('test.base_revision')::timestamptz,current_setting('test.next_draft_revision')::timestamptz)$sql$,'40001','repeating an already-consumed publish cannot replay old content');
RESET ROLE;
SET ROLE anon;
SELECT test_support.assert_true(public.pt_feedback_public_trip('11111111111111111111111111111111')->>'cover_focus_x'='25'
  AND public.pt_feedback_public_trip('11111111111111111111111111111111')->>'destination_timezone'='Europe/Rome'
  AND NOT (public.pt_feedback_public_trip('11111111111111111111111111111111') ?| ARRAY['draft','data','client_phone','owner_id','future_private_field']),
  'published presentation settings become visible through explicit public fields only');
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',false);
SELECT set_config('test.stale_draft_revision',(public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{"hotel_name":"Stale saved edit"}',
  current_setting('test.published_revision')::timestamptz,NULL)->'draft'->>'updated_at'),false);
RESET ROLE;
UPDATE public.trips SET itinerary='"Synthetic newly approved legacy itinerary"',updated_at=clock_timestamp()
  WHERE id='10000000-0000-0000-0000-000000000001';
SELECT set_config('test.approved_revision',updated_at::text,false) FROM public.trips WHERE id='10000000-0000-0000-0000-000000000001';
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',false);
SELECT test_support.expect_state($sql$SELECT public.pt_trip_publish_draft('10000000-0000-0000-0000-000000000001',current_setting('test.published_revision')::timestamptz,current_setting('test.stale_draft_revision')::timestamptz)$sql$,'40001','feedback-approved public revision prevents publishing an older saved draft');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_save_draft('10000000-0000-0000-0000-000000000001','{}',current_setting('test.approved_revision')::timestamptz,current_setting('test.stale_draft_revision')::timestamptz)$sql$,'40001','stale draft cannot silently rebase over a newer approved itinerary');
SELECT test_support.expect_state($sql$SELECT public.pt_trip_discard_draft('10000000-0000-0000-0000-000000000001',current_setting('test.draft_revision')::timestamptz)$sql$,'40001','discard also protects against deleting a newer draft');
SELECT test_support.assert_true(public.pt_trip_discard_draft('10000000-0000-0000-0000-000000000001',current_setting('test.stale_draft_revision')::timestamptz)='{"version":1,"draft":null}'::jsonb,
  'owner can explicitly discard a stale draft without modifying the public trip');
SELECT test_support.assert_true((SELECT updated_at=current_setting('test.approved_revision')::timestamptz AND itinerary='"Synthetic newly approved legacy itinerary"'::jsonb
  FROM public.trips WHERE id='10000000-0000-0000-0000-000000000001'),
  'rejected publication and discard preserve the newer approved itinerary');
-- A legacy string remains a string when unrelated fields are published.
SELECT set_config('test.legacy_base',updated_at::text,false) FROM public.trips WHERE id='10000000-0000-0000-0000-000000000006';
SELECT set_config('test.legacy_draft',(public.pt_trip_save_draft('10000000-0000-0000-0000-000000000006','{"hotel_name":"Legacy synthetic hotel"}',
  current_setting('test.legacy_base')::timestamptz,NULL)->'draft'->>'updated_at'),false);
SELECT public.pt_trip_publish_draft('10000000-0000-0000-0000-000000000006',current_setting('test.legacy_base')::timestamptz,current_setting('test.legacy_draft')::timestamptz);
SELECT test_support.assert_true((SELECT itinerary='"Preserved unstructured synthetic itinerary"'::jsonb FROM public.trips WHERE id='10000000-0000-0000-0000-000000000006'),
  'publishing unrelated edits never converts a legacy itinerary');
RESET ROLE;
-- Null historical revision is compared explicitly, rather than accepted as a wildcard.
UPDATE public.trips SET updated_at=NULL WHERE id='10000000-0000-0000-0000-000000000007';
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',false);
SELECT set_config('test.null_draft',(public.pt_trip_save_draft('10000000-0000-0000-0000-000000000007','{}',NULL,NULL)->'draft'->>'updated_at'),false);
SELECT test_support.assert_true(public.pt_trip_get_draft('10000000-0000-0000-0000-000000000007')->'draft'->'published_updated_at'='null'::jsonb,
  'null historical revision is preserved and matched explicitly');
SELECT public.pt_trip_discard_draft('10000000-0000-0000-0000-000000000007',current_setting('test.null_draft')::timestamptz);
-- First publication of a draft trip becomes active, while completed trips remain done.
SELECT set_config('test.initial_base',updated_at::text,false) FROM public.trips WHERE id='10000000-0000-0000-0000-000000000002';
SELECT set_config('test.initial_draft',(public.pt_trip_save_draft('10000000-0000-0000-0000-000000000002','{"status":"draft"}',
 current_setting('test.initial_base')::timestamptz,NULL)->'draft'->>'updated_at'),false);
SELECT test_support.assert_true(public.pt_trip_publish_draft('10000000-0000-0000-0000-000000000002',current_setting('test.initial_base')::timestamptz,current_setting('test.initial_draft')::timestamptz)->'trip'->>'status'='active',
  'explicit publication makes a new draft trip active');
SELECT set_config('test.done_base',updated_at::text,false) FROM public.trips WHERE id='10000000-0000-0000-0000-000000000005';
SELECT set_config('test.done_draft',(public.pt_trip_save_draft('10000000-0000-0000-0000-000000000005','{"status":"done"}',
 current_setting('test.done_base')::timestamptz,NULL)->'draft'->>'updated_at'),false);
SELECT test_support.assert_true(public.pt_trip_publish_draft('10000000-0000-0000-0000-000000000005',current_setting('test.done_base')::timestamptz,current_setting('test.done_draft')::timestamptz)->'trip'->>'status'='done',
  'publication preserves completed trip status');
RESET ROLE;
SELECT 'Vacation presentation/draft assertions passed: '||current_setting('test.assertions') AS result;
