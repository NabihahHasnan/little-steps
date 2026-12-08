# Local setup and upgrades

1. Back up the project folder, database and any local demo data you want to retain.
2. Open the folder containing `index.html` in VS Code.
3. Preserve your configured `config.js` (public key only). Blank configuration enables local demo mode; demo data is not synced or encrypted.
4. Run:

```powershell
python -m http.server 8000
```

5. Open http://localhost:8000/. Use dummy data initially.
6. For stale PWA assets, hard refresh (Ctrl+Shift+R); use DevTools > Application > Service Workers > Update or Unregister if necessary. Do not clear storage if unsynced demo records are needed.
7. In Settings > Family management, enter a test child, birthdate, gender and appearance. Add another child only from Settings.

## Project organisation
Keep `index.html`, `manifest.json` and `sw.js` in the root. SQL may be moved into `database/` with migrations and verification scripts in subfolders; Markdown may be moved into `docs/`. Moving runtime JS/CSS/icons requires updating HTML references, manifest, service worker cache and any other asset paths. This documentation pack does not perform that move.

## Upgrading to 3.1
The login update replaces `index.html`, `app.js`, `sw.js` and adds `auth.js`, `auth.css`. Preserve `config.js` and local customisations. No new SQL for v3.1. See [Supabase setup](SUPABASE.md) for earlier migrations.
