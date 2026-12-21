> Project paused 2026-12-21. Start with `docs/HANDOFF.md` (current status, setup state, gaps, next steps).

# Playtanchanmay: integration plan and roadmap

Last updated: 2026-11-30. Status: steps 1-2 built (UI previewable at /demo). Step 3 (Butler) built, untested against a live backend. Steps 4 (vibes + clock) and 5 (direct messages) built, untested against a live backend. Seat fix, Connect Four, Draw & Guess and Jigsaw done. Invites, room settings, custom room keys and the gallery done. Next: AI features, backend verification, deployment.

## 1. Working locally today

- Landing page, anonymous sign-in with Cloudflare Turnstile test keys, create and join room by code
- Presence (online list), room chat, Tic-Tac-Toe (host-authoritative, synced over Realtime)
- Modern and Retro theme tokens, local Supabase (single `0001_init.sql` migration), README

## 2. Agreed decisions

**Look and feel**
- Both themes stay: Retro and Modern, implemented once with CSS variables only.
- Hangout scene appears on the Room page when no game runs, and shrinks to a thin strip while a game is active (client-side layout only).
- UI text is neutral. Room objects and Butler lines are jokey, in every language.
- All assets are placeholders for now (emoji avatars, Press Start 2P and VT323 fonts, no music). Real assets go in `public/assets/`; check font and music licenses before deploying.

**Language (built in from the start)**
- `src/i18n/locales/en.json` is the source of truth. `vi.json` must have the same shape, so TypeScript flags missing keys.
- `npm run i18n:check` reports missing keys, unused keys, mismatched `{placeholders}`, and strings still identical to English.
- Dev-only `?i18n=keys` shows keys instead of text. Vite hot-reloads edits.
- Game modules carry translated names and descriptions. A third language is one new file.

**Butler (house manager)**
- Lives only in the Room hangout scene. Greets joins, suggests games, answers questions.
- Replies in the UI language by default, and adds the other language when asked or when a setting is on.
- Replies are shared with the whole room and saved to chat history, so old replies load with the rest of the chat.
- Context comes from the last few database rows on the server. The client sends only the question.
- Butler never reads direct messages.

**Per-game AI personas**
- Personas are a server-side registry in the Edge Function (system prompt, model, temperature, output format, daily limits).
- A game module declares `aiPersona: '<id>'`. Clients send a persona id, never a prompt.

**Direct messages**
- Between members of the same room only. Chat panel gets tabs: Room plus one thread per person, with unread dots.
- Not end-to-end encrypted. The project owner can read them in Supabase Studio.
- DMs are tied to the anonymous account, so clearing browser data starts a new identity.

**Low data exchange**
- Presence carries only zone, avatar, color and spawn x (about 100 bytes), sent on change. Avatars walk using local animation, nothing per frame.
- Join and leave are toasts from presence events, with no database writes.
- Chat loads the last 30 messages, then pages older ones on scroll-up with an id cursor. New-message pings carry no content and clients fetch only newer ids.

**AI quota**
- Use a Flash-Lite-class model for Butler. Gemini free-tier limits are per project, so everyone shares one pool.
- Figures from a third-party tracker (Nov 15, 2026, not official): Flash-Lite 15 requests/min and 500/day; Flash 20/day. Verify in Google AI Studio, Rate limits, before relying on them.
- Planned limits: Butler 40 per user per day (about 280 for 7 people), roughly 220 left for games and trivia, global cap about 450 per day, 10-second cooldown per user.
- Our counter resets at midnight UTC, Gemini's at midnight Pacific, which is why the global cap exists.

## 3. Where data lives

**Database (Supabase)**

| What | Table |
|---|---|
| Anonymous accounts | `auth.users` |
| Name, avatar, color | `profiles` |
| Rooms and membership | `rooms`, `room_members` |
| Room chat, Butler lines, DMs | `messages` |
| Photo metadata (files in Storage bucket `room-images`) | `images` |
| Reactions and comments | `image_reactions`, `image_comments` |
| Final game results | `game_results` |
| AI usage counters | `ai_usage` |

**Browser local storage (per person, per browser, always wrapped in try/catch with defaults)**
- Supabase login session (the anonymous identity)
- Theme and light/dark mode
- Language
- Music volume, selected vibe and clock on/off
- DM "last read" markers (one JSON entry per room)
- Butler "hint seen" flag
- Last-used display name, avatar and color (prefills the Landing page)

Not synced to the database on purpose: the identity lives in the same local storage, so a database copy would be orphaned on a new browser. Revisit only if an "upgrade my account" feature is added; then add a `preferences` JSON column to `profiles`.

