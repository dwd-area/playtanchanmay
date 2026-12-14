# Game rules

Rule text players see under **How to play**. The source is `games.<id>.rules` in `src/i18n/locales/en.json` and `vi.json`: edit it there, this file is a readable copy (made on 2026-12-07). The rules as code are in `src/games/<id>/logic.ts` (card games Tiến lên and Sâm lốc: `src/games/cards/rules.ts`). Fortune texts (readings, traits, forfeits) are in `src/games/fortune/content.ts`.

# English

## Games

### Connect Four

_Drop discs, line up four._

Code: `src/games/connect4/`

1. Two players take turns dropping a disc into one of the 7 columns.
2. The disc falls to the lowest free spot in that column.
3. Be the first to line up four of your discs: across, down or diagonal.
4. If the board fills with no line of four, it's a draw.

### Draw & Guess

_One draws, the others guess the word._

Code: `src/games/draw/`

1. Players take turns drawing. The drawer picks (or is given) a secret word, depending on the room's setting.
2. Everyone else types guesses before the time runs out. Capitals and accents don't matter.
3. A faster correct guess earns more points (up to 100). The drawer earns 15 for each player who guesses right.
4. The turn ends when everyone has guessed or time is up. Each player draws once per round.
5. The player with the most points after the last round wins.

### Jigsaw

_Build the picture together._

Code: `src/games/jigsaw/`

1. Everyone builds the same picture together on a shared board.
2. Pick a difficulty (more pieces = harder) and press Start.
3. Drag pieces onto the dashed frame. A piece snaps into place when it's close to the right spot.
4. Anyone can move any piece. Anyone can move any piece, but a piece someone else is holding is locked (shown with their name) until they let go. The timer stops when the picture is complete.

### Tic-Tac-Toe

_The classic 3×3 duel._

Code: `src/games/tictactoe/`

1. Two players take turns placing X or O on a 3×3 grid.
2. Get three of your marks in a row (across, down or diagonal) to win.
3. If the grid fills up with no line, it's a draw.
4. Tap an empty square on your turn.

### Undercover

_Everyone has a word, one is slightly different. Talk and find the undercover._

Code: `src/games/undercover/`

1. Everyone gets a secret word. Most players share the same word (civilians), but one has a similar word (the undercover). Optionally, Mr. White gets no word at all.
2. Players join the game from its lobby; it starts once at least 4 have joined. Nobody knows their own role. Look at your word, then tap "I've seen it".
3. Hints: in turn, each player has a few seconds to say a hint about their word without saying the word itself. Use the 🎤 or type, and tap Done when finished. Everyone sees the text.
4. Discussion: talk it over and decide who sounds off. Then everyone votes secretly. The player with the most votes is out and their role is revealed. A tie means a re-vote between the tied players.
5. Civilians win by voting out every undercover (and Mr. White). The undercover wins if only two players are left. Voted-out Mr. White gets one guess at the civilians' word: a correct guess wins.
6. Points: civilians 2 each, undercover and Mr. White 4 for a win. Scores add up over games.

### Me, You and Strangers

_6 or 7 players, hidden identities and double agents. Find everyone who shares your identity._

Code: `src/games/identity/`

1. 6 or 7 players. Everyone secretly gets an identity (A, B or C). Your goal is to find the other players who share your identity.
2. Some players are double agents with two identities. They only win with the other double agents.
3. Each round: everyone answers a secret question, the answers are shown with names (without the questions), then you debate. Lying is allowed.
4. Then everyone locks a secret prediction: the exact list of players you think share your identity. One missing or extra name is wrong.
5. A team wins when every normal player on it names exactly the other holders of its identity (double agents on the team included). Double agents win when each of them names exactly the other double agents.
6. A team with 2 or more normal players can win from round 1, a team with 1 from round 2. 3 double agents can win from round 2, 2 double agents from round 3.
7. The game lasts at most 5 rounds. If nobody has won by then, it is a draw.

## Card games

### Bài cào

_Three cards each, closest to 9 wins. Bet chips against everyone._

Code: `src/games/baicao/`

