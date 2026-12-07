# Manual test checklist (two browser windows)

Setup: `git pull`, `npm install`, Docker Desktop running, `npx supabase start`, `npx supabase db reset`
(the schema changed, so reset is required), copy keys into `.env.local`, `npm run dev`.
Use window A normal and window B incognito (separate anonymous users).

1. **Rooms**: A creates a room with a key; B joins by key; wrong key x9 is rate-limited; invite link `/join/CODE` works.
2. **Presence & scene**: both avatars show, move, change avatar/colour; host badge moves when the host leaves.
3. **Chat**: room message appears in both; DM tab + unread dot; Butler ask replies (needs Gemini key).
4. **Games**: Tic-Tac-Toe, Connect Four, Draw & Guess, Jigsaw from the pop-up picker; seats stay stable; leave/rejoin.
5. **Room settings**: rename, change key, kick B (B is sent out), close room (everyone is sent out).
6. **Gallery upload**: A uploads 3 photos (one >15 MB is refused); B sees them live.
7. **Reactions/comments**: B reacts and comments; A sees feed update.
8. **Photo of the day**: auto pick shows; A opens a photo and sets it; B sees the change.
9. **Albums**: create "Trip", add photos from the viewer, filter by album, delete album (photos stay).
10. **Tags**: A tags B; B sees 🏷 and "Tagged me" filter; B can untag self.
11. **Download**: select 2 photos -> zip; one photo -> plain .jpg; "Download all"; names like `001-Sunset.jpg`.
12. **Delete**: delete own photo; owner deletes anyone's. Room deletion is scheduled for 7 days later: every member sees a banner, the owner can cancel in Settings. To test the purge, run in SQL `update rooms set delete_after = now() - interval '1 minute'` then `curl -X POST http://127.0.0.1:54321/functions/v1/purge-rooms -H "x-purge-secret: <PURGE_SECRET>"` (serve with `npx supabase functions serve --env-file`, with PURGE_SECRET in the env file); the room and its photos disappear.
13. **Language/theme**: switch EN/VI everywhere above.

14. **Speech to text** (Chrome/Edge, mic allowed): 🎤 in room chat fills the input in Vietnamese; VI/EN switch works; text editable before Send; hidden in Firefox.
15. **Undercover** (4+ windows or 3 incognito + 1): settings pop-up, deal, each sees only their own word, ready, hint turns with timer (speech fills the draft, others see it live, Done and time-up both advance), discussion, vote, tie re-vote, elimination, Mr. White guess, win screen, play again keeps scores; close one window mid-game: that player is dropped after ~5 s.
16. **Game lobby** (every game): A opens a lobby (auto-joined); B sees 'waiting for players' on the room page, opens the game, taps Join; Start is disabled until the minimum is met; after Start both are seated; a third window cannot join mid-game; closing B's window in the lobby removes B after ~5 s.
17. **Card games** (Card games button): open Tiến lên lobby with 2-4 windows, start, 3♠ holder leads and must include it; plays follow the rules (single beats only same suit, 2 beats anything, chops); pass/trick flow; hint button; timer (if on); finishing order scores; match ends after the chosen games. Sâm lốc: declare round (Báo Sâm / No call), failed call and chopped 2 end the game with ±10.
18. **Bài cào** (Card games, 2+ windows): lobby, Start; everyone sets a bet (slider, Min/Max), cards are dealt only after all bets are in; each sees only their own cards until they tap Show my cards; best hand takes every other bet (ba tây = 3x); chips update; a player at 0 chips becomes 'Out'; leaving a window idle: bets default to the minimum at 30 s and cards flip at 20 s; match ends after the chosen rounds, ranking by chips, New match resets.
19. **Poker** (Card games, 2-4 windows): lobby/Start; blinds posted, button moves each hand; own cards only visible; fold/check/call/raise (slider, Min/½/Pot), all-in, side pots when stacks differ; flop/turn/river appear; showdown shows only players still in (folded cards stay hidden) with hand names; split pots; 0-chip players are out; timer folds/checks; hint shows win % and a suggestion; match end ranking and New match.
20. **AI providers** (after you have keys): put keys in `supabase/functions/.env` (see `.env.example`), run `npx supabase functions serve --env-file supabase/functions/.env`; Butler ask answers via Gemini; set `GEMINI_API_KEY` to a wrong value with a valid `GROQ_*` pair and `AI_PROVIDERS=gemini,groq`: the answer now comes from Groq (function log shows 'llm provider failed: gemini'); with no keys the ask shows the 'butler is resting' error.
21. **Cung điện Thiên cơ** (🔮 button; also works without backend at `/demo/games/<id>`: wheel, straw, ball, lixi, daily, zodiac, chinese, duyen; use the player switcher): every page shows the "Vui Vẻ" banner; no lobby, anyone can act. Wheel: presets/names/own options, spin animates and all windows show the same winner. Straw: one draw per person, short straw revealed at the end with a forfeit. Ball: question gets one of 20 answers, same for all. Lì xì: total/count, one envelope each, amounts add up, luckiest/smallest shown. Thầy bói: same reading after refresh, lunar date/day Can Chi/hours look right, Share adds you to the ranking. Zodiac/Chinese: birth date is remembered on this device only; Share shows only the sign/animal to the room. Check Tết edges (e.g. 20/1/2026 is still Ất Tỵ, 17/2/2026 is Bính Ngọ). Duyên: join, pick two, % and relations show; leave removes you.
