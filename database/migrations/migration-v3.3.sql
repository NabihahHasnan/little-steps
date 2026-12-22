-- Little Steps v3.3: quick logs (feed, diaper, sleep, temperature, medicine).
-- Run once in the Supabase SQL Editor after v3.2. Safe to rerun. No records are changed or deleted.
-- Quick logs are stored in public.family_records with kind = 'log'; existing RLS policies apply unchanged.
BEGIN;

-- Remove the old list of allowed kinds, whatever the constraint was named.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.family_records'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%kind%'
  LOOP
    EXECUTE format('ALTER TABLE public.family_records DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE public.family_records ADD CONSTRAINT family_records_kind_check CHECK (kind IN (
  'observation','class','attendance','clinic','vaccination','insurance','favourite','growth',
  'allergy','medical','document','memory','contact','routine','size','payment','log'
));

-- Speeds up "latest feed / diaper / sleep" lookups per child.
CREATE INDEX IF NOT EXISTS family_records_child_log_v33
  ON public.family_records (child_id, (data->>'day') DESC)
  WHERE kind = 'log';

COMMIT;