1. 2–8 players, 52 cards. Everyone starts with the same number of chips. There is no dealer.
2. Each round, everyone secretly bets between the minimum and the maximum (never more than their chips). The cards are dealt after all bets are in.
3. Everyone gets 3 cards. Points: A = 1, 2–9 = face value, 10 J Q K = 0. Add the three cards and keep the last digit: that is your nút. 9 is the best, 0 is bù.
4. Three face cards (J, Q, K) are ba tây and beat every nút.
5. Same nút: the hand with the highest card wins (K, Q, J, 10 … 2, A lowest). Same highest card: suit decides, ♥ > ♦ > ♣ > ♠.
6. Look at your cards, then show them. When everybody has shown (or time is up), the best hand wins the bet of every other player.
7. If the winner has ba tây, each other player pays 3× their bet. Nobody pays more chips than they have.
8. A player with no chips left is out and watches. The match ends after the chosen number of rounds or when one player is left; the most chips wins.

### Poker

_Texas Hold'em: best five-card hand wins the pot. Bluff, bet, fold._

Code: `src/games/poker/`

1. 2–8 players, 52 cards, everyone starts with the same chips. Each hand the dealer button moves one seat. The next two players post the small and big blind (heads-up: the button is the small blind).
2. Everyone gets 2 private cards. Betting rounds follow: pre-flop, flop (3 shared cards), turn (1 more) and river (1 more).
3. On your turn: fold (give up the hand), check (bet nothing, only if nobody has bet), call (match the bet), raise (bet more; at least the size of the last raise) or go all-in.
4. No limit: a raise can be any amount up to all your chips. If you can't cover a bet you may still go all-in; you then compete only for the part of the pot you covered (side pots).
5. If everybody else folds, the last player wins the pot without showing cards.
6. At the showdown, players still in make the best five-card hand from their 2 cards and the 5 shared cards. Order, high to low: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card. An ace counts high or low (A-2-3-4-5). Suits never break ties; tied players split the pot.
7. A player with no chips left is out and watches. The match ends after the chosen number of hands or when one player is left; the most chips wins.
8. With a turn timer, a player who runs out of time checks if it is free, otherwise folds. The 💡 hint shows your chance to win (a simulation, no AI) and a suggested move.

### Sâm lốc

_Shed all 10 cards first, or call Sâm to win every trick._

Code: `src/games/samloc/`

1. 2–5 players get 10 cards each. Be the first to play all your cards.
2. Card order, low to high: 3 4 5 6 7 8 9 10 J Q K A 2. Suits never matter.
3. Plays: a single, a pair, a triple, four of a kind, a run of 3+ consecutive cards (no 2s), or a double run of 3+ consecutive pairs.
4. To beat the table, play the same type and number of cards with a higher rank. Chopping: three or more consecutive pairs, or four of a kind, beat a single 2; four consecutive pairs beat a pair of 2s; four of a kind beats three consecutive pairs.
5. The first game starts with a random player, later games with the previous winner. Pass if you can't or don't want to play; you stay out until the trick is won.
6. Báo Sâm: before the first play, you may call Sâm, promising to win every trick. If you play all 10 cards without anyone beating you, each other player pays you 10. If anyone beats any of your plays, you lose 10, that player gains 10, and the game ends.
7. Chopping a 2 ends the game at once: the player whose 2 was chopped loses 10 points for every player at the table (40 with 4 players) and the chopper gains the same. Nobody else scores.
8. Otherwise the game ends as soon as someone plays their last card. Every other player loses one point per card left in their hand, and the winner gains the total. Use the 💡 hint for a suggested play.

### Tiến lên

_Shed all 13 cards first. Vietnam's favourite card game (Thirteen)._

Code: `src/games/tienlen/`

1. 2–4 players get 13 cards each. Be the first to play all your cards.
2. Card order, low to high: 3 4 5 6 7 8 9 10 J Q K A 2. Suits (♠ < ♣ < ♦ < ♥) only matter between 2s.
3. The holder of the 3♠ (or the lowest card dealt) leads every game and must include it in the first play.
4. Plays: a single, a pair (both cards black or both red), a triple, four of a kind, a run of 3+ consecutive cards of one suit (no 2s), or a double run of 3+ consecutive pairs (each pair one colour).
5. To beat the cards on the table, play the same type and number of cards with a higher top card. A single must be the same suit and higher; a pair must be the same colour and higher. A 2 beats any single (2s go by suit); a pair of 2s beats any pair (red beats black).
6. Chopping: three or more consecutive pairs, or four of a kind, beat a single 2. Four consecutive pairs beat a pair of 2s. Four of a kind beats three consecutive pairs. A higher four of a kind beats a lower one.
7. If you can't or don't want to play, pass. You stay out until someone wins the trick, then the winner leads again.
8. Instant win (if on): four 2s, a 3-to-A run, or six pairs in your starting hand wins on the spot.
9. Points per game by finishing place: with 4 players +3, +1, −1, −3 (3 players +2, 0, −2; 2 players +1, −1). The match is a set number of games.
10. The 💡 hint button suggests a legal play. You get a limited number per game.

