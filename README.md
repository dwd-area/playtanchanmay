> Coming back after a break? Read `docs/HANDOFF.md` first.

# Playtanchanmay

Private multiplayer hangout and games platform for 6–10 friends.

**Live site:** https://playtanchanmay.dwd-area.workers.dev

**Stack:** React + TypeScript + Vite + Tailwind · Supabase (Postgres, Anonymous Auth, Realtime, Storage, Edge Functions) · Cloudflare Turnstile (CAPTCHA) · Gemini API (via Edge Function) · Cloudflare Workers static assets (hosting)

---

## 1. Prerequisites

- Node.js 20+
- Docker Desktop (runs local Supabase)
- Supabase CLI (`npm i -D supabase`, then use `npx supabase ...`)
- Optional: a Gemini API key from Google AI Studio (only for the AI Corner)

---

## 1a. Try the UI with no backend (demo)

No Docker, no Supabase, no keys needed. Only Node.js 20+.

```bash
git clone https://github.com/dwd-area/playtanchanmay.git
cd playtanchanmay
git checkout feature/hangout-i18n
npm install
npm run dev                  # http://localhost:5173
```

Run these inside the project folder (the one with `package.json`). Then open **http://localhost:5173/demo**.

| Page | What you can try |
| --- | --- |
| `/demo` | Hangout scene, zones, avatar/colour picker, fake chat with DMs and a fake Butler (canned replies, every 4th ask shows the limit message), vibes (sounds) and clock, room settings pop-up, game picker pop-up |
| `/demo/games/:gameId` | Hot-seat games on one screen where you play both seats: `tictactoe`, `connect4`, `draw`, `jigsaw`, `undercover` (4 seats). Switch which player you are with the buttons on top |
| `/demo/gallery` | Fake photo gallery: photo of the day (most reacted), albums, tags, reactions, comments, multi-select download. Your own uploads are really resized and shown, but nothing is saved |

What the demo does **not** do: real multiplayer, saving anything (a refresh resets it), real Butler/AI answers, room keys and invites, real downloads (the zip is only simulated), game settings (it uses defaults).

You can also switch language (EN/VI) and theme in the top bar. The `Full scene` / `Game strip` button changes the hangout layout.

---

## 2. Run locally (no cloud)

```bash
npm install
npx supabase init            # only if supabase/config.toml does not exist
```

### 2.1 Configure local Supabase

Edit `supabase/config.toml`. Edit the existing `[auth]` table, do not duplicate it:

```toml
[auth]
enable_anonymous_sign_ins = true

[auth.captcha]
enabled = true
provider = "turnstile"
secret = "env(TURNSTILE_SECRET)"
```

Create `supabase/.env` with Cloudflare's always-pass **test** secret:

```bash
TURNSTILE_SECRET=1x0000000000000000000000000000000AA
```

> After pulling schema changes (the single `0001_init.sql` is edited in place), run `npx supabase db reset` once.

### 2.2 Start the backend

```bash
npx supabase start           # applies everything in supabase/migrations
npx supabase status          # prints API URL and anon/publishable key
```

Local URLs: API `http://127.0.0.1:54321` · Studio `http://127.0.0.1:54323`

### 2.3 Frontend env

Create `.env.local`:

```bash
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<anon key from supabase status>
VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA
```

### 2.4 Run

```bash
npm run dev                  # http://localhost:5173
```

### 2.5 AI Corner locally (optional)

Create `supabase/functions/.env`:

```bash
GEMINI_API_KEY=<your key>
GEMINI_MODEL=<free-tier model name from AI Studio>
```

```bash
npx supabase functions serve --env-file supabase/functions/.env   # serves ai-generate and butler
```

Optional: `GEMINI_BUTLER_MODEL=<model>` in the same file to give the Butler its own model (defaults to `GEMINI_MODEL`).

**Butler:** in a room, press the 🎩 button (or `Alt+B`) next to the chat box and send a question. The reply is shared with the room and saved in chat history. Limits: 40 questions per person per day, 450 AI calls per day for the whole project, 10 s between questions. Personas (prompts, limits) live in `supabase/functions/_shared/personas.ts`.

