# GitHub Pages deployment

## Before pushing
- Verify `config.js` contains only the project URL and publishable/anon key. It is needed by the static site; do not ignore it without a replacement configuration mechanism.
- Check `git status` and `git diff --cached` for secrets, personal records, exports and receipts. `.gitignore` does not untrack existing files or erase history.
- Verify RLS and Storage policies before exposing actual records. Use dummy data during testing.
- Keep `index.html` in the published root. Do not publish the ZIP instead of its contents.

## Existing repository
```powershell
git status
git remote -v
git add README.md CHANGELOG.md docs/
git diff --cached
git commit -m "Organise Little Steps documentation"
git push
```
Stage other reviewed application changes separately as needed. If no repository exists, create an empty `little-steps` repo, initialise Git and configure its remote before pushing.

## Pages settings
Repository Settings > Pages > Deploy from a branch > main > /(root) > Save. Open the URL GitHub reports (typically `https://YOUR-USERNAME.github.io/little-steps/`). Configure Supabase Site URL and redirect URLs accordingly.

## Phone installation
Android Chrome: menu > Install app or Add to Home screen. iPhone Safari: Share > Add to Home Screen. Test on both phone and PC. The PWA caches the app shell, not private cloud data; full offline editing is not implemented.

## Release workflow
Test changes locally or on a development branch with dummy data; merge reviewed changes to main. Keep version history in CHANGELOG.md and track failures in TESTING.md. A development branch alone does not isolate database changes.