## Palace of Heavenly Secrets (fortune, just for fun)

### Know-it-all ball

_Ask a yes/no question; the ball answers with a classic reply._

Code: `src/games/ball/`

1. Type a yes/no question and press Ask.
2. The ball picks one of 20 answers (10 yes-ish, 5 maybe, 5 no-ish), the same for everyone in the room.
3. Just for fun: do not decide anything important with it.

### Zodiac animal

_Your Chinese/Vietnamese zodiac animal, Can Chi year and mệnh._

Code: `src/games/chinese/`

1. Enter your birth date (solar). It stays on your device.
2. The date is converted to the lunar calendar (UTC+7), so January and February births may belong to the previous year.
3. You get your Can Chi year, animal and nạp âm mệnh, all shown as tradition. Press Share to show only the result.

### Fortune teller of the day

_A funny daily reading, plus the real lunar date, day name and auspicious hours._

Code: `src/games/daily/`

1. Your reading is generated from your account and today's date: it is the same all day, refreshing does not change it.
2. The reading is just for fun. The lunar date, day Can Chi and auspicious hours are real calendar facts, shown as tradition.
3. Press Share to join today's luck ranking. Only the star total is shared.

### Fate or debt?

_Compare two friends: signs, animals and elements, plus a playful match score._

Code: `src/games/duyen/`

1. Everyone joins with their own birth date; only the derived sign, animal and nạp âm are shared.
2. Pick two people to compare. The relations (tam hợp, lục hợp, xung, sinh, khắc) come from tradition.
3. The percentage is a game and never goes below 15%.

### Lucky money

_Split a pot of virtual xu into red envelopes and open one each._

Code: `src/games/lixi/`

1. Set the total (virtual xu, not real money) and the number of envelopes.
2. The total is split randomly like red-packet apps: every envelope has at least 1 and they add up to the total.
3. Everyone opens one envelope. At the end the luckiest and smallest are shown, all in good fun.

### Short straw

_One straw is short. Whoever draws it takes a silly forfeit._

Code: `src/games/straw/`

1. Pick how many straws (2–12). One is secretly short.
2. Each person draws one straw. When all are drawn, the short one is revealed.
3. The loser gets a mild forfeit. Nothing embarrassing is required: skip it if you like.

### Who-Pays Wheel

_Who pays? Who goes first? Spin the wheel and let fate (and a bit of fun) decide._

Code: `src/games/wheel/`

1. Add your options (one per line, up to 16) or use a preset or everyone in the room.
2. Anyone can press Spin; the whole room sees the same result.
3. Just for fun: the result decides nothing real, and everyone can spin again.

### Western zodiac

_Find your Western sign, its element, modality and ruling planet._

Code: `src/games/zodiac/`

1. Enter your birth date. It stays on your device.
2. Your sign comes from the standard date table. The element, modality and ruler are traditional astrology, not science.
3. Press Share to show only your sign to the room.


# Tiếng Việt

## Trò chơi

### Bốn quân thẳng hàng

_Thả quân, xếp thẳng bốn quân._

Code: `src/games/connect4/`

1. Hai người chơi lần lượt thả một đĩa vào một trong 7 cột.
2. Đĩa rơi xuống ô trống thấp nhất của cột đó.
3. Ai xếp được bốn đĩa liên tiếp trước (ngang, dọc hoặc chéo) sẽ thắng.
4. Nếu bảng đầy mà không có hàng bốn nào thì hòa.

### Vẽ và đoán

_Một người vẽ, những người khác đoán từ._

Code: `src/games/draw/`