### 2.6 Manual test checklist

Use one normal window and one incognito window. Each has its own anonymous identity.

1. Window A: enter a name, click **Create room**, copy the code from the URL.
2. Window B: enter a different name, paste the code, click **Join room**.
3. Both appear in the member list (presence).
4. Send chat messages from both sides.
5. Start Tic-Tac-Toe. Moves sync and only the player whose turn it is can move.
6. Close window B and reopen it. It reconnects and the game state is restored.
7. Window C (a third identity) joins the same room. It sees the room but cannot read data from other rooms.
8. Optional: with the function running, test the AI Corner button.

### 2.7 Stop the dev environment

Run every `npx supabase ...` command from the project folder (where `supabase/config.toml` lives).

| What | How |
|---|---|
| Frontend (`npm run dev`) | Press `Ctrl+C` in its terminal |
| AI function (`functions serve`) | Press `Ctrl+C` in its terminal |
| Local Supabase (Docker) | `npx supabase stop` |
| Docker Desktop | Quit it from the tray icon (optional, frees RAM) |

`npx supabase stop` keeps your data (it lives in Docker volumes). To wipe it:

```bash
npx supabase stop --no-backup   # stop and delete all local data
npx supabase db reset           # keep running, rebuild DB from migrations
```

Nothing auto-starts after a reboot. To resume: start Docker Desktop, then `npx supabase start`, then `npm run dev`.

If `supabase start` fails with "port is already allocated", an old project is still running. Run `npx supabase stop` from its folder, or list leftovers with `docker ps --filter "name=supabase_"` and remove them with `docker rm -f <name>`.

---

## 3. Deploy

**Step-by-step, free tier only: [docs/DEPLOY.md](docs/DEPLOY.md).** The notes below are the short version.

### 3.1 Supabase (cloud)

1. Create a project at supabase.com.
2. Link and push the schema:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
3. Dashboard → Authentication:
   - Enable **Anonymous sign-ins**.
   - Enable **CAPTCHA protection**, choose Turnstile, paste your real secret key.
4. Set secrets and deploy the function:
   ```bash
   npx supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=...
   npx supabase functions deploy ai-generate
   npx supabase functions deploy butler
   ```
5. Set the function secret `ALLOWED_ORIGIN` to your site (e.g. `https://myapp.pages.dev`); `_shared/cors.ts` reads it.

### 3.2 Cloudflare Turnstile

1. Cloudflare dashboard → Turnstile → add a widget.
2. Add your production hostname, e.g. your site address.
3. Site key goes in `VITE_TURNSTILE_SITE_KEY`. Secret key goes in Supabase's CAPTCHA settings.

### 3.3 Cloudflare Pages

1. Push the repo to GitHub.
2. Cloudflare → Workers & Pages → Create → Pages → connect the repo.
3. Build settings:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Environment variables (build-time):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_TURNSTILE_SITE_KEY`
5. `public/_redirects` already contains the SPA fallback (`/*  /index.html  200`).

### 3.4 Keep the free Supabase project awake

Rooms are deleted 7 days after the owner schedules it: deploy `supabase/functions/purge-rooms`, set the `PURGE_SECRET` function secret and the same GitHub secret, and `.github/workflows/purge.yml` runs it daily.

Free projects pause after about a week of inactivity. `.github/workflows/keepalive.yml` (already in the repo, must be on the default branch) pings the project every 3 days:

```yaml
name: keepalive
on:
  schedule: [{ cron: '0 3 */3 * *' }]
  workflow_dispatch:
jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - run: |
          curl -fsS "${{ secrets.SUPABASE_URL }}/rest/v1/" \
            -H "apikey: ${{ secrets.SUPABASE_ANON_KEY }}" > /dev/null
```

Add `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `PURGE_SECRET` as repository secrets.

---

## 4. Project structure