**Not stored anywhere persistent**
- Game moves and board state (browsers only, over Realtime)
- Presence, avatar zone and position, join and leave toasts
- Secrets (Gemini key, Turnstile secret): Edge Function and Supabase settings only

## 4. Schema changes (edit `0001_init.sql`, then `npx supabase db reset` once)

- `profiles`: add `color_idx`.
- `messages`: add `kind` (user, ask, butler, system), make `user_id` nullable, add `recipient_id` (empty means room-wide). Index on room and id.
- Access rules: clients may insert only `user` and `ask` rows; Butler rows are written by the Edge Function (service role, after a membership check); a DM can be read only by its sender and recipient, and only sent to a member of the same room.
- `consume_ai_quota(persona, per_user_max, global_max)` with per-persona rows and one global row in `ai_usage`.

## 5. Roadmap

**Step 1: foundations**
- i18n system and toasts, every existing page moved onto it
- Schema edits above
- Chat fix: incremental fetch plus scroll-up paging (replaces the current reload-50-on-every-ping)

**Step 2: hangout scene**
- Scene with clickable objects, `PixelAvatar` with walk and action bubbles, two zones with a "sit here" toggle
- Avatar and color picker on the Landing page
- Works in both themes, collapses to a strip during games

**Checkpoint: you review steps 1-2 before anything else is built.**

**Step 3: Butler**
- Butler component and hotkey, `butler` persona and registry in the Edge Function, shared replies saved to history, per-persona quota with global cap

**Step 4: vibes**
- Music player (placeholder tracks), volume slider, optional clock widget

**Step 5: direct messages**
- Tabs per person, unread dots

**Later (from plan.md)**
- Games: Connect Four, Drawing and Guessing, Jigsaw; hidden-information games (Werewolf) need server-side state
- Gallery page with upload, reactions and comments; activity feed
- AI: trivia generator, hints, AI opponents, per-game personas
- Deployment: cloud Supabase, Cloudflare Pages, real Turnstile keys, restrict CORS, keepalive workflow (disabled until then)
- Optional: account upgrade with synced preferences, cross-room friends and DMs, message pruning

## 5b. Decision: games have their own page

Games open at `/room/:code/games/:gameId`, separate from the hangout (no scene above the board). One `RoomLayout` keeps the realtime channel, presence and music alive across both pages. Planned extension points for bigger games (card games, AI facilitator):
- `GameModule.View` owns the main column, so a card game can render hands, piles and animations freely.
- `GameModule.aiPersona` names a server-side persona; a facilitator panel can sit in the game page's aside (rules, hints, announcements) and reuse the Butler's function and quota.
- Hidden-information games (hands that others must not see) need server-side state; `GamePage` will then read per-player state from an Edge Function instead of `useGame`.

## 5c. Draw & Guess notes

- Strokes go over the room channel in batches of normalized points every ~80 ms (`draw:seg`), never through game state. The drawer keeps the stroke list and answers `draw:sync` for late joiners and reconnects.
- The secret word is part of the shared game state, so a determined friend could read it with dev tools. Fine for friends; a fair version needs server-side state.
- Words come from `games.draw.words` in each locale file, in the drawer's UI language. Guesses ignore case and accents.
- Scoring: guesser 10 to 100 points (faster is more), drawer 15 per correct guess. Each player draws twice (`ROUNDS` in `logic.ts`).
- Ideas later: AI-suggested words per topic, an AI judge for near-miss guesses, undo, a saved gallery of finished drawings.

## 5d. Jigsaw notes

- Cooperative, 12 / 24 / 40 pieces. Positions are fractions of the board, so it scales to any screen. Rectangular pieces for now (no tabs).
- A drop goes through game state (snaps when close, then locks). Live dragging is shown to others with small `jig:drag` messages every ~70 ms.
- The picture is a generated placeholder (`art.ts`). Next idea: use a photo from the gallery, or an AI-generated picture, as the puzzle image.
- Anyone can move any piece; two people grabbing the same piece at once is handled by a short "someone is holding it" check on each screen.

## 5e. Gallery notes

- Page `/room/:code/gallery`. Photos are shrunk in the browser (full 1600 px, thumbnail 480 px, JPEG), which also removes camera metadata such as GPS. Animated GIFs become still images.
- Stored in the private `room-images` bucket as `<room>/<user>/<id>.jpg` and `<id>_t.jpg`; viewed through signed links. At most 300 photos per room (database rule), 15 MB per original, 10 files per upload.
- The uploader and the room owner can delete a photo; deleting a room also removes its files.
- Reactions: ❤️ 😂 🔥 👍 😮, one of each per person. Comments up to 300 characters. Activity feed = recent photos and comments.
- Not stored: who reacted when (reactions have no timestamp), so reactions are not in the feed.
- Ideas later: use a gallery photo as the Jigsaw picture, AI captions, download all.

