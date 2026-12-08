# Little Steps v3.1 — Parent sign-in

Back up the existing folder. Replace index.html, app.js, sw.js, and add auth.js and auth.css from this package. Keep your existing config.js (public/publishable key only). No SQL changes. The remaining files are included for a full clean install; do not overwrite custom changes unnecessarily.

In Supabase Authentication > URL Configuration, set Site URL to the eventual GitHub Pages URL, and allow the exact deployed URL (including /index.html if used) and the local test URL http://localhost:8000/ (and /index.html if used) as Redirect URLs. Keep public signup disabled. Password recovery uses Supabase email delivery; default email limits/recipient restrictions may require configured SMTP for family accounts. Do not share recovery links.

Run python -m http.server 8000 and open http://localhost:8000/. Hard refresh. If old UI persists, use DevTools > Application > Service Workers > Update or Unregister, then reload. Do not clear storage if you need unsynced demo records.

Test with dummy data: sign in with Remember me checked, close/reopen; sign out; sign in unchecked, close tab and open a new one; test show/hide password; test recovery email and reset link, and sign in with new password. Check both parent accounts when Ayah is enrolled. Session storage may survive browser session restoration; sign out on shared devices. Sign out is local to the current device. Never store passwords in app code. Browser/OS password manager can offer biometric autofill if supported; app-native biometrics/passkeys are not implemented. The login screen is blue by default; selected child theme is applied after login. No live Supabase or browser testing was performed. JavaScript syntax checks only.
