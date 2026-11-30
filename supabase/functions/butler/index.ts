import { createClient } from 'jsr:@supabase/supabase-js@2';
import { cors } from '../_shared/cors.ts';
import { GLOBAL_PER_DAY, PERSONAS } from '../_shared/personas.ts';

const LANG_NAME: Record<string, string> = { en: 'English', vi: 'Vietnamese' };
const COOLDOWN_MS = 10_000;
const MAX_AGE_MS = 60_000; // an ask can only be answered shortly after it was posted

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'unauthorized' }, 401);

    const body = await req.json().catch(() => ({}));
    const askId = Number(body.askId);
    const lang = LANG_NAME[body.lang] ? String(body.lang) : 'en';
    const bilingual = body.bilingual === true;
    if (!Number.isSafeInteger(askId) || askId <= 0) return json({ error: 'bad request' }, 400);

    // The service role is used only after the caller has been identified, and every check below is explicit.
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const { data: ask } = await admin
      .from('messages')
      .select('id, room_id, user_id, kind, body, created_at')
      .eq('id', askId)
      .maybeSingle();
    if (!ask || ask.kind !== 'ask' || ask.user_id !== user.id) return json({ error: 'forbidden' }, 403);
    if (Date.now() - new Date(ask.created_at).getTime() > MAX_AGE_MS) return json({ error: 'expired' }, 410);

    const { data: member } = await admin
      .from('room_members')
      .select('user_id')
      .eq('room_id', ask.room_id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!member) return json({ error: 'forbidden' }, 403);

    // Already answered? (any Butler line after this ask)
    const { data: answered } = await admin
      .from('messages')
      .select('id')
      .eq('room_id', ask.room_id)
      .eq('kind', 'butler')
      .gt('id', askId)
      .limit(1);
    if (answered?.length) return json({ error: 'answered' }, 409);

    // Cooldown: another ask from this user in the last 10 s (before this one).
    const since = new Date(Date.now() - COOLDOWN_MS).toISOString();
    const { data: recent } = await admin
      .from('messages')
      .select('id')
      .eq('room_id', ask.room_id)
      .eq('user_id', user.id)
      .eq('kind', 'ask')
      .lt('id', askId)
      .gt('created_at', since)
      .limit(1);
    if (recent?.length) return json({ error: 'cooldown' }, 429);

    const persona = PERSONAS.butler;
    const { data: quota } = await admin.rpc('consume_ai_quota', {
      p_user: user.id,
      p_persona: 'butler',
      per_user_max: persona.perUserPerDay,
      global_max: GLOBAL_PER_DAY,
    });
    if (quota === 'user') return json({ error: 'user' }, 429);
    if (quota === 'global') return json({ error: 'global' }, 429);
    if (quota !== 'ok') return json({ error: 'forbidden' }, 403);

    // Context comes from the database, not from the client: last 10 room-wide lines before the question.
    const { data: rows } = await admin
      .from('messages')
      .select('kind, body, sender:profiles!messages_user_id_fkey(display_name)')
      .eq('room_id', ask.room_id)
      .is('recipient_id', null)
      .in('kind', ['user', 'ask', 'butler'])
      .lt('id', askId)
      .order('id', { ascending: false })
      .limit(10);
    const history = (rows ?? [])
      .reverse()
      .map((r: any) => `${r.kind === 'butler' ? 'Butler' : (r.sender?.display_name ?? '?')}: ${String(r.body).slice(0, 300)}`)
      .join('\n');

    const { data: asker } = await admin.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
    const langRule = bilingual
      ? `Answer in ${LANG_NAME[lang]} first, then repeat the answer in ${lang === 'en' ? 'Vietnamese' : 'English'} on a new line.`
      : `Answer in ${LANG_NAME[lang]}.`;
    const prompt =
      `${langRule}\n<chat>\n${history}\n</chat>\n` +
      `<question from="${String(asker?.display_name ?? 'a friend').replace(/[<>"]/g, '')}">${String(ask.body).slice(0, 500)}</question>`;

    const model = Deno.env.get(persona.modelEnv) ?? Deno.env.get('GEMINI_MODEL')!;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY')! },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: persona.system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: persona.temperature, maxOutputTokens: persona.maxOutputTokens },
      }),
    });
    if (!res.ok) return json({ error: 'upstream' }, 502);
    const out = await res.json();
    const text = String(out?.candidates?.[0]?.content?.parts?.[0]?.text ?? '').trim().slice(0, 1500);
    if (!text) return json({ error: 'empty' }, 502);

    const { data: saved, error } = await admin
      .from('messages')
      .insert({ room_id: ask.room_id, user_id: null, kind: 'butler', persona: 'butler', body: text })
      .select('id')
      .single();
    if (error) return json({ error: 'server' }, 500);
    return json({ id: saved.id });
  } catch {
    return json({ error: 'server' }, 500);
  }
});