1. Mọi người lần lượt vẽ. Người vẽ tự chọn từ hoặc được cho từ bí mật, tùy cài đặt của phòng.
2. Những người còn lại gõ đáp án trước khi hết giờ. Không phân biệt hoa thường và dấu.
3. Đoán đúng càng nhanh càng nhiều điểm (tối đa 100). Người vẽ được 15 điểm cho mỗi người đoán đúng.
4. Lượt kết thúc khi mọi người đã đoán hoặc hết giờ. Mỗi vòng mỗi người vẽ một lần.
5. Ai nhiều điểm nhất sau vòng cuối sẽ thắng.

### Xếp hình

_Cùng nhau ghép bức tranh._

Code: `src/games/jigsaw/`

1. Mọi người cùng ghép chung một bức tranh trên bảng chung.
2. Chọn độ khó (càng nhiều mảnh càng khó) rồi bấm Bắt đầu.
3. Kéo các mảnh vào khung nét đứt. Mảnh sẽ tự khớp khi đến gần đúng vị trí.
4. Ai cũng có thể di chuyển mọi mảnh. Ai cũng có thể di chuyển mảnh, nhưng mảnh đang được người khác giữ sẽ bị khóa (hiện tên họ) cho đến khi họ thả ra. Đồng hồ dừng khi bức tranh hoàn thành.

### Cờ ca-rô 3×3

_Màn đối đầu kinh điển trên bàn 3×3._

Code: `src/games/tictactoe/`

1. Hai người chơi lần lượt đặt X hoặc O lên bảng 3×3.
2. Ai xếp được ba ký hiệu liên tiếp (ngang, dọc hoặc chéo) trước sẽ thắng.
3. Nếu bảng đầy mà không có hàng nào thì hòa.
4. Đến lượt mình, bấm vào một ô trống.

### Điệp viên

_Mọi người có một từ, một người có từ hơi khác. Trò chuyện và tìm ra điệp viên._

Code: `src/games/undercover/`

1. Mỗi người nhận một từ bí mật. Đa số có cùng một từ (dân thường), nhưng có một người có từ gần giống (điệp viên). Có thể thêm Mr. White không nhận từ nào.
2. Người chơi tham gia ở sảnh chờ của game; game bắt đầu khi có ít nhất 4 người. Không ai biết vai của mình. Xem từ của bạn rồi bấm "Tôi đã xem".
3. Gợi ý: lần lượt từng người có vài giây để nói một gợi ý về từ của mình mà không nói chính từ đó. Dùng 🎤 hoặc gõ, xong bấm Xong. Mọi người đều thấy chữ.
4. Thảo luận: cùng bàn xem ai nghe có vẻ lạ. Sau đó mọi người bỏ phiếu kín. Người nhiều phiếu nhất bị loại và vai được lộ ra. Hòa phiếu thì bỏ phiếu lại giữa những người bằng phiếu.
5. Dân thường thắng khi loại hết điệp viên (và Mr. White). Điệp viên thắng khi chỉ còn hai người. Mr. White bị loại được đoán một lần từ của dân thường: đoán đúng là thắng.
6. Điểm: dân thường mỗi người 2, điệp viên và Mr. White thắng được 4. Điểm cộng dồn qua các ván.

### Tôi, Bạn và Người Lạ Ơi

_6 hoặc 7 người chơi, danh tính ẩn và Kẻ Hai Mặt. Tìm ra những người cùng danh tính với bạn._

Code: `src/games/identity/`

1. 6 hoặc 7 người chơi. Mỗi người bí mật nhận một danh tính (A, B hoặc C). Mục tiêu của bạn là tìm ra những người khác cùng danh tính với mình.
2. Một số người là Kẻ Hai Mặt, mang hai danh tính. Họ chỉ thắng cùng các Kẻ Hai Mặt khác.
3. Mỗi vòng: mọi người trả lời một câu hỏi bí mật, các câu trả lời được hiện kèm tên (không hiện câu hỏi), rồi cả nhóm tranh luận. Được phép nói dối.
4. Sau đó mọi người khóa một dự đoán bí mật: danh sách chính xác những người bạn nghĩ cùng danh tính với mình. Thiếu hoặc thừa một người là sai.
5. Một đội thắng khi mọi người thường của đội chọn đúng chính xác những người còn lại mang danh tính của đội (kể cả Kẻ Hai Mặt có danh tính đó). Kẻ Hai Mặt thắng khi từng người chọn đúng chính xác các Kẻ Hai Mặt còn lại.
6. Đội có từ 2 người thường được xét thắng từ vòng 1, đội chỉ có 1 người thường từ vòng 2. Phe 3 Kẻ Hai Mặt được xét từ vòng 2, phe 2 Kẻ Hai Mặt từ vòng 3.
7. Ván kéo dài tối đa 5 vòng. Hết vòng 5 mà chưa ai thắng thì hòa.