## 6. Open risks and notes

- Gemini free-tier numbers are unverified and change often.
- Seats are now fixed at game start (fixed). A seated player who never returns blocks the game until the host goes back to the room.
- Host-authoritative games can be cheated by the host. Fine for friends, not for competitive play.
- Free Supabase projects pause after about a week of inactivity. Keepalive workflow is for the cloud project only.
- Nothing is deleted automatically; photos are the main storage risk on the free tier (about 1 GB).

## Gallery extras (done)
Photo of the day (most reacted photo), albums, tag friends, multi-select / download-all (zip in the browser, parts of 100).
Next: backend verification with docs/TEST_CHECKLIST.md, then AI features, then deployment.

## Game rules pop-ups (done)
"How to play" button on every game card, game page and demo page.

## Undercover + speech to text (done)
Undercover game (hints by speech, vote, Mr. White), 🎤 in chat. Next: backend verification, AI word pairs, AI features, deployment.

## Card games (done)
Tiến lên + Sâm lốc on a shared card engine, hints, settings, separate Card games button. Next: 3 lá, Phỏm, Mậu binh, AI referee (illegal-move judging), AI hints with Gemini.

## Cung điện Thiên cơ (fortune zone)
- Phase 1 (done, needs `npm run check` + checklist item 21): Vòng Quay Ai Bao, Rút Tăm Chịu Trận, Quả Cầu Biết Tuốt, Thần Tài Gõ Cửa, Thầy Bói Xem Hôm Nay, Sao Nào Là Sao Của Tui?, Tuổi Gì Mà Ngầu Vậy?, Duyên Hay Nợ?
- Phase 2: Bấm Độn Thần Tốc (numerology), Bà Ba Trải Bài (tarot), Bầu Cua Tôm Cá (virtual chips), Xin Xăm Không Cần Đi Chùa, Bánh Quy Phán Bậy.
- Phase 3: Tung Xu Hỏi Trời (I Ching), Hôm Nay Trăng Tròn Hay Méo (moon phase), Hôm Nay Ai Hên Nhất (daily luck ranking).
- Rules: real facts vs "Theo truyền thống" vs "Vui Vẻ" labelled; no health/money/death predictions; virtual chips only; birth dates stay on the device.

## Gallery camera (done, needs checklist item 22)
Live camera with colour filters (pure JS colour matrices, work on every browser), MediaPipe face filters (lazy-loaded, ~4 MB served from our own site with long cache headers), stickers and frames, all drawn in the browser. Ideas later: short video, GIF boomerang, more face filters (cat, bunny, mustache), group photo timer.

## Before sharing the site link widely
- [ ] Turnstile (real bot check): `docs/DEPLOY.md` section 3. Until then the test key accepts every visitor, so keep the link among friends.
- [ ] Add AI keys (Gemini/Groq) so the Butler and game AI work online.
- [ ] Skip builds for non-site changes: Cloudflare → Settings → Build → Build watch paths → Exclude `docs/*`, `supabase/*`, `.github/*`, `*.md`.
- [ ] Workflow: edit on `dev`; merge into `feature/hangout-i18n` to publish (that branch is the live site).

## Where we stopped (2026-12-08)
Live: https://playtanchanmay.dwd-area.workers.dev (Cloudflare Workers static site from `feature/hangout-i18n`; Supabase cloud project; test Turnstile key). Edit on `dev`, see `docs/WORKFLOW.md`.

Built: rooms (invite links, custom keys, settings, delayed delete), chat, gallery (+ camera with filters), games (board, drawing, jigsaw, undercover), card games (Tiến lên, Sâm lốc, bài cào, poker), fortune zone Phase 1 (8 tools), AI provider adapter, deploy pipeline.

Parked ideas, none started:
- Location per user (typed city or opt-in rounded browser location; list with local time/weather or a map). Decide scope first.
- Fortune zone Phase 2 and 3 (see above); more card games (Phỏm, Mậu binh, Xì dách); Tiến lên penalties (thối, cóng).
- Camera extras: short video, more face filters, group-photo timer.
- Sounds and small animations; final mobile layout pass; accessibility check.

Still to do before wide sharing: real Turnstile, AI keys (checklist above). Testing: `docs/TEST_CHECKLIST.md` rounds 2 and later are not fully done.
