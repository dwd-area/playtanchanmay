// One place that talks to AI providers. Functions ask for text; this file picks the provider.
//
// AI_PROVIDERS="gemini,groq" is the order to try. The next one is used when a provider is missing its key/model,
// is rate-limited (429), fails, times out or returns nothing. Keys and model names are Edge Function secrets only.
//
//   gemini      GEMINI_API_KEY, GEMINI_MODEL
//   groq        GROQ_API_KEY, GROQ_MODEL                       (OpenAI-compatible)
//   openrouter  OPENROUTER_API_KEY, OPENROUTER_MODEL           (OpenAI-compatible; use a ':free' model)
//   cloudflare  CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_MODEL
//   custom      CUSTOM_LLM_BASE_URL, CUSTOM_LLM_API_KEY, CUSTOM_LLM_MODEL   (any OpenAI-compatible server)

export interface LlmRequest {
  system?: string;
  /** Everything user-controlled goes here, never into `system`. */
  prompt: string;
  temperature: number;
  maxTokens: number;
  /** Ask for JSON (the prompt must also say so). */
  json?: boolean;
}
export interface LlmOptions {
  /** Overrides GEMINI_MODEL for this call (per-persona model). */
  geminiModel?: string;
  env?: (key: string) => string | undefined;
  fetch?: typeof fetch;
  timeoutMs?: number;
}
export interface LlmResult {
  text: string;
  provider: string;
}

type Env = (key: string) => string | undefined;
const TIMEOUT_MS = 20_000;
/** Thinking models spend part of the limit on reasoning, so never give them a tiny budget. */
const budget = (n: number) => Math.max(n * 3, 1024);

const COMPAT: Record<string, { base: (e: Env) => string | undefined; key: string; model: string }> = {
  groq: { base: () => 'https://api.groq.com/openai/v1', key: 'GROQ_API_KEY', model: 'GROQ_MODEL' },
  openrouter: { base: () => 'https://openrouter.ai/api/v1', key: 'OPENROUTER_API_KEY', model: 'OPENROUTER_MODEL' },
  cloudflare: {
    base: (e) => (e('CLOUDFLARE_ACCOUNT_ID') ? `https://api.cloudflare.com/client/v4/accounts/${e('CLOUDFLARE_ACCOUNT_ID')}/ai/v1` : undefined),
    key: 'CLOUDFLARE_API_TOKEN',
    model: 'CLOUDFLARE_MODEL',
  },
  custom: { base: (e) => e('CUSTOM_LLM_BASE_URL')?.replace(/\/+$/, ''), key: 'CUSTOM_LLM_API_KEY', model: 'CUSTOM_LLM_MODEL' },
};

export const providerChain = (env: Env): string[] =>
  (env('AI_PROVIDERS') || 'gemini')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s, i, a) => s && a.indexOf(s) === i && (s === 'gemini' || s in COMPAT));

async function callGemini(req: LlmRequest, o: Required<Pick<LlmOptions, 'env' | 'fetch' | 'timeoutMs'>> & LlmOptions): Promise<string | null> {
  const key = o.env('GEMINI_API_KEY');
  const model = o.geminiModel || o.env('GEMINI_MODEL');
  if (!key || !model) return null;
  const res = await o.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    signal: AbortSignal.timeout(o.timeoutMs),
    body: JSON.stringify({
      ...(req.system ? { systemInstruction: { parts: [{ text: req.system }] } } : {}),
      contents: [{ role: 'user', parts: [{ text: req.prompt }] }],
      generationConfig: {
        temperature: req.temperature,
        maxOutputTokens: budget(req.maxTokens),
        ...(req.json ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const out = await res.json();
  const parts: { text?: string }[] = out?.candidates?.[0]?.content?.parts ?? [];
  return parts.map((p) => p.text ?? '').join('').trim() || null;
}

async function callCompat(name: string, req: LlmRequest, o: Required<Pick<LlmOptions, 'env' | 'fetch' | 'timeoutMs'>>): Promise<string | null> {
  const c = COMPAT[name];
  const base = c.base(o.env);
  const key = o.env(c.key);
  const model = o.env(c.model);
  if (!base || !key || !model) return null;
  const res = await o.fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(o.timeoutMs),
    body: JSON.stringify({
      model,
      temperature: req.temperature,
      max_tokens: budget(req.maxTokens),
      messages: [...(req.system ? [{ role: 'system', content: req.system }] : []), { role: 'user', content: req.prompt }],
    }),
  });
  if (!res.ok) throw new Error(`${name} ${res.status}`);
  const out = await res.json();
  const text = out?.choices?.[0]?.message?.content;
  return typeof text === 'string' ? text.trim() || null : null;
}

/** Tries each configured provider in order. Throws 'no provider' or 'upstream' when none answers. */
export async function callLlm(req: LlmRequest, options: LlmOptions = {}): Promise<LlmResult> {
  const o = {
    ...options,
    env: options.env ?? ((k: string) => Deno.env.get(k)),
    fetch: options.fetch ?? fetch,
    timeoutMs: options.timeoutMs ?? TIMEOUT_MS,
  };
  let tried = 0;
  for (const name of providerChain(o.env)) {
    try {
      const text = name === 'gemini' ? await callGemini(req, o) : await callCompat(name, req, o);
      if (text === null && !(name === 'gemini' ? o.env('GEMINI_API_KEY') : o.env(COMPAT[name].key))) continue; // not configured
      tried++;
      if (text) return { text, provider: name };
    } catch (e) {
      tried++;
      console.error('llm provider failed:', name, e instanceof Error ? e.message : 'error'); // never log keys or prompts
    }
  }
  throw new Error(tried ? 'upstream' : 'no provider');
}

/** Pulls the JSON out of a model reply (handles ```json fences and chatter around it). */
export function extractJson(text: string): unknown {
  const t = text.replace(/```(?:json)?/gi, '').trim();
  try {
    return JSON.parse(t);
  } catch {
    const i = t.search(/[[{]/);
    const j = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
    if (i < 0 || j <= i) throw new Error('no json');
    return JSON.parse(t.slice(i, j + 1));
  }
}
