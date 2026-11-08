-- Vacation presentation settings and private agent working drafts.
-- Additive only: no existing trip is rewritten, converted or given new ownership.
BEGIN;

DO $preflight$
DECLARE expected record; actual oid;
BEGIN
  IF pg_catalog.to_regclass('public.trips') IS NULL THEN
    RAISE EXCEPTION 'Vacation prerequisites: public.trips is required.';
  END IF;
  FOR expected IN SELECT * FROM (VALUES
    ('id', 'uuid'::regtype), ('owner_id', 'uuid'::regtype), ('public_id', 'text'::regtype),
    ('client_name', 'text'::regtype), ('partner_name', 'text'::regtype), ('destination', 'text'::regtype),
    ('booking_number', 'text'::regtype), ('client_phone', 'text'::regtype),
    ('start_date', 'date'::regtype), ('end_date', 'date'::regtype),
    ('hotel_name', 'text'::regtype), ('hotel_map', 'text'::regtype),
    ('outbound_flight', 'text'::regtype), ('return_flight', 'text'::regtype),
    ('welcome_message', 'text'::regtype), ('language', 'text'::regtype), ('status', 'text'::regtype),
    ('itinerary', 'jsonb'::regtype), ('documents', 'jsonb'::regtype), ('updated_at', 'timestamptz'::regtype)
  ) AS required(name, type_oid) LOOP
    SELECT a.atttypid INTO actual FROM pg_catalog.pg_attribute a WHERE a.attrelid = 'public.trips'::regclass
      AND a.attname = expected.name AND a.attnum > 0 AND NOT a.attisdropped;
    IF actual IS DISTINCT FROM expected.type_oid::oid THEN
      RAISE EXCEPTION 'Vacation prerequisites: trips.% must have type %.', expected.name, expected.type_oid::regtype;
    END IF;
  END LOOP;
  IF NOT (SELECT c.relrowsecurity FROM pg_catalog.pg_class c WHERE c.oid = 'public.trips'::regclass)
     OR pg_catalog.to_regprocedure('auth.uid()') IS NULL
     OR pg_catalog.to_regprocedure('public.pt_feedback_public_trip(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.get_public_trip(text)') IS NULL THEN
    RAISE EXCEPTION 'Vacation prerequisites: existing RLS, auth and public reader functions are required.';
  END IF;
  FOR expected IN SELECT * FROM (VALUES
    ('cover_image_url', 'text'::regtype), ('cover_focus_x', 'smallint'::regtype),
    ('cover_focus_y', 'smallint'::regtype), ('destination_timezone', 'text'::regtype)
  ) AS optional(name, type_oid) LOOP
    SELECT a.atttypid INTO actual FROM pg_catalog.pg_attribute a WHERE a.attrelid = 'public.trips'::regclass
      AND a.attname = expected.name AND a.attnum > 0 AND NOT a.attisdropped;
    IF actual IS NOT NULL AND actual IS DISTINCT FROM expected.type_oid::oid THEN
      RAISE EXCEPTION 'Vacation prerequisites: existing trips.% has an incompatible type.', expected.name;
    END IF;
  END LOOP;
END;
$preflight$;

-- Nullable, with no defaults: legacy records retain precisely their prior values.
ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS cover_image_url text,
  ADD COLUMN IF NOT EXISTS cover_focus_x smallint,
  ADD COLUMN IF NOT EXISTS cover_focus_y smallint,
  ADD COLUMN IF NOT EXISTS destination_timezone text;

