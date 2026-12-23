# Changelog

## 3.9 — Milestones redesign, delete, usernames

- **Child → Milestones** is redesigned: a progress summary, coloured category groups that fold open, compact rows with a status pill, and filters (All, Not checked, Working on it, Achieved).
- Tap a milestone to record a check in one tap. Earlier checks are listed there too, to edit or delete.
- **Settings → Reusable milestone templates** can search, filter by category, select several, select all found, or **delete all** (type DELETE). Every delete can be undone straight after.
- 9 new categories: Infant-Toddler, Practical Life, Sensorial, Language Arts, Geography, History, Cosmic Studies, Science and Visual Arts.
- **Sign in with a username** (e.g. ibu or abi). Full emails still work. Run `database/username-login.sql` in Supabase to rename the accounts.
- **Settings → Your account** shows who is signed in and has **Change password**.
- Fixed: tapping empty space on a page redrew it and jumped to the top. This also stopped milestone groups from opening.

## 3.8 — Milestone templates from a spreadsheet

- **Settings → Reusable milestone templates** gets **⇩ Base template**, **⇩ My milestones** and **⇧ Upload CSV**.
- The base template (`assets/templates/milestone-templates.csv`) has 165 milestones from birth to 6 years: social, communication, thinking, movement and self-care, adapted from the CDC milestone checklists (2022). It also covers Iqra and doa, Bahasa Malaysia, English and Maths for ages 3 to 6.
- Edit in Excel or Google Sheets, then upload. The preview shows what is new, changed, unchanged and wrong before anything is saved.
- Rows are matched by id, or by title plus ages, so re-uploading never makes duplicates. Nothing is ever deleted.
- Handles Excel quirks: semicolon-separated files and old Windows-1252 encoding.
- The open tab now scrolls into view on child pages too.

## 3.7 — Wishlist for viral food spots

- **Household → Wishlist:** paste a TikTok, Instagram or Google Maps link (or just a name) and the place is filled in for you:
  - Google Maps links give the name and exact location.
  - TikTok links read the caption through TikTok's public embed service and pick out the place from 📍 or "Lokasi:" lines, with the thumbnail and creator.
  - Instagram and short Maps links keep the link, and you type the name.
- One tap opens **Maps** or **Waze**, or the original post.
- **Want to go / Been there** with your own ⭐ rating, notes and photos. Filter by type (Makan, Café, Dessert, Kids-friendly…), and **🎲 Pick one for us**.
- Duplicate links are spotted, and wishlist places show up in Search.
- **Android:** once installed, Share from TikTok, Instagram or Maps → Little Steps opens the Wishlist with the link filled in.
- The open Household tab scrolls into view on small screens.
- Supabase: the same `database/PENDING-run-in-supabase.sql` now also allows wishlist places.

## 3.6 — Complete family toolkit

- **Vaccinations (child → Health):** the KKM National Immunisation Programme schedule worked out from the birthdate. Shows given, booked, due now and overdue doses, with progress. Tap the circle for "given today", or tap the name to book (opens the vaccination form, pre-filled). Matches vaccinations you typed in earlier.
- **Temperature chart (child → Health):** readings over 24 h, 3, 7 or 30 days, a 38 °C fever line, medicine doses marked on the time axis, tap a dot for its reading, and a table of every reading.
- **Album (new child tab):** every photo for a child, grouped by month, with filters for milestones, memories and other photos. Milestone observations can now have photos attached.
- **Bills (Household):** monthly or yearly bills come back each month by themselves. Shows paid or not, who paid, overdue in red, and next or previous month.
- **Tax relief (Household):** LHDN relief categories with limits (YA 2025) and progress bars. Child payments can be claimed in one tap (Taska is suggested as childcare), receipts can be attached, and a CSV export helps with e-Filing.
- **Yearly dates (Calendar):** anniversary, roadtax and insurance renewals, plus children's birthdays added automatically ("turns 3").
- **Home "Heads up":** overdue or soon-due bills and upcoming yearly dates.
- **Calendar** also shows bills and yearly dates.
- **Search** (🔍 at the top): children, logs, records, lessons, tasks, bills and shopping items. Every word must match. Tap a result to open it.
- **Reminders** (Settings): phone notifications for classes, appointments, vaccinations, medicine doses, tasks, bills and yearly dates while the app is open or recently used, plus **Add next 3 months to phone calendar** (an .ics file with alarms) for alerts that always arrive. Tapping a notification opens the app.
- **Dark mode** (Settings → Appearance: Auto, Light or Dark).
- Supabase: run `database/PENDING-run-in-supabase.sql` once (v3.3 and v3.5/3.6 together).

