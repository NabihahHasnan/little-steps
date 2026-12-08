# Little Steps v2 — family journal (development preview)

This upgrade retains the v1 learning dashboard and adds child profiles, age-filtered shared milestone/assessment templates, individual observations, class details and attendance, recurring weekly calendar events, clinic appointments, vaccinations, growth, allergies, medical notes, insurance, favourites, documents, contacts, memories, routines, clothing sizes and annual payment/receipt archives. These are parent-entered records, not medical recommendations. No child names, birthdates, or health data are seeded. The default demo child is a placeholder.

## Start locally

1. Extract the ZIP; open the `little-steps` folder in VS Code.
2. Run `python -m http.server 8000` in the terminal and visit `http://localhost:8000`. Use a fresh browser profile for testing, or back up your existing demo first.
3. Settings → edit the placeholder child, enter the name and birthdate. Add a second child only from Settings; the selector appears when there are two children. Add age ranges (in completed months) and milestone templates there. Developmental templates are intentionally not pre-filled.
4. Try Payments → Add payment with a small dummy PDF/image. Select its payment year, Download ZIP, open it and verify the original and both CSV files. Only then choose Remove backed-up files and confirm. Test with dummy documents first.

Demo records and attachments use localStorage, which has a small browser-dependent quota and is not encrypted or synced. It is only a test mode, not suitable for actual medical/identity/insurance information. Existing local v1 learning records appear under the original demo child. Old cloud lessons require explicit assignment as described below.

## Connect a private Supabase project

Use a dedicated single-family Supabase project. For a NEW project run `schema.sql` once in SQL Editor. If v1 schema has ALREADY been installed, run `migration-v2.sql` instead, not both. Back up first. Create the two parent users in Supabase Auth, turn off public signups, then insert their UUIDs into `public.parents` (see the v1 README or schema comments). Update config.js with project URL and the public publishable/anon key only. Never use the service-role/secret key. The RLS policies restrict access to enrolled parent accounts; the `family-private` bucket is private. Both enrolled parents can read and edit all children in this dedicated family. Do not reuse this project for unrelated families.

For an existing cloud v1 project, add the intended child through Settings, then explicitly associate historical lesson rows in SQL after verifying the UUID: `update public.lessons set child_id = 'REAL_CHILD_UUID' where child_id is null;` Only do this if all legacy lessons really belong to that child. Unassigned cloud lessons are deliberately hidden. The shared book catalogue stays reusable. This does not migrate browser-local demo records to cloud.

## Annual receipt archive

Payments are filtered by selected child and calendar year of payment date. Attach multiple PDF/JPEG/PNG/WebP files (15 MB per attachment). A class payment can be created from its class card; record the amount and description. Other payments are entered in Payments. Each record remains even when attachments are removed.

Download ZIP includes original unarchived receipt files, payment summary CSV, receipt index CSV (including previously archived filenames and references), and category folders. ZIP generation fails if an online file is missing or its size mismatches. Generated ZIP CRC is checked in memory, but the user must verify the actual downloaded file. ZIP is not encrypted. Encrypt sensitive copies before uploading to Telegram or other services; keep a second verified backup. Upload to Telegram is manual.

Removing backed-up files is separately confirmed, requires archive location, and only targets IDs in the current export. Payment details, filename, size, archive name/date/location remain. The archive confirmation is session-only, and changes/switching child/year invalidate it. Storage deletion and metadata updates are separate operations, not fully transactional: a network failure can leave partial completion or orphaned files. Use one parent/device for archiving and avoid other edits during that process. Test carefully before using real receipts. Large archives are built in memory and may exhaust mobile memory; use a laptop. Re-export after removal includes metadata but cannot recreate removed files. There is no archive re-import UI yet.

## Deploy

Upload contents of `little-steps/` (not the ZIP) to a GitHub repository. Settings → Pages → deploy from branch, main, root. Open the resulting HTTPS URL and add to home screen. CDN dependencies include Supabase JS and JSZip; internet is required for cloud access and ZIP library loading. Service worker caches only app shell, not private cloud records. Full offline editing/sync is not implemented.

## Status and limitations

JavaScript syntax and ZIP packaging verified; no live browser or Supabase integration/security testing completed. This is a development preview, not production-ready. Verify both accounts and RLS, private bucket access, file export/removal and mobile UX with dummy data first. Full edit audit history, reminders/push notifications, Google Calendar integration, expense due dates/fee invoices, school-specific management, clinical reference templates, automated backups, secure encrypted ZIP generation, advanced charts and archive restoration are not implemented. Record editing is provided, but most new modules have no delete UI. Cloud file upload can leave orphan files if metadata save fails. Do not put real private data into the repository. See README.md for earlier v1 setup context; this file supersedes it for v2.
