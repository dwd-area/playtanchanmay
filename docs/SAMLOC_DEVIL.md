# Sâm lốc: the secret devil ("little you") and the butler

Secret by design: the in-app rules text does not mention it. Code: `src/games/cards/devil.ts` (logic), `shed.ts` (`devilStep`, the `devil` action), `src/games/cards/devil/` (art and screens). Tests: `devil.test.ts`.

**How a game goes**
1. At the deal the game decides who gets offers: each player gets 0, 1, 2 or 3 offers (25/35/25/15 %), but at least two players always get one. An offer appears on its player's own turn after a set number of plays.
2. There are two kinds of offer (70 % swap, 30 % peek).
   - **Swap:** the offer shows the card the devil would take. The card you would get stays hidden ("lucky card?").
   - **Peek:** the devil shows you 1 or 2 random cards from another player's hand. They stay on your screen until those cards are played. Peeking is cheating too: it counts for the butler's trial and the fine.
   - Honest swaps (75 %) improve the hand a little. Traps (25 %) make it a little worse.
   - The devil never hands out a 2 or a four of a kind. Cards come from the undealt or already played pile.
   - Max 2 accepted swaps per player per game. No offers to someone who called Sâm.
3. Accept = the hand changes in secret. Decline, or just play, = no swap. Only the target ever sees the offer.
4. When the game ends the butler holds a trial. Each cheater is caught with 50 % (+15 % per extra swap, max 90 %). A caught cheater pays 5 points (the fine is in the result and the scores). Uncaught cheaters see a private wink. Players who were tempted and refused all offers get a 👼 halo (counted over the match).

**The devil's lines.** Each offer starts with a scripted line. At the same time the player's own screen asks the AI (`ai-generate`, kind `devil`) for a fresher, more convincing one and swaps it in if it arrives within 7 seconds. If the AI is resting, the scripted line stays. It costs one AI request per offer, from the shared free quota. Only flavour text comes from the AI; which card, who and when are always scripted.

**Tune it**: constants at the top of `devil.ts` (`FINE`, `TRAP_CHANCE`, `MAX_TAKEN`, offer odds, catch odds). Lines the devil and butler say: `games.cards.devil.*` in `en.json` and `vi.json`. Art is SVG in `devil/Art.tsx`.

**Known limit**: like every hidden thing in this app, offers live in the shared game state, so someone with browser dev tools could peek. Accepted for a friends-only site.

## Keep it a secret
Players must not know "little you" exists until the first offer pops up. So: the in-app rules never mention him, the butler's deal-time lines are neutral (no hints about cheaters or watching), and the `/demo/devil` page has no link from the public demo page (the URL still works if you type it, so do not share it with the players).
