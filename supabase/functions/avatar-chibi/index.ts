import { createClient } from 'jsr:@supabase/supabase-js@2';

import { cors } from '../_shared/cors.ts';
import { CHIBI_MODEL, CHIBI_PROMPT } from '../_shared/chibi.ts';
import { GLOBAL_PER_DAY } from '../_shared/personas.ts';

const PER_USER_PER_DAY = 5;
const MAX_BYTES = 300_000;

const b64ToBytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const bytesToB64 = (u: Uint8Array) => {
  let out = '';
  for (let i = 0; i < u.length; i += 0x8000) out += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(out);
};

/** Turns a square photo (base64, under 512 px) into a chibi picture. Returns { image: <base64 png/jpeg> }. */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  try {
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: 'unauthorized' }, 401);

    const account = Deno.env.get('CLOUDFLARE_ACCOUNT_ID');
    const token = Deno.env.get('CLOUDFLARE_API_TOKEN');
    if (!account || !token) return json({ error: 'chibi is not set up' }, 503);

    const { image } = await req.json();
    if (typeof image !== 'string' || image.length > MAX_BYTES * 1.4) return json({ error: 'bad image' }, 400);
    let bytes: Uint8Array;
    try {
      bytes = b64ToBytes(image);
    } catch {
      return json({ error: 'bad image' }, 400);
    }
    if (bytes.length > MAX_BYTES) return json({ error: 'bad image' }, 400);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: quota } = await admin.rpc('consume_ai_quota', {
      p_user: user.id,
      p_persona: 'chibi',
      per_user_max: PER_USER_PER_DAY,
      global_max: GLOBAL_PER_DAY,
    });
    if (quota === 'user') return json({ error: 'daily chibi limit reached' }, 429);
    if (quota === 'global') return json({ error: 'AI is resting for today' }, 429);
    if (quota !== 'ok') return json({ error: 'forbidden' }, 403);

    const form = new FormData();
    form.append('prompt', CHIBI_PROMPT);
    form.append('input_image_0', new Blob([bytes], { type: 'image/jpeg' }), 'photo.jpg');
    form.append('width', '512');
    form.append('height', '512');

    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${CHIBI_MODEL}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (!res.ok) return json({ error: res.status === 429 ? 'AI is resting for today' : 'ai upstream error' }, res.status === 429 ? 429 : 502);

    // The REST API answers { result: { image: <base64> } }; a raw image body is handled too.
    const type = res.headers.get('content-type') ?? '';
    if (type.startsWith('image/')) return json({ image: bytesToB64(new Uint8Array(await res.arrayBuffer())) });
    const body = await res.json();
    const out = body?.result?.image ?? body?.image;
    if (typeof out !== 'string') return json({ error: 'ai upstream error' }, 502);
    return json({ image: out });
  } catch {
    return json({ error: 'server error' }, 500);
  }
});
