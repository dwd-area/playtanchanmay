import { createClient } from 'jsr:@supabase/supabase-js@2';

import { cors } from '../_shared/cors.ts';
import { callLlm, extractJson } from '../_shared/llm.ts';
import { GLOBAL_PER_DAY } from '../_shared/personas.ts';

const PROMPTS: Record<string, (i: any) => string> = {
  trivia: (i) =>
    `Create ${Math.min(Number(i.count) || 5, 10)} multiple-choice trivia questions about "${String(i.topic ?? 'general').slice(0, 60)}". ` +
    `Return JSON: [{"question": string, "options": [4 strings], "answerIndex": 0-3, "explanation": string}]`,
  riddle: (i) =>
    `Write one original riddle about "${String(i.topic ?? 'anything').slice(0, 60)}". Return JSON: {"riddle": string, "answer": string}`,
  hint: (i) =>
    `Give a short, non-spoiler hint for the game "${String(i.game).slice(0, 40)}" given this state summary: ${String(i.state).slice(0, 500)}. Return JSON: {"hint": string}`,
  // One tempting line from "little you", the cheeky devil in Sâm lốc. The name is the player's own, so it is cut down to harmless characters.
  devil: (i) => {
    const name = String(i.name ?? 'friend').replace(/[^\p{L}\p{N} ]/gu, '').slice(0, 20) || 'friend';
    const what = i.kind === 'peek' ? "secretly peek at another player's cards" : 'secretly swap one of their cards for a luckier one';
    const lang = i.lang === 'vi' ? 'Vietnamese' : 'English';
    return (
      `You are "Little You", a cheeky cartoon devil sitting on a friend's shoulder during a card game, like the devil next to a cartoon cat. ` +
      `Write ONE short, playful, convincing line in ${lang} (at most 18 words) that tempts the player called "${name}" to ${what}. ` +
      `Be funny and mischievous, not mean. Do not name any card. At most one emoji. Return JSON: {"line": string}`
    );
  },
  challenge: () => `Create a fun, safe, 1-sentence group challenge for friends. Return JSON: {"challenge": string}`,
};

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

    const { kind, input } = await req.json();
    const build = PROMPTS[kind];
    if (!build) return json({ error: 'bad kind' }, 400);

    // Quota is checked with the service role: clients cannot call consume_ai_quota themselves.
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: quota } = await admin.rpc('consume_ai_quota', {
      p_user: user.id,
      p_persona: kind,
      per_user_max: 30,
      global_max: GLOBAL_PER_DAY,
    });
    if (quota === 'user') return json({ error: 'daily AI limit reached' }, 429);
    if (quota === 'global') return json({ error: 'AI is resting for today' }, 429);
    if (quota !== 'ok') return json({ error: 'forbidden' }, 403);

    let reply: string;
    try {
      reply = (await callLlm({ prompt: build(input ?? {}), temperature: 0.9, maxTokens: 1500, json: true })).text;
    } catch {
      return json({ error: 'ai upstream error' }, 502);
    }
    return json(extractJson(reply));
  } catch {
    return json({ error: 'server error' }, 500);
  }
});
