# Little Steps 🌱 — Growing Together

A private, mobile-first family journal for learning, development, health and everyday administration. Designed for Ibu and Ayah to manage multiple child profiles in one shared workspace.

**Version:** 3.1 · Development preview  
**Stack:** HTML, CSS, JavaScript, Supabase, GitHub Pages and PWA

## Features

- Learning sessions, reusable book library, skills and age-based milestones.
- Individual child profiles, automatic age calculation and blue/coral appearance preferences.
- Classes, attendance, calendars, clinic appointments, vaccination and growth records.
- Insurance, contacts, favourites, memories and personal records.
- Payments, private receipt uploads and annual ZIP archives that retain payment history.
- Parent authentication, remembered sessions and password recovery.

Features require live testing; see [testing checklist](docs/TESTING.md). Biometric authentication is not implemented.

## Project structure

The following is the intended organised layout. Runtime references must match the actual file locations.

```text
little-steps/
├── .github/
│   └── workflows/
│       └── deploy.yml
├── assets/
│   └── icons/
│       ├── icon-192.png
│       └── icon-512.png
├── css/
│   ├── style.css
│   ├── v3.css
│   └── auth.css
├── js/
│   ├── app.js
│   ├── auth.js
│   ├── family.js
│   └── ui.js
├── database/
│   ├── schema.sql
│   ├── migrations/
│   │   ├── migration-v2.sql
│   │   └── migration-v3.sql
│   └── security/
│       ├── verify-rls.sql
│       └── verify-storage.sql
├── docs/
│   ├── SETUP.md
│   ├── SUPABASE.md
│   ├── DEPLOYMENT.md
│   ├── TESTING.md
│   ├── FEATURES.md
│   └── archive/                 # Optional old documentation
├── .gitignore
├── config.js                    # Local only; ignored by Git
├── config.example.js
├── index.html
├── manifest.json
├── sw.js
├── CHANGELOG.md
└── README.md
```

## Local development

1. Open the project directory in VS Code.
2. Copy `config.example.js` to `config.js` if a local configuration does not exist. Set the Little Steps Supabase project URL and publishable key; never use a secret or service-role key.
3. Run `python -m http.server 8000` from the project root.
4. Open <http://localhost:8000/> and sign in.

## Deployment

GitHub Actions generates the public-facing `config.js` from repository secrets and publishes the static application to GitHub Pages.

| Repository secret | Purpose |
| --- | --- |
| `SUPABASE_URL` | Little Steps Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Browser-safe publishable key |

Set **Settings → Pages → Source → GitHub Actions**. Push to `main` and confirm that both build and deploy jobs succeed. The intended site URL is <https://nabihahhasnan.github.io/little-steps/>; deployment must be verified before use.

## Database and security

The application uses Supabase Auth, PostgreSQL and private Storage. For a new database, apply the base schema and v3 migration as described in [Supabase setup](docs/SUPABASE.md). Do not rerun non-idempotent migrations against an existing database. Confirm RLS and private storage policies, disable unrestricted registration, and test unauthorised access before storing real family data.

GitHub Secrets hide configuration from the current repository source, not from the deployed browser application. Publishable keys are not a substitute for access controls. Never commit private records, receipts, passwords or server-side keys. Revoke any exposed secret keys.

## Documentation

| Guide | Description |
| --- | --- |
| [Setup](docs/SETUP.md) | Local development |
| [Supabase](docs/SUPABASE.md) | Database, authentication and storage |
| [Deployment](docs/DEPLOYMENT.md) | GitHub Pages setup |
| [Testing](docs/TESTING.md) | Feature and security checks |
| [Features](docs/FEATURES.md) | Scope and limitations |
| [Changelog](CHANGELOG.md) | Release history |

## Receipt retention

Export annual receipt archives, verify the files, keep a secure backup, and only then remove eligible cloud attachments. Payment metadata remains in the database. Sensitive archives should be encrypted before external storage; ordinary Telegram cloud storage is not end-to-end encrypted.

---
Little moments, big discoveries. ♡
