# Little Steps — Coral redesign

This is the v2 application with an updated responsive layout, not a new database. The SQL schema and migration are unchanged. Keep your existing config.js (Supabase URL and public/publishable key) when replacing the frontend. Do not copy service-role keys into the website. If your existing project has not yet received the v2 migration, review README-V2.md and back up the database before proceeding.

## Update the frontend
Back up your existing project. Replace index.html, style.css, app.js, family.js, manifest.json, sw.js and both PNG icons. Keep config.js and any deployment-specific files. Test using `python -m http.server 8000` and open http://localhost:8000. Publish the updated frontend to your existing GitHub Pages repository after testing. If an installed PWA shows the old design, close and reopen it or refresh the browser and reinstall the shortcut if needed.

## Design
Coral/pink accents, pastel category buttons, rounded cards, illustrated dashboard header, grouped desktop sidebar, and five-item mobile bottom navigation. Existing modules and receipt archive workflow are retained. Demo mode is local to one browser. The actual existing Supabase project is not modified by this package. Browser execution and live cloud integration have not been verified in this environment.
