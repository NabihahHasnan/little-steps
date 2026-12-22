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