## Bài

### Bài cào

_Mỗi người 3 lá, nút gần 9 nhất thắng. Cược xu với mọi người._

Code: `src/games/baicao/`

1. 2–8 người, bộ bài 52 lá. Mọi người bắt đầu với số xu như nhau. Không có nhà cái.
2. Mỗi ván, mọi người đặt cược kín trong khoảng tối thiểu – tối đa (không quá số xu đang có). Bài chỉ được chia sau khi mọi người đã cược.
3. Mỗi người nhận 3 lá. Điểm: A = 1, 2–9 theo mặt bài, 10 J Q K = 0. Cộng 3 lá và lấy chữ số hàng đơn vị: đó là nút. 9 nút cao nhất, 0 nút là bù.
4. Ba lá J, Q, K là ba tây, thắng mọi nút.
5. Cùng nút: ai có lá cao nhất thắng (K, Q, J, 10 … 2, A thấp nhất). Cùng lá cao nhất: so chất, ♥ > ♦ > ♣ > ♠.
6. Xem bài của mình rồi lật bài. Khi mọi người đã lật (hoặc hết giờ), người có bài cao nhất thắng tiền cược của tất cả người còn lại.
7. Nếu người thắng có ba tây, mỗi người còn lại trả gấp 3 lần tiền cược. Không ai phải trả quá số xu đang có.
8. Hết xu là bị loại và chỉ xem. Trận kết thúc sau số ván đã chọn hoặc khi chỉ còn 1 người; nhiều xu nhất thắng.

### Poker

_Texas Hold'em: bộ 5 lá cao nhất ăn pot. Cược, tố, bỏ bài._

Code: `src/games/poker/`

1. 2–8 người, bộ bài 52 lá, mọi người có số xu như nhau. Mỗi ván nút dealer dịch một ghế. Hai người kế tiếp đặt small blind và big blind (chỉ 2 người: người giữ nút là small blind).
2. Mỗi người nhận 2 lá riêng. Sau đó có các vòng cược: pre-flop, flop (3 lá chung), turn (thêm 1 lá) và river (thêm 1 lá).
3. Đến lượt bạn: bỏ bài (fold), xem bài (check – không cược, chỉ khi chưa ai cược), theo (call), tố thêm (raise – ít nhất bằng mức tố trước) hoặc all-in.
4. Không giới hạn: có thể tố bất kỳ số nào tới hết xu. Nếu không đủ xu để theo, bạn vẫn all-in được và chỉ tranh phần pot mình theo kịp (side pot).
5. Nếu mọi người khác bỏ bài, người cuối cùng ăn pot mà không cần lật bài.
6. Khi lật bài, người còn lại chọn bộ 5 lá tốt nhất từ 2 lá riêng và 5 lá chung. Thứ tự từ cao xuống thấp: thùng phá sảnh, tứ quý, cù lũ, thùng, sảnh, sám cô, hai đôi, một đôi, mậu thầu. Át tính cao hoặc thấp (A-2-3-4-5). Chất không phân thắng thua; hòa thì chia pot.
7. Hết xu là bị loại và chỉ xem. Trận kết thúc sau số ván đã chọn hoặc khi chỉ còn 1 người; nhiều xu nhất thắng.
8. Có đồng hồ lượt: hết giờ thì tự check nếu không phải trả thêm, ngược lại tự bỏ bài. Nút 💡 cho biết xác suất thắng (mô phỏng, không dùng AI) và gợi ý nước đi.

### Sâm lốc

_Đánh hết 10 lá trước, hoặc báo Sâm để ăn hết các vòng._

Code: `src/games/samloc/`

