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
4. Open a text note called "deploy notes". You will collect these values as you go: Project URL, anon key, project ref, site address, Turnstile site key and secret key, `PURGE_SECRET`.

## 1. Supabase project (database, login, photos, realtime)

**1.1 Create the project**
1. supabase.com → Dashboard → **New project** (first time it asks you to create an organization: any name, type Personal, plan **Free**).
2. Name: `playtanchanmay`. **Database password**: click Generate, then **copy it into your notes** (you need it in 1.3). Region: **Southeast Asia (Singapore)**. Plan: Free. Click **Create new project**.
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

## 2. Cloudflare (the website)
Cloudflare now offers static sites through "Workers" (the screen with Build / Deploy commands). The repo already has `wrangler.jsonc` for it.

**2.1 Before you click Deploy**
1. GitHub → repo → Settings → Branches → **Default branch** → switch to `feature/hangout-i18n` → Update. (Cloudflare builds the repo's default branch as production. You need this for step 5 anyway; set it back to `main` after you merge.)
2. `git pull` so you have `wrangler.jsonc` (it must be on that branch).

**2.2 Fill the form**
- Connect GitHub (only select `dwd-area/playtanchanmay`), then:
- Project name: `playtanchanmay` (must equal `name` in `wrangler.jsonc`).
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy` (leave as is). Preview command: leave as is.
- **Enable Preview builds: turn OFF** (saves build minutes; previews would also have a different address that Turnstile does not know).
- Protect with Cloudflare Access: **off**.
- Advanced: Path `/`; API token: keep "Create new token" (it is made automatically).
- **Build variables** (the Variable name / Variable value boxes; add one by one):

  | Name | Value |
  |---|---|
  | `VITE_SUPABASE_URL` | your Project URL |
  | `VITE_SUPABASE_ANON_KEY` | the publishable key |
  | `VITE_TURNSTILE_SITE_KEY` | `1x00000000000000000000AA` (test key, replaced in step 3) |
  | `NODE_VERSION` | `22` |

  If the form has no place for build variables, add them after creating the project: project → **Settings** → **Build** → **Variables and secrets** (must be *build* variables, not runtime ones).

**2.3 Deploy**
1. Click **Deploy**. A build log runs (2 to 4 minutes). Look for `mediapipe: ready` (face filters work), then a successful deploy. If you see `mediapipe: skipped` the site still works, only face filters are off.
2. When it finishes, open the address shown (`https://playtanchanmay.<your-subdomain>.workers.dev`) and write it in your notes as your **site address**.
3. Project → Settings → Build → **Branch control**: production branch must be `feature/hangout-i18n`.
Check: the site opens, and you can enter a name and get in as a guest (the test Turnstile key accepts everyone). If so, Supabase and the website are connected. If a deep link such as `/join/ABC` shows an error page, tell me.

## 3. Turnstile (bot check)

**3.1 Create the widget**
1. Cloudflare dashboard → left menu **Turnstile** → **Add widget**.
2. Widget name: `playtanchanmay`. **Add hostname**: type your **site address without https://** (add `localhost` as a second one if you want to test locally with real keys). Widget mode: **Managed**. Pre-clearance: **No**.
3. **Create**. Copy the **Site key** and the **Secret key** into your notes.

**3.2 Tell Supabase the secret**
Supabase dashboard → **Authentication** → **Attack Protection** (older: **Settings**) → **Enable CAPTCHA protection** → provider **Cloudflare Turnstile** → paste the **Secret key** → **Save**.

**3.3 Give the site the site key and rebuild**
1. Cloudflare → Workers & Pages → your project → **Settings** → **Build** → **Variables and secrets** → edit `VITE_TURNSTILE_SITE_KEY` → paste the real **Site key** → Save.
2. project → **Deployments** (or **Builds**) → **Retry build** (or push any small commit) (the key is baked in at build time, so it will not change until a rebuild).
Check: open the site in a private window; you get in as a guest (a small "Success" check may flash). From now on bots are blocked. If login fails with a captcha message, see the problems table.

## 4. Edge functions (Butler, game AI, cleanup)
Docker Desktop should be running (some CLI versions use it to bundle functions).
```powershell
npx supabase secrets set PURGE_SECRET=<your secret> ALLOWED_ORIGIN=https://<site address>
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
- Chibi avatars (free AI drawing): needs a Cloudflare account on the **Workers Free** plan (10,000 neurons a day, about 300 drawings; on a paid plan extra use is billed). Create an API token with the **Workers AI** permission, then run `npx supabase secrets set CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=...` and `npx supabase functions deploy avatar-chibi`. Without it the Chibi button says the artist is unavailable. To draw the friends' chibi pictures once: `node scripts/make-chibi.mjs` (see the top of that file).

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
1. Open your site address on your computer and on a phone (mobile data is fine).
2. Computer: create a room with a key. Phone: join with that key.
3. Chat, play Tic-Tac-Toe, upload a photo (appears on both), open 📸 Camera on the phone (allowed because it is HTTPS), try a fortune game.
4. Then go through `docs/TEST_CHECKLIST.md`.

## 7. Free-tier guardrails
| Service | Free allowance | What to watch for us |
|---|---|---|
| Supabase | 500 MB database, 1 GB file storage, 5 GB egress, 50,000 monthly users, 500,000 function calls/month, 200 simultaneous realtime connections, 2 million realtime messages/month, 2 active projects | Photos are shrunk to ~300 KB, so ~3,000 photos fit in 1 GB (cap is 300 per room). Realtime messages: chat and games are tiny, but Draw & Guess strokes send many; check usage now and then. |
| Supabase pause | Project pauses after 1 week without activity | The keepalive job pings every 3 days. If paused: dashboard → Restore. |
| Cloudflare (Workers static assets) | Unlimited static requests and bandwidth; build minutes 3,000/month, 1 build at a time; 20,000 files, 25 MiB per file | Each push to the production branch is a build (~2-4 min); batch your pushes. |
| Turnstile | Free | none |
| GitHub Actions | Free minutes for these tiny jobs | Public repos: scheduled jobs are switched off after 60 days with no repo activity; re-enable in the Actions tab. |

On the Free plan Supabase does not charge you; going over a limit can restrict the project instead. Check usage in Supabase → Settings → Usage (or the Billing/Usage page).

## 8. Updating later
- Code: `git push` to the production branch; Cloudflare rebuilds in a few minutes.
- Database change: add a new migration file, then `npx supabase db push`. Never edit `0001_init.sql` after it is live.
- Function change: `npx supabase functions deploy <name>`.
- Roll back: Cloudflare → project → Deployments → pick an older version → Rollback.

## 9. Problems
| Symptom | Likely cause |
|---|---|
| Login stuck or "captcha" error | Turnstile hostname does not include your site address, or the site key was changed without a rebuild |
| Butler / games AI error from the browser (CORS) | `ALLOWED_ORIGIN` does not exactly match the site address (no trailing slash, https) |
| Everything fails after a quiet week | Supabase project paused: restore it and check the keepalive job |
| Camera button says it cannot open the camera | The page is not HTTPS (use the site address, not a LAN IP) |
| Build log says "cannot be automatically configured" / no `mediapipe:` lines | Cloudflare built the wrong branch (`main`): set Settings → Build → Branch control → Production branch to `feature/hangout-i18n`, then retry the build |
| Face filters say they could not load | The model file was not downloaded at build time; see the build log for `mediapipe:` lines |
