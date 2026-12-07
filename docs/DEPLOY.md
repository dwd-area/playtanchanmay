# Deploy (free tier only)

Goal: the app online on **Cloudflare Pages** (site) + **Supabase** (database, login, photos, realtime, functions) + **Cloudflare Turnstile** (bot check) + **GitHub Actions** (keep-alive and room cleanup). No credit card is needed for any of them. Do the steps in order; each takes a few minutes. Commands are for PowerShell in the project folder.

Limits below were checked on 2026-12-07 on the vendors' pages; they can change, so glance at the pricing pages now and then.

## 0. Before you start
- Accounts (all free): GitHub (you have it), [Supabase](https://supabase.com), [Cloudflare](https://dash.cloudflare.com).
- `git pull`, `npm install`, `npm run check` pass.
- Pick a project name for the web address. Cloudflare gives `https://<name>.pages.dev`. It cannot be renamed later (a custom domain can be added instead), so a temporary name is fine.
- Make one long random secret for room cleanup and keep it in a note:
  ```powershell
  -join ((48..57)+(97..122) | Get-Random -Count 32 | ForEach-Object {[char]$_})
  ```
  Below it is called `PURGE_SECRET`.

## 1. Supabase project
1. supabase.com → New project. Region: **Southeast Asia (Singapore)**. Save the database password.
2. Settings → API: note **Project URL**, the **anon public key**, and the **project ref** (the part before `.supabase.co`).
3. Link and create the tables (this only adds; never run `db reset` on the cloud project):
   ```powershell
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
4. Authentication → Sign In / Providers → turn on **Anonymous sign-ins**.
5. Check Storage shows the bucket `room-images`, and Database → Realtime is enabled.

## 2. Cloudflare Pages (the site)
1. Push is already on GitHub. Cloudflare dashboard → Workers & Pages → Create → **Pages** → Connect to Git → pick `playtanchanmay`.
2. **Production branch: `feature/hangout-i18n`** (change it to `main` after you merge).
3. Build command `npm run build`, output directory `dist`.
4. Environment variables (production):
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon key
   - `VITE_TURNSTILE_SITE_KEY` = leave as the test key `1x00000000000000000000AA` for now
   - `NODE_VERSION` = `20`
5. Save and deploy. First build also downloads the face-filter model (~4 MB); if that download fails the site still works, only face filters are off.
6. Note the address `https://<name>.pages.dev`.

## 3. Turnstile (bot check)
1. Cloudflare → Turnstile → Add widget. Hostname: `<name>.pages.dev` (add `localhost` too if you want to test locally). Mode: Managed.
2. Copy the **site key** and **secret key**.
3. Supabase → Authentication → Attack Protection → **Enable CAPTCHA protection** → Cloudflare Turnstile → paste the **secret key**.
4. Cloudflare Pages → your project → Settings → Variables: set `VITE_TURNSTILE_SITE_KEY` to the real **site key**, then Deployments → **Retry deployment** (variables are baked in at build time).

## 4. Edge functions
```powershell
npx supabase secrets set PURGE_SECRET=<your secret> ALLOWED_ORIGIN=https://<name>.pages.dev
npx supabase functions deploy purge-rooms
npx supabase functions deploy butler
npx supabase functions deploy ai-generate
```
The Butler and game AI answer "resting" until you add AI keys. Later:
`npx supabase secrets set AI_PROVIDERS=gemini,groq GEMINI_API_KEY=... GEMINI_MODEL=... GROQ_API_KEY=... GROQ_MODEL=...`
(see `supabase/functions/.env.example`).

## 5. Keep-alive and cleanup (GitHub Actions)
1. GitHub repo → Settings → Secrets and variables → Actions → add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `PURGE_SECRET`.
2. **Scheduled workflows only run from the repository's default branch.** Until you merge to `main`, set the default branch to `feature/hangout-i18n` (Settings → Branches), or the daily jobs will never fire.
3. Actions tab → run **keepalive** and **purge-rooms** once with "Run workflow"; both should turn green.

## 6. Check it works
Open `https://<name>.pages.dev` on two devices (one phone). Create a room, join with the key, chat, play a game, upload a photo, open the camera (works because the site is HTTPS). Then go through `docs/TEST_CHECKLIST.md`.

## 7. Free-tier guardrails
| Service | Free allowance | What to watch for us |
|---|---|---|
| Supabase | 500 MB database, 1 GB file storage, 5 GB egress, 50,000 monthly users, 500,000 function calls/month, 200 simultaneous realtime connections, 2 million realtime messages/month, 2 active projects | Photos are shrunk to ~300 KB, so ~3,000 photos fit in 1 GB (cap is 300 per room). Realtime messages: chat and games are tiny, but Draw & Guess strokes send many; check usage now and then. |
| Supabase pause | Project pauses after 1 week without activity | The keepalive job pings every 3 days. If paused: dashboard → Restore. |
| Cloudflare Pages | Unlimited bandwidth and requests, 500 builds/month, 1 build at a time, 20,000 files, 25 MiB per file | Each push to the production branch is a build; batch your pushes. |
| Turnstile | Free | none |
| GitHub Actions | Free minutes for these tiny jobs | Public repos: scheduled jobs are switched off after 60 days with no repo activity; re-enable in the Actions tab. |

On the Free plan Supabase does not charge you; going over a limit can restrict the project instead. Check usage in Supabase → Settings → Usage (or the Billing/Usage page).

## 8. Updating later
- Code: `git push` to the production branch; Cloudflare rebuilds in a few minutes.
- Database change: add a new migration file, then `npx supabase db push`. Never edit `0001_init.sql` after it is live.
- Function change: `npx supabase functions deploy <name>`.
- Roll back: Cloudflare → Deployments → pick an older one → Rollback.

## 9. Problems
| Symptom | Likely cause |
|---|---|
| Login stuck or "captcha" error | Turnstile hostname does not include your `pages.dev` address, or the site key was changed without a rebuild |
| Butler / games AI error from the browser (CORS) | `ALLOWED_ORIGIN` does not exactly match the site address (no trailing slash, https) |
| Everything fails after a quiet week | Supabase project paused: restore it and check the keepalive job |
| Camera button says it cannot open the camera | The page is not HTTPS (use the `pages.dev` address, not a LAN IP) |
| Face filters say they could not load | The model file was not downloaded at build time; see the build log for `mediapipe:` lines |
