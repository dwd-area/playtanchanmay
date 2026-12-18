# Sâm lốc: the secret devil ("little you") and the butler

Secret by design: the in-app rules text does not mention it. Code: `src/games/cards/devil.ts` (logic), `shed.ts` (`devilStep`, the `devil` action), `src/games/cards/devil/` (art and screens). Tests: `devil.test.ts`.

**How a game goes**
1. At the deal the game decides who gets offers: each player gets 0, 1, 2 or 3 offers (25/35/25/15 %), but at least two players always get one. An offer appears on its player's own turn after a set number of plays.
2. The offer shows the card the devil would take. The card you would get stays hidden ("lucky card?").
   - Honest offers (75 %) improve the hand a little. Traps (25 %) make it a little worse.
   - The devil never hands out a 2 or a four of a kind. Cards come from the undealt or already played pile.
   - Max 2 accepted swaps per player per game. No offers to someone who called Sâm.
3. Accept = the hand changes in secret. Decline, or just play, = no swap. Only the target ever sees the offer.
4. When the game ends the butler holds a trial. Each cheater is caught with 50 % (+15 % per extra swap, max 90 %). A caught cheater pays 5 points (the fine is in the result and the scores). Uncaught cheaters see a private wink. Players who were tempted and refused all offers get a 👼 halo (counted over the match).

**Tune it**: constants at the top of `devil.ts` (`FINE`, `TRAP_CHANCE`, `MAX_TAKEN`, offer odds, catch odds). Lines the devil and butler say: `games.cards.devil.*` in `en.json` and `vi.json`. Art is SVG in `devil/Art.tsx`.

**Known limit**: like every hidden thing in this app, offers live in the shared game state, so someone with browser dev tools could peek. Accepted for a friends-only site.