1. 2–5 người chơi, mỗi người 10 lá. Ai đánh hết bài đầu tiên là thắng.
2. Thứ tự bài từ nhỏ đến lớn: 3 4 5 6 7 8 9 10 J Q K A 2. Chất không bao giờ có ý nghĩa.
3. Các bộ: lẻ, đôi, sám, tứ quý, sảnh từ 3 lá liên tiếp trở lên (không có 2), hoặc đôi thông từ 3 đôi liên tiếp.
4. Muốn chặt bài trên bàn, đánh cùng loại và cùng số lá nhưng lớn hơn. Chặt: từ 3 đôi thông trở lên hoặc tứ quý chặt một lá 2; bốn đôi thông chặt đôi 2; tứ quý chặt ba đôi thông.
5. Ván đầu tiên người đánh trước được chọn ngẫu nhiên, các ván sau là người thắng ván trước. Không đánh được thì bỏ lượt, bị loại khỏi vòng cho đến khi có người thắng vòng.
6. Báo Sâm: trước lần đánh đầu tiên, bạn có thể báo Sâm, hứa ăn hết các vòng. Nếu đánh hết 10 lá mà không ai chặt được, mỗi người còn lại trả bạn 10 điểm. Nếu bất kỳ ai chặt được một lần đánh của bạn, bạn mất 10 điểm, người đó được 10 điểm và ván kết thúc.
7. Chặt một lá 2 kết thúc ván ngay: người bị chặt 2 mất 10 điểm cho mỗi người trên bàn (4 người là 40 điểm) và người chặt được cộng bấy nhiêu. Những người khác không bị tính điểm.
8. Ngoài ra, ván kết thúc ngay khi có người đánh hết bài. Mỗi người còn lại mất 1 điểm cho mỗi lá còn trên tay, người thắng được cộng tổng số điểm đó. Dùng nút 💡 để được gợi ý nước đi.

### Tiến lên

_Đánh hết 13 lá bài trước. Trò bài được yêu thích nhất ở Việt Nam._

Code: `src/games/tienlen/`

1. 2–4 người chơi, mỗi người 13 lá. Ai đánh hết bài đầu tiên là thắng.
2. Thứ tự bài từ nhỏ đến lớn: 3 4 5 6 7 8 9 10 J Q K A 2. Chất (♠ < ♣ < ♦ < ♥) chỉ có ý nghĩa khi so sánh các lá 2.
3. Người giữ 3♠ (hoặc lá nhỏ nhất được chia) đánh trước ở mọi ván và phải đánh kèm lá đó.
4. Các bộ: lẻ, đôi (hai lá cùng màu đen hoặc cùng màu đỏ), sám, tứ quý, sảnh từ 3 lá liên tiếp trở lên cùng chất (không có 2), hoặc đôi thông từ 3 đôi liên tiếp (mỗi đôi cùng màu).
5. Muốn chặt bài trên bàn, đánh cùng loại và cùng số lá nhưng lá lớn nhất cao hơn. Lẻ phải cùng chất và cao hơn; đôi phải cùng màu và cao hơn. Một lá 2 chặt mọi lá lẻ (các lá 2 so theo chất); đôi 2 chặt mọi đôi (đỏ hơn đen).
6. Chặt: từ 3 đôi thông trở lên hoặc tứ quý chặt một lá 2. Bốn đôi thông chặt đôi 2. Tứ quý chặt ba đôi thông. Tứ quý cao hơn chặt tứ quý thấp hơn.
7. Không đánh được hoặc không muốn đánh thì bỏ lượt. Bạn bị loại khỏi vòng đó cho đến khi có người thắng vòng, người thắng đánh tiếp.
8. Tới trắng (nếu bật): bài chia xong có tứ quý 2, sảnh rồng 3 đến A hoặc sáu đôi thì thắng ngay.
9. Điểm mỗi ván theo thứ hạng về đích: 4 người +3, +1, −1, −3 (3 người +2, 0, −2; 2 người +1, −1). Một trận gồm số ván đã chọn.
10. Nút 💡 gợi ý một nước đi hợp lệ. Mỗi ván có số lần giới hạn.

## Cung điện Thiên cơ (vui vẻ)

### Quả Cầu Biết Tuốt

_Hỏi một câu có/không, quả cầu trả lời đầy bí ẩn._