```text
supabase/migrations/    schema, RLS, RPC functions, storage policies
supabase/functions/     ai-generate (game AI), butler (house manager), _shared (personas, CORS)
src/lib/                Supabase client
src/features/           auth, rooms (realtime channel), chat, hangout (scene, avatars), gallery, ai
src/i18n/               locales/en.json (source of truth), vi.json, useT() hook
src/components/common/  Toast, SettingsBar
scripts/                i18n-check.mjs
docs/ROADMAP.md         decisions, data map, roadmap
src/games/              GameModule interface, registry, useGame, per-game folders
src/themes/             CSS-variable tokens, ThemeProvider (modern / retro)
src/pages/              Landing, Lobby, Room (hangout), GamePage, Library, AiCorner, Demo (no backend)
```

## 4.0000b Card games

Own button in the room ("Card games") listing Tiến lên and Sâm lốc; each game has its own page, waiting lobby, settings and rules pop-up.
Shared engine in `src/games/cards/`: `cards.ts` (card ids, seeded shuffle), `rules.ts` (what a play is, what beats what, per variant), `shed.ts` (table: deal,
turns, tricks, passing, chops, báo sâm, scoring), `ShedView.tsx` (screen). Add another card game by adding a variant or a new engine and one line in `registry.ts`.
Settings: games per match, turn timer, hints per game (rule-based suggestion, no AI quota), instant wins (Tiến lên), "Check that plays are legal" (turn it off to allow anything,
for a future AI referee). Hands are part of the shared state; each screen only shows its own player's cards. Rules are listed in each game's "How to play" pop-up.

## 4.0000a Game lobby

Every game opens a waiting room first (`src/games/lobby.ts`, `GameLobby.tsx`). The person who picks the game joins automatically, others tap Join,
anyone who joined can press Start once the minimum is reached; players are seated in join order. Join/leave/start go to the host, who applies them one at a time
and announces the result (no overwrites). People who leave the room are removed from the lobby after ~5 s. No joining after the game has started.

## 4.000 Speech to text

A 🎤 button next to Send in the chat box (and in Undercover hint turns) uses the browser's free Web Speech API. No server, no key, no quota.
Vietnamese is the default; the small VI/EN button switches the recognition language (remembered per browser). Chrome and Edge send the audio to
Google for recognition, so a one-time notice is shown. Not available in Firefox: the button is hidden there. Needs HTTPS or localhost.

## 4.0000 Undercover

4-10 players. Civilians share one word, the undercover has a similar one, optional Mr. White has none. Each player gets a timed turn to say a hint
(speech or typing, editable, shown live to everyone, saved when they press Done or time runs out), then discussion, secret vote, elimination.
Settings: word language (VI default), undercover count, Mr. White, hint time, discussion time. Rules and scoring are in `src/games/undercover/logic.ts`;
word pairs in `words.ts` (40 per language).

## 4.00 Direct messages

The chat box has a **Room** tab plus one tab per member currently online. A dot marks unread private messages. Private threads are visible only to the two people (database policy), the Butler never reads them, and they are not end-to-end encrypted: the project owner can read them in Supabase Studio. Members must be in the same room to message each other. Needs `npx supabase db reset` once if you set up the database before the Butler/DM schema change.

## 4.0 Vibes and clock

The room header has a music picker, volume slider and clock toggle (saved in this browser only). The sounds (rain, café, soft pad) are generated in the browser, so no audio files or licences are involved yet. To use real tracks, add files to `public/assets/music/` and add `src` to an entry in `src/features/vibes/vibes.ts`.

## 4.1 Languages

Strings live in `src/i18n/locales/<lang>.json`; `en.json` is the source of truth.

```bash
npm run i18n:check           # missing keys, placeholder mismatches, untranslated strings, unused keys
npm run check                # i18n check + type check + unit tests
npm test                     # unit tests only (game rules)
```

Open the app with `?i18n=keys` (dev only) to see keys instead of text. Add a language: new JSON file, then one import and one line in each map in `src/i18n/index.tsx`.

## 4.1a Room keys

When creating a room you can type a room name and your own key (8–24 letters or numbers, dashes allowed between groups, e.g. `friday-night`); leave it empty for a random 6-character key. Friends enter the key (or open `/join/<key>`) to get in. No password. Keys are case-insensitive and unique. The owner can change the key in room settings; the old key and old links then stop working. Wrong guesses are limited (8 misses per 10 minutes per account) and the lock switch closes a room to newcomers. Use a hard-to-guess key: anyone who knows it can join.

