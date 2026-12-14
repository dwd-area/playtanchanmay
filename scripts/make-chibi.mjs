// Makes the chibi version of each friend's picture with Cloudflare Workers AI (free tier).
//
//   $env:CLOUDFLARE_ACCOUNT_ID="..."; $env:CLOUDFLARE_API_TOKEN="..."
//   node scripts/make-chibi.mjs            # every friend that has no chibi yet
//   node scripts/make-chibi.mjs manh huy   # only these keys
//   node scripts/make-chibi.mjs --force    # redo existing ones
//
// Reads public/assets/avatars/<key>.png (square, under 512 px) and writes <key>-chibi.png next to it.
// Look at the results and run again for a friend whose picture came out badly: every run gives a different drawing.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
const PROMPT =
  'Redraw the person in the reference image as a cute chibi anime character: oversized head, tiny body, big glossy eyes, ' +
  'soft pastel colours, clean outlines, gentle shading. Keep the same hairstyle, hair colour, glasses, clothes and expression. ' +
  'Head and shoulders centred, plain soft pastel background, no text.';

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!account || !token) {
  console.error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN first.');
  process.exit(1);
}

const dir = join(process.cwd(), 'public', 'assets', 'avatars');
const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));
const keys = (await readdir(dir))
  .filter((f) => f.endsWith('.png') && !f.endsWith('-chibi.png'))
  .map((f) => f.slice(0, -4))
  .filter((k) => !only.length || only.includes(k));

for (const key of keys) {
  const out = join(dir, `${key}-chibi.png`);
  if (existsSync(out) && !force) {
    console.log(`${key}: already has a chibi (use --force to redo)`);
    continue;
  }
  const form = new FormData();
  form.append('prompt', PROMPT);
  form.append('input_image_0', new Blob([await readFile(join(dir, `${key}.png`))], { type: 'image/png' }), `${key}.png`);
  form.append('width', '512');
  form.append('height', '512');
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    console.error(`${key}: failed (${res.status}) ${(await res.text()).slice(0, 200)}`);
    continue;
  }
  const type = res.headers.get('content-type') ?? '';
  const buf = type.startsWith('image/')
    ? Buffer.from(await res.arrayBuffer())
    : Buffer.from(((await res.json())?.result?.image ?? ''), 'base64');
  if (!buf.length) {
    console.error(`${key}: the answer had no image`);
    continue;
  }
  await writeFile(out, buf);
  console.log(`${key}: saved ${key}-chibi.png`);
}
