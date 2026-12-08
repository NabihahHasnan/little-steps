
-- Little Steps: Database Security Verification
-- Read-only queries. Does not modify any data.

-- Purpose: Verify that the database is secure and that only authorised family members have access to the data.
-- Row Level Security is enabled.
-- Database access policies exist.
-- Only authorised family members should have access, based on those policies.
-- Ibu and Ayah are registered in the parents table.


-- 1. Check whether RLS is enabled on all tables
SELECT
    tablename,
    rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 2. Check existing database security policies
SELECT
    tablename,
    policyname,
    cmd AS permission,
    roles,
    qual AS access_condition,
    with_check AS write_condition
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 3. Check authorised family members
SELECT id, name
FROM public.parents
ORDER BY name;