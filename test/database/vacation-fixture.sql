\set ON_ERROR_STOP on
-- Extend only the disposable local fixture to the verified existing hosted schema.
ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS client_name text NOT NULL DEFAULT 'Synthetic client TEST ONLY',
  ADD COLUMN IF NOT EXISTS partner_name text,
  ADD COLUMN IF NOT EXISTS destination text NOT NULL DEFAULT 'Synthetic Rome',
  ADD COLUMN IF NOT EXISTS booking_number text,
  ADD COLUMN IF NOT EXISTS start_date date NOT NULL DEFAULT '2026-11-10',
  ADD COLUMN IF NOT EXISTS end_date date NOT NULL DEFAULT '2026-11-12',
  ADD COLUMN IF NOT EXISTS client_phone text,
  ADD COLUMN IF NOT EXISTS hotel_name text,
  ADD COLUMN IF NOT EXISTS hotel_map text,
  ADD COLUMN IF NOT EXISTS outbound_flight text,
  ADD COLUMN IF NOT EXISTS return_flight text,
  ADD COLUMN IF NOT EXISTS welcome_message text,
  ADD COLUMN IF NOT EXISTS documents jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'he',
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
-- Reproduce the actual legacy function shape and its missing draft-status guard.
CREATE FUNCTION public.get_public_trip(lookup_public_id text)
RETURNS TABLE(public_id text,client_name text,partner_name text,destination text,start_date date,end_date date,
  booking_number text,hotel_name text,hotel_map text,outbound_flight text,return_flight text,welcome_message text,itinerary jsonb,documents jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $function$
  SELECT t.public_id,t.client_name,t.partner_name,t.destination,t.start_date,t.end_date,t.booking_number,
    t.hotel_name,t.hotel_map,t.outbound_flight,t.return_flight,t.welcome_message,t.itinerary,t.documents
    FROM public.trips t WHERE t.public_id=lookup_public_id LIMIT 1;
$function$;
REVOKE ALL ON FUNCTION public.get_public_trip(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_trip(text) TO anon,authenticated;
CREATE SCHEMA IF NOT EXISTS test_support;
CREATE TABLE test_support.before_vacation_trips AS SELECT to_jsonb(t) AS original FROM public.trips t;