-- Data-only validators also protect owner-scoped direct writes. They never read trips.
CREATE FUNCTION public._pt_trip_valid_cover(p_source text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $function$
  SELECT CASE WHEN p_source IS NULL OR p_source = '' THEN true
    WHEN pg_catalog.char_length(p_source) > 750000 THEN false
    ELSE (p_source ~ '^https?://[^[:space:]/?#@]+([/?#][^[:space:][:cntrl:]]*)?$'
      OR (p_source ~ '^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$'
        AND pg_catalog.length(pg_catalog.split_part(p_source, ',', 2)) > 0)) END;
$function$;
CREATE FUNCTION public._pt_trip_valid_timezone(p_timezone text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $function$
  SELECT p_timezone IS NULL OR p_timezone = '' OR
    (pg_catalog.char_length(p_timezone) <= 100 AND EXISTS
      (SELECT 1 FROM pg_catalog.pg_timezone_names z WHERE z.name = p_timezone));
$function$;
REVOKE ALL ON FUNCTION public._pt_trip_valid_cover(text), public._pt_trip_valid_timezone(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._pt_trip_valid_cover(text), public._pt_trip_valid_timezone(text)
  TO authenticated;
DO $service_validator_grants$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public._pt_trip_valid_cover(text), public._pt_trip_valid_timezone(text) TO service_role;
  END IF;
END;
$service_validator_grants$;
ALTER TABLE public.trips
  ADD CONSTRAINT pt_trip_cover_valid CHECK (public._pt_trip_valid_cover(cover_image_url)),
  ADD CONSTRAINT pt_trip_focus_x_valid CHECK (cover_focus_x IS NULL OR cover_focus_x BETWEEN 0 AND 100),
  ADD CONSTRAINT pt_trip_focus_y_valid CHECK (cover_focus_y IS NULL OR cover_focus_y BETWEEN 0 AND 100),
  ADD CONSTRAINT pt_trip_timezone_valid CHECK (public._pt_trip_valid_timezone(destination_timezone));

CREATE TABLE public.pt_trip_drafts (
  trip_id uuid PRIMARY KEY REFERENCES public.trips(id) ON DELETE CASCADE,
  data jsonb NOT NULL CHECK (pg_catalog.jsonb_typeof(data) = 'object'),
  published_updated_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);
ALTER TABLE public.pt_trip_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pt_trip_drafts FROM PUBLIC, anon, authenticated;
-- No direct policies/grants: every access goes through an explicitly owner-checked RPC.

CREATE FUNCTION public._pt_trip_validate_payload(p_trip public.trips, p_data jsonb)
RETURNS public.trips LANGUAGE plpgsql STABLE SET search_path = '' AS $function$
DECLARE candidate public.trips; item record;
  allowed constant text[] := ARRAY['client_name','partner_name','destination','booking_number','start_date','end_date',
    'client_phone','hotel_name','hotel_map','outbound_flight','return_flight','welcome_message','language','status',
    'itinerary','documents','cover_image_url','cover_focus_x','cover_focus_y','destination_timezone'];
BEGIN
  IF pg_catalog.jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Draft data must be an object.' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.octet_length(p_data::text) > 4194304 THEN
    RAISE EXCEPTION 'Draft data is too large.' USING ERRCODE = '22023';
  END IF;
  FOR item IN SELECT key, value FROM pg_catalog.jsonb_each(p_data) LOOP
    IF NOT (item.key = ANY(allowed)) THEN
      RAISE EXCEPTION 'Draft contains an unsupported field.' USING ERRCODE = '22023';
    END IF;
    IF item.key IN ('cover_focus_x','cover_focus_y') THEN
      IF pg_catalog.jsonb_typeof(item.value) <> 'null' AND
        (pg_catalog.jsonb_typeof(item.value) <> 'number' OR item.value::text !~ '^(0|[1-9][0-9]?|100)$') THEN
        RAISE EXCEPTION 'Cover focus must be a whole number from 0 to 100.' USING ERRCODE = '22023';
      END IF;
    ELSIF item.key NOT IN ('itinerary','documents') AND pg_catalog.jsonb_typeof(item.value) NOT IN ('string','null') THEN
      RAISE EXCEPTION 'Trip text fields must contain text or null.' USING ERRCODE = '22023';
    END IF;
    IF item.key IN ('start_date','end_date') AND
      (pg_catalog.jsonb_typeof(item.value) <> 'string' OR item.value #>> '{}' !~ '^\d{4}-\d{2}-\d{2}$') THEN
      RAISE EXCEPTION 'Trip dates must be explicit ISO dates.' USING ERRCODE = '22023';
    END IF;
  END LOOP;
  BEGIN
    candidate := pg_catalog.jsonb_populate_record(p_trip, p_data);
  EXCEPTION WHEN data_exception THEN
    RAISE EXCEPTION 'Trip fields have an invalid value.' USING ERRCODE = '22023';
  END;
  IF candidate.client_name IS NULL OR pg_catalog.btrim(candidate.client_name) = '' OR
     candidate.destination IS NULL OR pg_catalog.btrim(candidate.destination) = '' OR
     candidate.start_date IS NULL OR candidate.end_date IS NULL OR candidate.end_date < candidate.start_date OR
     candidate.status IS NULL OR candidate.status NOT IN ('draft','active','done') OR
     candidate.language IS NULL OR candidate.language NOT IN ('he','en') THEN
    RAISE EXCEPTION 'Required trip details are missing or invalid.' USING ERRCODE = '22023';
  END IF;
  IF NOT public._pt_trip_valid_cover(candidate.cover_image_url) OR
     NOT public._pt_trip_valid_timezone(candidate.destination_timezone) OR
     (candidate.cover_focus_x IS NOT NULL AND candidate.cover_focus_x NOT BETWEEN 0 AND 100) OR
     (candidate.cover_focus_y IS NOT NULL AND candidate.cover_focus_y NOT BETWEEN 0 AND 100) THEN
    RAISE EXCEPTION 'Cover or destination timezone is invalid.' USING ERRCODE = '22023';
  END IF;
  -- Legacy JSON/string forms and unknown document/activity metadata remain verbatim.
  RETURN candidate;
END;
$function$;
REVOKE ALL ON FUNCTION public._pt_trip_validate_payload(public.trips,jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.pt_trip_get_draft(p_trip_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE draft public.pt_trip_drafts;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Trip unavailable.' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM public.trips t WHERE t.id = p_trip_id AND t.owner_id = auth.uid() FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trip unavailable.' USING ERRCODE = '42501'; END IF;
  SELECT d.* INTO draft FROM public.pt_trip_drafts d WHERE d.trip_id = p_trip_id;
  RETURN pg_catalog.jsonb_build_object('version',1,'draft',CASE WHEN draft.trip_id IS NULL THEN NULL ELSE
    pg_catalog.jsonb_build_object('data',draft.data,'published_updated_at',draft.published_updated_at,'updated_at',draft.updated_at) END);
END;
$function$;

CREATE FUNCTION public.pt_trip_save_draft(p_trip_id uuid, p_data jsonb,
  p_expected_updated_at timestamptz, p_expected_draft_updated_at timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE trip public.trips; draft public.pt_trip_drafts; revision timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Trip unavailable.' USING ERRCODE = '42501'; END IF;
  SELECT t.* INTO trip FROM public.trips t WHERE t.id = p_trip_id AND t.owner_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trip unavailable.' USING ERRCODE = '42501'; END IF;
  IF trip.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'Published trip changed; reload before saving.' USING ERRCODE = '40001';
  END IF;
  PERFORM public._pt_trip_validate_payload(trip,p_data);
  SELECT d.* INTO draft FROM public.pt_trip_drafts d WHERE d.trip_id = p_trip_id FOR UPDATE;
  IF draft.updated_at IS DISTINCT FROM p_expected_draft_updated_at OR
     (draft.trip_id IS NOT NULL AND draft.published_updated_at IS DISTINCT FROM trip.updated_at) THEN
    RAISE EXCEPTION 'Working draft changed; reload before saving.' USING ERRCODE = '40001';
  END IF;
  revision := GREATEST(pg_catalog.clock_timestamp(),coalesce(draft.updated_at + interval '1 microsecond','-infinity'::timestamptz));
  INSERT INTO public.pt_trip_drafts(trip_id,data,published_updated_at,updated_at)
    VALUES(trip.id,p_data,trip.updated_at,revision)
    ON CONFLICT(trip_id) DO UPDATE SET data=excluded.data,published_updated_at=excluded.published_updated_at,updated_at=excluded.updated_at;
  RETURN pg_catalog.jsonb_build_object('version',1,'draft',pg_catalog.jsonb_build_object(
    'data',p_data,'published_updated_at',trip.updated_at,'updated_at',revision));
END;
$function$;

CREATE FUNCTION public.pt_trip_publish_draft(p_trip_id uuid, p_expected_updated_at timestamptz,
  p_expected_draft_updated_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE trip public.trips; draft public.pt_trip_drafts; candidate public.trips;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Trip unavailable.' USING ERRCODE = '42501'; END IF;
  SELECT t.* INTO trip FROM public.trips t WHERE t.id = p_trip_id AND t.owner_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trip unavailable.' USING ERRCODE = '42501'; END IF;
  SELECT d.* INTO draft FROM public.pt_trip_drafts d WHERE d.trip_id = p_trip_id FOR UPDATE;
  IF trip.updated_at IS DISTINCT FROM p_expected_updated_at OR draft.trip_id IS NULL OR
     draft.updated_at IS DISTINCT FROM p_expected_draft_updated_at OR
     draft.published_updated_at IS DISTINCT FROM trip.updated_at THEN
    RAISE EXCEPTION 'Trip or working draft changed; reload before publishing.' USING ERRCODE = '40001';
  END IF;
  candidate := public._pt_trip_validate_payload(trip,draft.data);
  UPDATE public.trips t SET client_name=candidate.client_name,partner_name=candidate.partner_name,
    destination=candidate.destination,booking_number=candidate.booking_number,start_date=candidate.start_date,end_date=candidate.end_date,
    client_phone=candidate.client_phone,hotel_name=candidate.hotel_name,hotel_map=candidate.hotel_map,
    outbound_flight=candidate.outbound_flight,return_flight=candidate.return_flight,welcome_message=candidate.welcome_message,
    language=candidate.language,status=CASE WHEN candidate.status='draft' THEN 'active' ELSE candidate.status END,
    itinerary=candidate.itinerary,documents=candidate.documents,cover_image_url=candidate.cover_image_url,
    cover_focus_x=candidate.cover_focus_x,cover_focus_y=candidate.cover_focus_y,destination_timezone=candidate.destination_timezone,
    updated_at=GREATEST(pg_catalog.clock_timestamp(),coalesce(trip.updated_at + interval '1 microsecond','-infinity'::timestamptz))
    WHERE t.id=trip.id RETURNING t.* INTO trip;
  DELETE FROM public.pt_trip_drafts d WHERE d.trip_id=trip.id;
  RETURN pg_catalog.jsonb_build_object('version',1,'trip',pg_catalog.jsonb_build_object(
    'id',trip.id,'public_id',trip.public_id,'updated_at',trip.updated_at,'status',trip.status),'draft',NULL);
END;
$function$;

CREATE FUNCTION public.pt_trip_discard_draft(p_trip_id uuid,p_expected_draft_updated_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE draft public.pt_trip_drafts;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Trip unavailable.' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM public.trips t WHERE t.id=p_trip_id AND t.owner_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trip unavailable.' USING ERRCODE = '42501'; END IF;
  SELECT d.* INTO draft FROM public.pt_trip_drafts d WHERE d.trip_id=p_trip_id FOR UPDATE;
  IF draft.updated_at IS DISTINCT FROM p_expected_draft_updated_at THEN
    RAISE EXCEPTION 'Working draft changed; reload before discarding.' USING ERRCODE = '40001';
  END IF;
  DELETE FROM public.pt_trip_drafts d WHERE d.trip_id=p_trip_id;
  RETURN pg_catalog.jsonb_build_object('version',1,'draft',NULL);
END;
$function$;

REVOKE ALL ON FUNCTION public.pt_trip_get_draft(uuid),public.pt_trip_save_draft(uuid,jsonb,timestamptz,timestamptz),
  public.pt_trip_publish_draft(uuid,timestamptz,timestamptz),public.pt_trip_discard_draft(uuid,timestamptz)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt_trip_get_draft(uuid),public.pt_trip_save_draft(uuid,jsonb,timestamptz,timestamptz),
  public.pt_trip_publish_draft(uuid,timestamptz,timestamptz),public.pt_trip_discard_draft(uuid,timestamptz)
  TO authenticated;

-- Keep the exact legacy return shape and grants, while withholding unpublished trips.
CREATE OR REPLACE FUNCTION public.get_public_trip(lookup_public_id text)
RETURNS TABLE(public_id text,client_name text,partner_name text,destination text,start_date date,end_date date,
  booking_number text,hotel_name text,hotel_map text,outbound_flight text,return_flight text,welcome_message text,itinerary jsonb,documents jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  SELECT t.public_id,t.client_name,t.partner_name,t.destination,t.start_date,t.end_date,t.booking_number,
    t.hotel_name,t.hotel_map,t.outbound_flight,t.return_flight,t.welcome_message,t.itinerary,t.documents
    FROM public.trips t WHERE t.public_id=lookup_public_id AND t.status IN ('active','done') AND t.owner_id IS NOT NULL LIMIT 1;
$function$;
REVOKE ALL ON FUNCTION public.get_public_trip(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_trip(text) TO anon,authenticated;

-- Explicit public fields: no working draft, owner, phone or future private columns.
CREATE OR REPLACE FUNCTION public.pt_feedback_public_trip(p_public_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE trip public.trips; data jsonb;
BEGIN
  trip := public._pt_feedback_public_trip(p_public_id);
  data := pg_catalog.to_jsonb(trip);
  RETURN pg_catalog.jsonb_build_object(
    'public_id',data->'public_id','client_name',data->'client_name','partner_name',data->'partner_name',
    'destination',data->'destination','booking_number',data->'booking_number','start_date',data->'start_date','end_date',data->'end_date',
    'hotel_name',data->'hotel_name','hotel_map',data->'hotel_map','outbound_flight',data->'outbound_flight','return_flight',data->'return_flight',
    'welcome_message',data->'welcome_message','itinerary',data->'itinerary','documents',data->'documents','language',data->'language','status',data->'status',
    'cover_image_url',data->'cover_image_url','cover_focus_x',data->'cover_focus_x','cover_focus_y',data->'cover_focus_y','destination_timezone',data->'destination_timezone');
END;
$function$;
REVOKE ALL ON FUNCTION public.pt_feedback_public_trip(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pt_feedback_public_trip(text) TO anon,authenticated;

COMMIT;
