# Supabase setup and security

Use a dedicated single-family Little Steps project, separate from unrelated applications. Both enrolled parents can access all children; this is not a multi-tenant system.

## Schema installation
**Important:** In the supplied v3.1 package, `schema.sql` already includes v2 additions. For a NEW project run `schema.sql` once, then `migration-v3.sql`. Do NOT also run `migration-v2.sql`. For a genuine existing v1 database without v2 additions, back up and run `migration-v2.sql`, then v3. For an existing v2 database, run only v3 if needed. Do not reset the database to fix duplicate-table errors.

Existing Little Steps setup: the six tables have been observed; verify columns and policies rather than rerunning creation scripts. SQL files can live in `database/` and `database/migrations/` after reorganisation.

```sql
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public' ORDER BY tablename;
SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='children';
SELECT tablename,policyname,cmd,roles,qual,with_check FROM pg_policies WHERE schemaname='public' ORDER BY tablename,policyname;
```

Expected tables: parents, books, lessons, children, milestone_templates, family_records. RLS should be enabled on all six. Verify actual policy conditions and test with unauthorised users.

## Upgrading an existing database
Run each migration once, in order, in the SQL Editor. Each one is safe to rerun.

| Version | File | What it does |
| --- | --- | --- |
| 3.2 | `database/migrations/migration-v3.2.sql` | Class session uniqueness and package credit checks |
| 3.3 | `database/migrations/migration-v3.3.sql` | Allows quick logs (`kind = 'log'`: feed, diaper, sleep, temperature, medicine) in `family_records` |
| 3.5 – 3.7 | `database/migrations/migration-v3.5.sql` | Adds `household_items` (Tasks, Restock, Bills, Tax relief, Yearly dates, Wishlist) with the same family-only access rules |

**Shortcut:** `database/PENDING-run-in-supabase.sql` contains 3.3 and 3.5–3.7 together. Paste the whole file into the SQL Editor and run it once; it is safe to rerun.

Until 3.3 is applied, saving a quick log shows a message asking you to run it; everything else keeps working. Quick logs use the existing `family_records` RLS policies; no new tables or policies.

## Parent accounts
Create Ibu via Authentication > Users, then enroll the actual Auth UUID in SQL Editor. Add Ayah later via administrator invitation/account creation and enrollment. Keep public registration disabled.

```sql
INSERT INTO public.parents(id,name) VALUES ('YOUR-AUTH-UUID','Ibu')
ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name;
```

Do not commit real UUIDs or account information. Existing Ibu enrollment need not be repeated.

## Frontend configuration
```javascript
window.LITTLE_STEPS_CONFIG = {
  url: 'https://YOUR-PROJECT.supabase.co',
  key: 'YOUR-PUBLISHABLE-KEY'
};
```
Only public/publishable or legacy anon credentials may be browser-visible. Revoke/rotate any exposed secret or service-role key. RLS is essential even when the public key is correct.

## Storage
Current implementation uses ONE private bucket, `family-private`, 15 MiB per file, PDF/JPEG/PNG/WebP. Book covers use the database representation, not a separate storage bucket. Expected storage policies: family_files_read, family_files_insert, family_files_delete; check that they restrict bucket and enrolled parents.

```sql
SELECT id,public,file_size_limit,allowed_mime_types FROM storage.buckets;
SELECT policyname,cmd,roles,qual,with_check FROM pg_policies WHERE schemaname='storage' AND tablename='objects';
```

## Authentication URLs
Authentication > URL Configuration: set Site URL to the deployed GitHub Pages URL. Add exact local and deployed redirect URLs, including `/index.html` variants if used. Password recovery may require SMTP configuration. Do not share recovery links.

## Backups and archive safety
Back up the database and storage separately. CSV is not a full backup. Verify ZIP downloads and keep a second backup before removing attachments. ZIPs are not encrypted; use external encryption for sensitive archives. See [features](FEATURES.md). Do not use real sensitive data until RLS, storage and both parent access tests pass.

## Username sign-in

Usernames map to private addresses on the reserved `.invalid` domain (`ibu` → `ibu@little-steps.invalid`). Run `database/username-login.sql` in the SQL Editor to rename existing accounts; it keeps the same user ids, so data and RLS are unaffected. There is no reset email: change passwords in Settings → Your account, or with step 2 of that file. Keep filled-in copies as `*.local.sql` (gitignored).