Code: `src/games/ball/`

1. Gõ một câu hỏi có/không rồi bấm Hỏi.
2. Quả cầu chọn một trong 20 câu trả lời, cả phòng thấy giống nhau.
3. Chỉ để Vui Vẻ: đừng quyết định chuyện quan trọng bằng nó.

### Tuổi Gì Mà Ngầu Vậy?

_Con giáp, năm Can Chi và mệnh (nạp âm) của bạn._

Code: `src/games/chinese/`

1. Nhập ngày sinh dương lịch. Ngày sinh chỉ nằm trên máy bạn.
2. Ngày được đổi sang âm lịch (múi giờ UTC+7), nên người sinh tháng 1, tháng 2 dương có thể thuộc năm trước.
3. Bạn nhận năm Can Chi, con giáp và mệnh nạp âm, nêu theo truyền thống. Bấm Khoe để chỉ chia sẻ kết quả.

### Thầy Bói Xem Hôm Nay

_Lời phán vui trong ngày, kèm ngày âm lịch, can chi và giờ hoàng đạo thật._

Code: `src/games/daily/`

1. Lời phán được tạo từ tài khoản của bạn và ngày hôm nay: cả ngày không đổi, tải lại cũng vậy.
2. Lời phán chỉ để Vui Vẻ. Ngày âm, can chi của ngày và giờ hoàng đạo là dữ kiện lịch thật, nêu theo truyền thống.
3. Bấm Khoe để vào bảng xếp hạng hên hôm nay. Chỉ chia sẻ tổng số sao.

### Duyên Hay Nợ?

_So hai người bạn: cung, con giáp, ngũ hành, kèm điểm hợp cạ cho vui._

Code: `src/games/duyen/`

1. Mỗi người tham gia bằng ngày sinh của mình; chỉ cung, con giáp và nạp âm được chia sẻ.
2. Chọn hai người để so. Các quan hệ (tam hợp, lục hợp, xung, sinh, khắc) lấy theo truyền thống.
3. Phần trăm chỉ là trò chơi (Vui Vẻ) và không bao giờ dưới 15%.

### Thần Tài Gõ Cửa

_Chia xu ảo vào các bao lì xì, mỗi người mở một bao xem hên xui._

Code: `src/games/lixi/`

1. Chọn tổng số xu ảo (không phải tiền thật) và số bao lì xì.
2. Số xu được chia ngẫu nhiên như các ứng dụng lì xì: mỗi bao ít nhất 1 và tổng bằng đúng số đã chọn.
3. Mỗi người mở một bao. Cuối cùng hiện người hên nhất và người ít nhất, chỉ để Vui Vẻ.

### Rút Tăm Chịu Trận

_Ai rút trúng cây tăm ngắn thì chịu phạt (hiền lành thôi)._

Code: `src/games/straw/`

1. Chọn số tăm (2–12). Có một cây ngắn được giấu kín.
2. Mỗi người rút một cây. Khi rút hết, cây ngắn được lật ra.
3. Người thua nhận một hình phạt nhẹ nhàng (Vui Vẻ). Không ép làm gì xấu hổ, ai muốn bỏ qua cũng được.

### Vòng Quay Ai Bao

_Ai bao, ai đi trước, ai rửa chén? Quay một vòng là xong, không ai được cãi._

Code: `src/games/wheel/`

1. Nhập các lựa chọn (mỗi dòng một cái, tối đa 16), hoặc dùng mẫu có sẵn, hoặc tên mọi người trong phòng.
2. Ai cũng bấm Quay được; cả phòng thấy cùng một kết quả.
3. Chỉ để Vui Vẻ: kết quả không quyết định gì thật, và ai cũng có thể quay lại.

### Sao Nào Là Sao Của Tui?

_Tra cung hoàng đạo của bạn: nguyên tố, tính chất và hành tinh chủ quản._

Code: `src/games/zodiac/`

1. Nhập ngày sinh. Ngày sinh chỉ nằm trên máy bạn.
2. Cung được tra theo bảng ngày chuẩn. Nguyên tố, tính chất và hành tinh chủ quản là chiêm tinh truyền thống, không phải khoa học.
3. Bấm Khoe để chỉ cho phòng thấy cung của bạn.

