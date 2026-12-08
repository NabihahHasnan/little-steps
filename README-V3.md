# Little Steps v3.0 — Growing Together

This is an incremental UI upgrade of Coral v2. Keep your existing configured config.js; the ZIP contains a blank demo configuration. Back up your current repository and database first.

1. In your existing Supabase project SQL Editor, run migration-v3.sql **after** confirming the v2 children table exists. It adds two columns without deleting existing data. Do not rerun migration-v2.sql on an already migrated project.
2. Copy the updated application files into your existing project, including ui.js and v3.css. Preserve your own config.js. Never put service-role keys into GitHub.
3. Run `python -m http.server 8000` and open http://localhost:8000. Test with dummy records first. In Settings > Family management > Edit, set gender and appearance. Automatic uses blue for boys/unspecified and coral for girls. The same preference is stored per child in Supabase.
4. Check both parents' accounts, switching children, page progress, milestone templates, payment uploads and annual ZIP export. Verify receipt ZIPs before removing attachments. The existing private family-private bucket remains unchanged. Do not upload real sensitive documents until RLS and storage access have been verified.
5. Publish the updated files to your existing GitHub Pages repository. Refresh or close/reopen the installed PWA if old styling is cached.

Changes: Nunito and Inter web fonts (system fallback), local hand-authored outline SVG icons (not the official Lucide library), child-specific themes, more compact desktop launchpad, mobile bottom navigation with quick add and Modules, responsive dialogs, reduced-motion aware feedback. Existing v2 modules and archive implementation retained, not rewritten. Growth charts and advanced analytics from the mockups are not newly implemented in this release. No live browser or Supabase test has been performed. Existing book covers still use the v2 database representation, not a new Storage bucket. External fonts and Supabase/ZIP libraries require internet on first load. Demo data is local and not shared.
