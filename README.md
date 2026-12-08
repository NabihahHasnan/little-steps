# Little Steps — Growing Together

A mobile-first family learning, development and administration PWA. Version 3.1; development preview. Designed for one family, multiple children and separate Ibu/Ayah accounts.

## Quick start
Open the application folder in VS Code and run `python -m http.server 8000`. Visit http://localhost:8000/. No build step is required. Preserve your existing `config.js` when upgrading.

## Documentation
- [Local setup](docs/SETUP.md)
- [Supabase setup and security](docs/SUPABASE.md)
- [GitHub Pages deployment](docs/DEPLOYMENT.md)
- [Testing checklist](docs/TESTING.md)
- [Features and limitations](docs/FEATURES.md)
- [Version history](CHANGELOG.md)

## Architecture
Static HTML/CSS/JavaScript, Supabase Auth/PostgreSQL/private Storage, GitHub Pages, PWA app-shell caching. Shared book and milestone templates; child-specific learning and family records. Browser demo data is local, not automatically transferred to the cloud.

## Privacy
Use only a publishable or legacy anon key in frontend configuration. Never commit private documents, real child data, passwords or secret/service-role keys. Use dummy records until access controls have been tested. This release has not been verified against a live Supabase project or physical devices.
