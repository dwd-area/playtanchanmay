# Everyday workflow

Two branches:
- `dev`: where you edit. Pushing here changes nothing online.
- `feature/hangout-i18n`: the **live site**. Every push to it rebuilds https://playtanchanmay.dwd-area.workers.dev (2 to 4 minutes). When you merge to `main` one day, switch Cloudflare's production branch (Settings → Build → Branch control) and GitHub's default branch to `main`.

PowerShell, in the project folder.

## 1. Edit (any number of times)
```powershell
git checkout dev
git pull
npm run dev          # live preview at http://localhost:5173
# ...edit files...
npm run check        # must pass
git add -A
git commit -m "what you changed"
git push
```

## 2. Publish (when you want the live site updated)
```powershell
git checkout feature/hangout-i18n
git pull
git merge dev
git push
git checkout dev     # go back to editing
```
Then open the Cloudflare project → Builds: a new build for your commit should end with "Success". Reload the site (Ctrl+F5) and check your change.

## 3. Special cases
| You changed | Extra step |
|---|---|
| Added or updated a library (`package.json`) | Run `npm install` and commit `package-lock.json` too, or the Cloudflare build fails at install |
| Database (new file in `supabase/migrations/`) | `npx supabase db push`. Never `db reset` on the cloud project. |
| A function in `supabase/functions/` | `npx supabase functions deploy <name>` (`purge-rooms` needs `--no-verify-jwt`) |
| A Cloudflare variable (e.g. Turnstile site key) | Push a new commit afterwards (an empty one is fine: `git commit --allow-empty -m "rebuild"`); "Retry" reuses the old commit |

## 4. If a build fails
Cloudflare project → Builds → open the build → read the last red lines. Common ones: lockfile out of sync (run `npm install`, commit the lockfile), TypeScript error (run `npm run check` locally first), wrong branch built (production branch must be `feature/hangout-i18n`).

Roll back: Cloudflare project → Deployments → pick an older version → Rollback.

## 5. Still to do before sharing the link widely
See the checklist at the end of `docs/ROADMAP.md` (real Turnstile, AI keys).

More: `docs/DEPLOY.md` (first-time setup), `docs/TEST_CHECKLIST.md`, `docs/GAME_RULES.md`.
