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
12. **Delete**: delete own photo; owner deletes anyone's; deleting a room removes its photos.
13. **Language/theme**: switch EN/VI everywhere above.
