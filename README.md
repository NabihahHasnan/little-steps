# Little Steps — family learning journal
A mobile-first static PWA, with a browser-only demo and optional shared Supabase backend. Dedicated to one family. No build step.

## 1. Try it on your computer
Unzip into a folder, open that folder in VS Code, and in the terminal run:

    python -m http.server 8000

Open http://localhost:8000. The starter library has five books inferred from your photo and two placeholder reading books (Iqra 1 and Bacaan BM). Edit their names, page totals and photos. No actual learning history has been assumed. Demo entries stay in the current browser and are NOT transferred automatically to the cloud. Export any demo history you wish to keep.

## 2. Set up shared access
1. Create a dedicated project at https://supabase.com/dashboard.
2. Open SQL Editor, paste schema.sql and run it once. It creates tables, access policies and starter book records.
3. In Authentication → Users, create two email/password users (Mama and Papa), confirming the email if prompted. Copy each user's UUID. Do not put passwords in source code. Disable public sign-ups in Authentication settings. This does not replace database authorization.
4. Run this separately in SQL Editor, replacing the placeholders with the two actual UUIDs:

    insert into public.parents(id,name) values ('MAMA-USER-UUID','Mama'),('PAPA-USER-UUID','Papa');

5. Open the project Connect/API settings and copy the project URL and **publishable key** (legacy anon key also works). Edit config.js:

    window.LITTLE_STEPS_CONFIG = { url: 'https://YOUR-PROJECT.supabase.co', key: 'YOUR-PUBLISHABLE-KEY' };

Never use a secret or service_role key. The publishable key is intentionally browser-visible; access is controlled by SQL policies. Both enrolled accounts can edit all family records. Only the database administrator can enroll more parents. Do not reuse this schema for unrelated families.
6. Test locally: sign in as Mama, log a lesson, sign out, sign in as Papa and check that the entry is visible. Confirm an unenrolled account cannot read data. Do not publish real child data until these checks pass.

## 3. Deploy to GitHub Pages
1. Create a GitHub repository named little-steps. Upload the contents of this folder (index.html must be at repository root). Do not upload exports, family photos, passwords or real data to the repository. config.js should contain only the public key and URL.
2. Repository Settings → Pages → Deploy from a branch → main / (root) → Save.
3. Open the URL shown by GitHub, typically https://YOUR-USERNAME.github.io/little-steps/ . Share the URL privately with your husband; the site itself is public but the shared data requires enrollment and login.
4. Open the site on a phone. iPhone: Safari → Share → Add to Home Screen. Android: Chrome menu → Install app or Add to Home screen (wording varies).

## Daily use
Log a lesson, choose a book or free play, add the skill, pages, understanding, minutes and optional mood/notes. Mark pages complete only when intended. Repeating a completed page does not inflate progress: the dashboard counts unique numeric pages and finds the first uncompleted page. Page totals are optional. Use identical skill names for repeat practice so the latest outcome is grouped correctly. Revisions show skills whose latest observation is With help or Needs practice. Chinese is recorded as the printed language only, not a subject. Photos are resized and saved in the access-controlled database rather than the public repository.

## Limitations and checks
Cloud sync uses refresh/reopening and reload after saving, not live push. Internet is required for cloud access; the PWA includes an app-shell service worker, not an offline cloud editing queue. The CSV exports lessons (not a complete database backup). Calendar shows daily counts; history provides filtering and editing. No public registration, no automated grading. This version has JavaScript syntax checks, not live Supabase or physical-device testing. Test your configured deployment before relying on it. Use your Supabase database backup options for a fuller backup. The photo field supports JPEG/PNG/WebP; some iPhones may need photos converted from HEIC. Supabase docs: https://supabase.com/docs/reference/javascript/initializing and https://supabase.com/docs/guides/database/postgres/row-level-security .
