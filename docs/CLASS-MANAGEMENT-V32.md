# Little Steps v3.2 — Class Management

## Upgrade existing project

This patch is based on the uploaded reorganised Little Steps v3.1 project and the subsequent startup fix. It reuses `public.family_records`, `public.children`, existing authentication and the private `family-private` storage bucket. It does not include credentials or real family records. Preserve `js/config.js`, the GitHub Actions workflow and repository secrets.

1. Back up or commit your current source (review for secrets first), and make a secure database backup. Use dummy data for feature tests.
2. In Supabase SQL Editor, run `database/migrations/migration-v3.2.sql` in the **Little Steps** project, not the semester tracker. This adds an index and validation trigger; it does not reset tables or delete rows. If it fails, stop and inspect the error. Do not run `schema.sql` again.
3. Extract this ZIP into your existing project root, keeping folder paths. Replace the listed frontend files. If you edited `app.js`, `auth.js`, `family.js`, `index.html` or `sw.js` since the last uploaded version, review and merge your local changes before replacing them. `app.js` and `auth.js` include Ibu/Abi naming updates and app startup waits for scripts to load.
4. Test locally using `python -m http.server 8000` from your project root. Open http://localhost:8000/. In Chrome, open an incognito window if an old PWA version is cached. Check the Console for errors. The patch changes the PWA cache version, not the deployment URL.
5. Check `git status` and `git ls-files -- js/config.js` (the latter should return nothing). Stage only the patch files, review changes, commit and push. Existing GitHub Actions copies js/ and css/ to the deployment artifact; no new secrets are needed.
6. Check the GitHub Actions build and deploy jobs before testing the GitHub Pages URL.

## Add a recurring class

Classes → Add class → Details → Schedule → Fees → Review. Enter the class once. Select all actual weekdays and choose same time or different times. The preview displays excluded dates as cancelled. The date range is inclusive. No end date means ongoing; preview shows the first 60 days, and calendar displays its selected month. A finite date range is capped at three years. One original slot per class per day; use additional class records if two independent slots on the same day are required.

Other repeat modes: None (one time), Every two weeks (relative to the first class date, in consecutive seven-day blocks), Monthly (same day of month; missing days skipped), Custom dates, Flexible package (chosen dates and manually added sessions). Exclusions and custom dates are entered as YYYY-MM-DD, one per line or comma-separated. Dates are local calendar dates; session times are local wall-clock times. No overnight sessions. Weekly weekday choices are not hardcoded to the child's actual schedule. 

For an existing class, select Edit class. Choose when the changed schedule takes effect. Earlier schedule definitions are preserved, and saved attendance/payment rows are kept. Changes apply from the effective date, which cannot precede the start of the current schedule version. Old attendance rows are recognised by their original date, even when a new schedule does not include them. 

## Attendance and fees

- Manage class → select month → Mark/Edit next to an individual session. Calendar also opens the session editor. Attendance is stored when saved; unmarked recurrence slots are generated from the schedule, not pre-inserted into the database.
- Replacement planned, Replacement attended and Rescheduled statuses retain the original session key and optionally show the replacement start/end times. A replacement date is required. It replaces the calendar date of the original slot rather than duplicating that slot. To mark a replacement attended, use Replacement attended (not Attended) to retain the replacement date.
- Choose pickup and drop-off responsibility (Ibu, Abi, Both, Other or Not assigned). Defaults are set on the class; individual sessions can override them.
- For a holiday, add the date under exclusions; a cancelled session remains visible, and an existing explicitly saved attendance record takes precedence. For a flexible session, use the extra session action and enter the date.
- Monthly: record each actual payment with its billing month (YYYY-MM). The monthly fee balance compares recorded monthly payments to the current class fee. Optional due-day reminders are estimates; no automatic charges or duplicate payment rows are created.
- Per session: use Payment on the relevant session row or record a payment with the original scheduled date. Multiple partial payments are supported; the recorded total is shown. 
- Class package: record a package payment, number of credits and optional expiry. Attendance editor lets you select a package and explicitly deduct one credit. Use Yes when the centre charges a session; do not charge pending sessions. Package balance is derived from attendance records. Changing that record changes its credit usage rather than counting the same session again. One credit per charged session. The migration adds validation for duplicate session keys, matching child/class/package links and package capacity on new or edited records.
- Payment attachments use the existing private Supabase Storage upload path. The class profile displays linked receipts and archived markers, and Payments continues to include them. The annual receipt ZIP includes linked class IDs and fee metadata. Existing archive deletion flow remains unchanged. Actual fee invoices and payment proofs may both be attached; the patch does not label individual attachment types separately.

## Test checklist (dummy data)

- [ ] Supabase migration successful; existing child, class and payment rows still present.
- [ ] New class with three weekly days, same time, and inclusive end date.
- [ ] Different times for each weekday; preview matches calendar dates.
- [ ] Exclude a holiday and check the cancelled entry.
- [ ] Edit future schedule and check historical attendance is retained.
- [ ] Mark attended and absent; reopen and confirm persistence.
- [ ] Reschedule a session; check original date and replacement calendar date.
- [ ] Select Ibu or Abi pickup/drop-off; reopen and confirm saved.
- [ ] Record monthly fee and partial payment; check balance and due event.
- [ ] Record per-session payment; check session payment total.
- [ ] Record 12-credit package; charge one session, confirm 11 remaining.
- [ ] Edit same attendance record; confirm no duplicate deduction.
- [ ] Attempt expired or empty package; confirm rejected.
- [ ] Concurrent parent edits: verify database rejects duplicate attendance and exhausted credits.
- [ ] Upload a dummy PDF/image to a class payment; download and export annual ZIP; verify the archive before deleting dummy attachments.
- [ ] Switch children; confirm no cross-child data displayed or linked.
- [ ] Confirm prior learning, health, records and login modules still work.
- [ ] Check layout at phone and desktop widths; verify calendar and step navigation.
- [ ] Confirm only enrolled parents can view/edit records and private files.

## Verification performed for this package

`node --check` passed for all changed JS files and service worker. `node tests/classes.test.cjs` passed scheduling and balance logic tests. The live browser navigation attempt was blocked by the execution environment, so complete browser UI and Supabase integration tests, including execution of the SQL migration and concurrent transactions, remain pending. No remote repo/database has been changed. Existing SQL security policies should remain enabled; do not grant anonymous access. No new credentials, real child details or existing Git history are included.
