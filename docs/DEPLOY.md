# Deploy (free tier only)

Goal: the app online on **Cloudflare Pages** (site) + **Supabase** (database, login, photos, realtime, functions) + **Cloudflare Turnstile** (bot check) + **GitHub Actions** (keep-alive and room cleanup). No credit card is needed for any of them. Do the steps in order; each takes a few minutes. Commands are for PowerShell in the project folder.

Limits below were checked on 2026-12-07 on the vendors' pages; they can change, so glance at the pricing pages now and then.

## 0. Before you start
Menu names in dashboards change from time to time. If a name below is not there, look for the closest one.

1. Make three free accounts, all with "Sign in with GitHub" if offered: [Supabase](https://supabase.com), [Cloudflare](https://dash.cloudflare.com/sign-up). (GitHub you have.) No credit card is asked.
2. In PowerShell, in the project folder: `git pull`, `npm install`, `npm run check` (must pass).
3. Make the cleanup secret (a long random text) and **save it in a note**. It is called `PURGE_SECRET` below:
   ```powershell
   -join ((48..57)+(97..122) | Get-Random -Count 32 | ForEach-Object {[char]$_})
   ```
4. Open a text note called "deploy notes". You will collect these values as you go: Project URL, anon key, project ref, `pages.dev` address, Turnstile site key and secret key, `PURGE_SECRET`.

## 1. Supabase project (database, login, photos, realtime)

**1.1 Create the project**
1. supabase.com → Dashboard → **New project** (first time it asks you to create an organization: any name, type Personal, plan **Free**).
2. Name: `playtogether`. **Database password**: click Generate, then **copy it into your notes** (you need it in 1.3). Region: **Southeast Asia (Singapore)**. Plan: Free. Click **Create new project**.
3. Wait about 2 minutes until the page shows the project dashboard.

**1.2 Copy the three values**
1. Left menu → **Project Settings** (gear) → **API** (newer dashboards: **API Keys**).
2. Copy **Project URL** (`https://xxxx.supabase.co`) into your notes. The part `xxxx` is the **project ref**.
3. Copy the **Publishable key** (`sb_publishable_...`, the copy button in the table). It is safe in the browser because every table has row security. Use it everywhere this guide says "anon key".
4. Do **not** copy the **Secret key** (or the old `service_role` key) anywhere; it must never go in the site or in GitHub.

**1.3 Create the tables from your computer**
```powershell
npx supabase login
```
A browser tab opens, click **Authorize**, then go back to PowerShell.
```powershell
npx supabase link --project-ref <xxxx>
```
Paste the database password when asked.
```powershell
npx supabase db push
```
It lists `0001_init.sql` and asks to continue: type `Y`, Enter. You should see "Finished supabase db push".
Check: dashboard → **Table Editor** lists tables such as `rooms`, `images`, `chat_messages`. Never run `db reset` on this cloud project (it would erase everything).

**1.4 Allow guest login**
Dashboard → **Authentication** → **Sign In / Providers** (older: **Providers**) → find **Anonymous Sign-Ins** → switch on **Allow anonymous sign-ins** → **Save**.

**1.5 Quick checks**
- **Storage**: a bucket `room-images` exists (private).
- **Realtime** → Settings (if shown): leave "Allow public access" **off**, so only room members can join the private channels.

## 2. Cloudflare Pages (the website)

**2.1 Connect GitHub**
1. dash.cloudflare.com → left menu **Workers & Pages** → **Create application** → tab **Pages** → **Import an existing Git repository** (if you only see Workers, look for the small link "Looking to deploy Pages? Get started").
2. **Connect GitHub** → authorize Cloudflare. Choose **Only select repositories** → `dwd-area/playtanchanmay` (a private repo is fine) → Install & Authorize.
3. Select the repository → **Begin setup**.

**2.2 Settings**
- Project name: `<name>` (this becomes `https://<name>.pages.dev`; pick something short, lower-case, not easy to guess if you want it less discoverable).
- Production branch: **`feature/hangout-i18n`** (open the dropdown and pick it; switch to `main` after you merge).
- Framework preset: **None**. Build command: `npm run build`. Build output directory: `dist`. Root directory: leave empty.
- **Environment variables** (Add variable, one by one):

  | Name | Value |
  |---|---|
  | `VITE_SUPABASE_URL` | your Project URL |
  | `VITE_SUPABASE_ANON_KEY` | the publishable key |
  | `VITE_TURNSTILE_SITE_KEY` | `1x00000000000000000000AA` (test key, replaced in step 3) |
  | `NODE_VERSION` | `20` |

**2.3 Deploy**
1. Click **Save and Deploy**. A build log appears (2 to 4 minutes).
2. In the log look for `mediapipe: ready` (face filters will work) and finally "Success: Your site was deployed". If you see `mediapipe: skipped`, the site still works but face filters will not.
3. Click the `https://<name>.pages.dev` link and write it in your notes.
Check: the site opens and you can enter a name and get in as a guest (the test Turnstile key accepts everyone). If it does, Supabase and the website are connected.

## 3. Turnstile (bot check)

**3.1 Create the widget**
1. Cloudflare dashboard → left menu **Turnstile** → **Add widget**.
2. Widget name: `playtogether`. **Add hostname**: type `<name>.pages.dev` (add `localhost` as a second one if you want to test locally with real keys). Widget mode: **Managed**. Pre-clearance: **No**.
3. **Create**. Copy the **Site key** and the **Secret key** into your notes.

**3.2 Tell Supabase the secret**
Supabase dashboard → **Authentication** → **Attack Protection** (older: **Settings**) → **Enable CAPTCHA protection** → provider **Cloudflare Turnstile** → paste the **Secret key** → **Save**.

**3.3 Give the site the site key and rebuild**
1. Cloudflare → Workers & Pages → your project → **Settings** → **Variables and Secrets** (or Environment variables) → Production → edit `VITE_TURNSTILE_SITE_KEY` → paste the real **Site key** → Save.
2. **Deployments** tab → the latest deployment → **⋯** → **Retry deployment** (the key is baked in at build time, so it will not change until a rebuild).
Check: open the site in a private window; you get in as a guest (a small "Success" check may flash). From now on bots are blocked. If login fails with a captcha message, see the problems table.

## 4. Edge functions (Butler, game AI, cleanup)
Docker Desktop should be running (some CLI versions use it to bundle functions).
```powershell
npx supabase secrets set PURGE_SECRET=<your secret> ALLOWED_ORIGIN=https://<name>.pages.dev
npx supabase functions deploy purge-rooms --no-verify-jwt
npx supabase functions deploy butler
npx supabase functions deploy ai-generate
```
- `--no-verify-jwt` on `purge-rooms` is needed because the publishable key is not a JWT; the function protects itself with `PURGE_SECRET`.
- No spaces around `=`; `ALLOWED_ORIGIN` has `https://`, **no** trailing slash.
- Check: dashboard → **Edge Functions** lists the three functions. `npx supabase secrets list` shows `PURGE_SECRET` and `ALLOWED_ORIGIN`.
- Test the cleanup function (PowerShell, use `curl.exe`, not `curl`):
  ```powershell
  curl.exe -X POST "https://<xxxx>.supabase.co/functions/v1/purge-rooms" -H "apikey: <publishable key>" -H "x-purge-secret: <PURGE_SECRET>"
  ```
  Expected: `{"purged":0}`. `forbidden` means the secret differs from the one you set.
- The Butler and game AI say "resting" until you add AI keys. Later: `npx supabase secrets set AI_PROVIDERS=gemini,groq GEMINI_API_KEY=... GEMINI_MODEL=... GROQ_API_KEY=... GROQ_MODEL=...` (see `supabase/functions/.env.example`).

## 5. GitHub Actions (stay awake, delete old rooms)

**5.1 Secrets**
GitHub → repo `playtanchanmay` → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, three times:

| Name | Value |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | the publishable key |
| `PURGE_SECRET` | the same secret as in step 4 |

**5.2 Default branch (important)**
Scheduled jobs run **only from the default branch**. Repo → **Settings** → **Branches** → Default branch → ⇄ (switch) → choose `feature/hangout-i18n` → Update → confirm. (Set it back to `main` when you merge.)

**5.3 Run each job once**
Repo → **Actions** tab → left list **keepalive** → **Run workflow** (right side) → **Run workflow**. Refresh after about 20 seconds: a green check means it works. Do the same for **purge-rooms**. A red cross: open the run; a `401/403` means a wrong secret or key in 5.1.

## 6. Check it works
1. Open `https://<name>.pages.dev` on your computer and on a phone (mobile data is fine).
2. Computer: create a room with a key. Phone: join with that key.
3. Chat, play Tic-Tac-Toe, upload a photo (appears on both), open 📸 Camera on the phone (allowed because it is HTTPS), try a fortune game.
4. Then go through `docs/TEST_CHECKLIST.md`.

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
