# Chibi setup (free), from API key to deploy

Chibi drawings use FLUX.2 klein 4B on Cloudflare Workers AI. Free plan: 10,000 neurons a day (about 300 drawings), no card. The site calls it through the `avatar-chibi` Supabase function, so the key never reaches the browser.

Use the **Workers Free** plan. On a paid Workers plan, use above the free amount is billed.

## 1. Get the Cloudflare account ID and API token
1. Sign in at https://dash.cloudflare.com (the account that hosts the site is fine).
2. **Account ID:** Workers & Pages → Overview. It is shown on the right side. Copy it.
3. **API token:** top-right profile icon → My Profile → API Tokens → Create Token. Use the **Workers AI** template (or Create Custom Token with the permission Account → Workers AI → Read). Continue → Create Token.
4. Copy the token now. Cloudflare shows it only once. Never put it in the repo, a chat or a screenshot.

## 2. Put both values into Supabase (function secrets)
Run in the repo folder (you did `supabase login` and `supabase link` during deploy; if not, see DEPLOY.md section 2):
```powershell
npx supabase secrets set CLOUDFLARE_ACCOUNT_ID=<account id> CLOUDFLARE_API_TOKEN=<token>
```

## 3. Apply the avatar database change
```powershell
npx supabase db push
```
It lists `0002_avatars.sql`: type `Y`, Enter. This creates the private `avatars` bucket for selfies.

## 4. Deploy the function
```powershell
npx supabase functions deploy avatar-chibi
```

## 5. Draw the friends' chibi pictures once (optional)
Put each friend's real photo in `public/assets/avatars/<key>.png` first (square, under 512 px). Then:
```powershell
$env:CLOUDFLARE_ACCOUNT_ID="<account id>"; $env:CLOUDFLARE_API_TOKEN="<token>"
node scripts/make-chibi.mjs
```
Look at the new `<key>-chibi.png` files. Redo one with `node scripts/make-chibi.mjs <key> --force`. Commit the PNGs you like.

## 6. Publish the site
```powershell
git checkout feature/hangout-i18n
git merge dev
git push origin feature/hangout-i18n
git checkout dev
```

## 7. Test
- In a room: Avatar → Selfie → take a photo → Chibi → Make my chibi.
- In the gallery: 🎨 Chibi maker → take or choose a photo → Make my chibi → Use → it appears as a new photo.

## Limits and problems
- 5 drawings per person per day (`PER_USER_PER_DAY` in `supabase/functions/avatar-chibi/index.ts`).
- "The chibi artist is unavailable": the secrets are missing or wrong, or the function is not deployed. Check Supabase → Edge Functions → avatar-chibi → Logs.
- "Used today's tries": the person hit the 5 a day limit. Counters reset daily.
- Change the style in `supabase/functions/_shared/chibi.ts` (and the copy inside `scripts/make-chibi.mjs`), then redeploy the function.