## 4.1b Invites and room settings

The ⚙ button in the room header opens a pop-up: invite link (copy or share), members, and for the room owner: rename, max players, lock the room (nobody new can join), remove members, delete the room. Non-owners can leave. Removing someone only removes their membership; they can rejoin with the link unless the room is locked. Needs `npx supabase db reset` once (schema changed: `rooms.locked`, owner policies).

## 4.2 Routes

| Path | What |
|---|---|
| `/` | Landing (name, avatar, create or join) |
| `/join/:code` | Invite link: Landing with the room code filled in |
| `/room/:code` | Hangout: scene, game list, chat, Butler |
| `/room/:code/gallery` | Photo gallery (upload, reactions, comments) |
| `/room/:code/games/:gameId` | Full-screen page for one game, e.g. `/room/AB12CD/games/connect4` |
| `/demo`, `/demo/games/:gameId`, `/demo/gallery` | UI-only preview, no backend |

All pages of a room share one realtime connection (`RoomLayout`), so presence, chat and music continue when you move between the hangout and a game.

## 5. Add a new game

(A new game gets its own page automatically from the registry. Seats are fixed when a game starts, so people joining or leaving do not reset the board. A missing player shows a "waiting for ... to come back" note. Latecomers watch.)


1. Create `src/games/<name>/` with `logic.ts` (pure `init` and `reduce`), `View.tsx`, `index.ts`. Add a `logic.test.ts` (see `connect4`).
2. Export a `GameModule` and add it to `src/games/registry.ts`.
3. Add `games.<id>.name` and `games.<id>.desc` to every locale file (the i18n check enforces this).
4. Set `defaultTheme` to `'modern'`, `'retro'` or `'inherit'`.

Games with hidden information (Werewolf) must keep state in an Edge Function and send each player only their own slice. Do not use the client-hosted `useGame` for them.

## 6. Security notes

- All tables have RLS. Room data is visible only to members via `is_room_member()`.
- Realtime channels are private (`room:<uuid>`) and guarded by policies on `realtime.messages`.
- Images are stored in a private bucket under `<room_id>/<user_id>/...` and served by signed URLs.
- The Gemini key exists only as an Edge Function secret.
- Client-hosted game logic can be cheated by the host. This is acceptable for friends, not for competitive play.

## 7. Free-tier limits to watch

- Supabase: project pausing, about 500 MB database, about 1 GB storage, Realtime connection and message limits.
- Gemini: model names and limits change. Check AI Studio before choosing `GEMINI_MODEL`.
- Turnstile and Cloudflare Pages: generous free limits, no action needed.

## 8. Troubleshooting

| Symptom | Likely cause |
|---|---|
| Sign-in fails with captcha error | Turnstile keys do not match the environment (use the test keys locally) |
| Chat does not update live | Chat reloads via the room channel (`chat:new`); check the room shows `(online)` |
| "Anonymous sign-ins are disabled" | `enable_anonymous_sign_ins = true` missing in `config.toml`; restart with `npx supabase stop` then `start` |
| "port is already allocated" | Another Supabase project is running; stop it (see 2.7) |
| `ROOM_NOT_FOUND` on join | Code typed wrong, or the room was created in a different Supabase instance |
| Channel never reaches `online` | Realtime policies missing, or the user is not a room member |
| AI returns 429 | Daily per-user quota reached (`consume_ai_quota`) |
| AI returns 502 | Bad `GEMINI_MODEL` or API key, or Gemini rate limit |
| `@/` imports fail | Alias missing in `vite.config.ts` or `tsconfig.json` |
## AI providers

Edge Functions call AI through `supabase/functions/_shared/llm.ts`. Set `AI_PROVIDERS` (for example `gemini,groq`) to choose the order; the next provider is used when one is rate-limited, failing or has no key. Any OpenAI-compatible service works (Groq, OpenRouter, Cloudflare Workers AI, or `custom`). Keys and model names live only in function secrets; see `supabase/functions/.env.example`.