## 3.5 — Household: Tasks and Restock

- New **Household** tab in the bottom bar (Settings moves to the gear at the top right).
- **Tasks**: shared to-dos for Ibu, Abi or both, optional child tag, due date (Today / Tomorrow / In a week), repeat daily/weekly/monthly (ticking a repeating task creates the next one), overdue/today/coming up groups, progress bar, filter by person, done list with who did it, Undo.
- **Restock**: shared shopping list by category, quick-add chips (your most bought items first, then staples), tick when bought (shows who bought it), bought this week, share/copy the list to WhatsApp, Undo.
- Home shows Tasks and Restock tiles; the Log sheet gets Task and To buy shortcuts.
- Needs `database/migrations/migration-v3.5.sql` (new `household_items` table). Until it is run, the tab explains the one step.

## 3.4 — Phone-first redesign
- New "paper & ink" look across every screen: off-white background, bold outlines, pastel colour per child, black pill buttons (`css/theme.css`).
- One-tap logging from Home: each baby card has Feed, Diaper, Sleep/Wake and More. Diaper is two taps (type → saved); sleep starts and ends with one tap.
- Undo toast after every quick save instead of confirmation prompts.
- Log sheets open from the bottom of the screen with big chip choices: feed amounts (60–180 ml), a −/+ temperature stepper, and "give again" for recent medicines.
- Today tab shows a "now" strip (sleeping, medicine due soon), colour tiles for logging, and the day summary under the date.
- Child page tabs stay pinned while scrolling; profile edit is a pencil next to the child's name.
- Removed the status banner shown on every page; phone bar is Home, Calendar, Log, current child, More.
- Fix: a sleep started and ended in the same minute no longer counts as 24 hours.
- Bottom bar slot 4 is now **Children**: every child with today's summary, plus Add a child.
- Calendar shows every child together: coloured dots per child on each day (appointments, vaccinations, classes, fees due, lessons), tap a day for its agenda, filter by child, and a "Coming up this month" list.
- Fix: appointments were missing from the calendar grid on days without lessons.
- Fix: saving from a sheet (e.g. View / mark) no longer jumps to the top of the page.
- Fix: records opened from the family calendar now save to the right child.
- Sign-in: Show/Hide button centred in the password field; refresh button hidden on sign-in and shows "Up to date" after refreshing.
- Works when opened over Wi-Fi on a phone (record IDs no longer need https).

## 3.3 — Family dashboard and child pages
- Home is now a dashboard with one card per child: latest feed, diaper and sleep, medicine due, recent temperature, today's learning and classes, plus a Log button. "Coming up this week" lists events for all children.
- Each child has their own page with tabs: Today, Learning, Classes, Health, Milestones, Payments, Records. Chips switch child without leaving the tab.
- Today tab: quick log buttons (feed, diaper, sleep, temperature, medicine, lesson) and a day-by-day timeline with filters, edit/delete, full history and CSV export.
- Navigation: sidebar lists Home, Calendar, each child and Settings; phone bar is Home, Calendar, Add, current child, More.
- The last child viewed is remembered on each device.
- **Database:** run `database/migrations/migration-v3.3.sql` once to enable quick logs.
- Tests for quick-log helpers run in CI before every deploy.

## 3.1.1 — Documentation cleanup (documentation only)
- Consolidated setup, database, deployment, testing and feature documentation.
- No application or database changes included in this pack.

## 3.1 — Parent sign-in
- Remember me, show/hide password, recovery and password reset flows; refreshed login UI.
- No SQL changes. Native biometrics/passkeys not implemented.

## 3.0 — Growing Together
- Nunito/Inter typography, locally authored SVG icons, responsive layouts and child-specific blue/coral themes with manual overrides.
- `migration-v3.sql` adds gender and theme columns.

## 2.1 — Coral Edition
- Coral/pastel visual refresh, desktop sidebar and mobile bottom navigation; no schema changes.

## 2.0 — Family journal
- Multiple children, milestones, classes, health, insurance, personal records and annual receipt archives.
- Shared templates and child-specific records; private `family-private` storage bucket.

## 1.0 — Learning tracker
- Books, lessons, progress, skills, revision and CSV export.

All listed releases require live feature/security verification before production use.
