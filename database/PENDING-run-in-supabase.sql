-- =====================================================================
-- LITTLE STEPS: everything Supabase needs for versions 3.3 to 3.7, in one file.
--
-- How: Supabase dashboard -> SQL Editor -> New query -> paste this whole file -> Run.
-- Run it once. It is safe to run again. It does not change or delete existing records.
--
-- What it does:
--   1. v3.3  family_records accepts quick logs (feed, diaper, sleep, temperature, medicine).
--   2. v3.5  new table household_items for Tasks, Restock, Bills, Tax relief, Yearly dates and Wishlist,
--            readable and writable only by the enrolled parents (same rule as everything else).
--
-- No other setup is needed: vaccine schedule, temperature chart, album, search, dark mode and
-- reminders use the existing tables and the existing family-private storage bucket.
-- (Tax receipts and wishlist photos are stored in that bucket under household/.)
-- =====================================================================

-- ---------- 1. v3.3 ----------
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

-- ---------- 2. v3.5 / v3.6 ----------
-- Little Steps v3.5 to v3.7: household items (tasks, restock list, bills, tax-relief expenses, yearly dates, wishlist places).
-- Run once in the Supabase SQL Editor after v3.3. Safe to rerun. Existing data is not touched.
-- These belong to the whole family, not one child, so they live in their own table.
BEGIN;

CREATE TABLE IF NOT EXISTS public.household_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid DEFAULT auth.uid(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid DEFAULT auth.uid()
);
-- Allowed kinds (re-created so reruns also upgrade an older v3.5 table).
ALTER TABLE public.household_items DROP CONSTRAINT IF EXISTS household_items_kind_check;
ALTER TABLE public.household_items ADD CONSTRAINT household_items_kind_check
  CHECK (kind IN ('task', 'restock', 'bill', 'expense', 'event', 'place'));

CREATE INDEX IF NOT EXISTS household_items_kind ON public.household_items (kind);

ALTER TABLE public.household_items ENABLE ROW LEVEL SECURITY;

-- Same rule as every other family table: only enrolled parents can read or change rows.
DROP POLICY IF EXISTS household_family ON public.household_items;
CREATE POLICY household_family ON public.household_items FOR ALL TO authenticated
  USING (public.family_member()) WITH CHECK (public.family_member());

-- Signed-in parents may use the table; the policy above still limits it to enrolled parents.
-- (Needed on projects where new tables get no automatic API access.) Strangers get nothing.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.household_items TO authenticated;
REVOKE ALL ON public.household_items FROM anon;

-- Keep updated_at / updated_by current (reuses the v2 trigger function).
DROP TRIGGER IF EXISTS household_item_stamp ON public.household_items;
CREATE TRIGGER household_item_stamp BEFORE UPDATE ON public.household_items
  FOR EACH ROW EXECUTE FUNCTION public.record_stamp();

COMMIT;

-- Check: should return one row with rowsecurity = true.
-- SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'household_items';

-- ---------- Check (optional): both rows should say true ----------
SELECT 'household_items has RLS' AS check, rowsecurity AS ok FROM pg_tables WHERE tablename = 'household_items'
UNION ALL
SELECT 'family_records accepts logs', pg_get_constraintdef(oid) LIKE '%log%' FROM pg_constraint WHERE conname = 'family_records_kind_check';
