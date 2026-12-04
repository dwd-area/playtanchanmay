import { describe, expect, it, vi } from 'vitest';
import { callLlm, extractJson, providerChain } from './llm';

const envOf = (o: Record<string, string>) => (k: string) => o[k];
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const gem = (text: string) => ok({ candidates: [{ content: { parts: [{ text }] } }] });
const oai = (text: string) => ok({ choices: [{ message: { content: text } }] });
const req = { system: 'SYS', prompt: 'hello', temperature: 0.5, maxTokens: 300 };
const ENV = { AI_PROVIDERS: 'gemini,groq', GEMINI_API_KEY: 'g', GEMINI_MODEL: 'gm', GROQ_API_KEY: 'q', GROQ_MODEL: 'qm' };

describe('providerChain', () => {
  it('defaults to gemini, trims, dedupes and drops unknown names', () => {
    expect(providerChain(envOf({}))).toEqual(['gemini']);
    expect(providerChain(envOf({ AI_PROVIDERS: ' Gemini , groq,groq,nope ' }))).toEqual(['gemini', 'groq']);
  });
});

describe('callLlm', () => {
  it('uses Gemini first and keeps the prompt out of the system text', async () => {
    const f = vi.fn().mockResolvedValue(gem('hi there'));
    const r = await callLlm(req, { env: envOf(ENV), fetch: f });
    expect(r).toEqual({ text: 'hi there', provider: 'gemini' });
    const [url, init] = f.mock.calls[0];
    expect(url).toContain('/models/gm:generateContent');
    const body = JSON.parse(init.body);
    expect(body.systemInstruction.parts[0].text).toBe('SYS');
    expect(body.contents[0].parts[0].text).toBe('hello');
    expect(body.generationConfig.maxOutputTokens).toBeGreaterThanOrEqual(1024);
    expect(init.headers['x-goog-api-key']).toBe('g');
  });

  it('falls back to Groq when Gemini is rate-limited', async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response('', { status: 429 })).mockResolvedValueOnce(oai('from groq'));
    const r = await callLlm(req, { env: envOf(ENV), fetch: f });
    expect(r).toEqual({ text: 'from groq', provider: 'groq' });
    const [url, init] = f.mock.calls[1];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer q');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('qm');
    expect(body.messages).toEqual([{ role: 'system', content: 'SYS' }, { role: 'user', content: 'hello' }]);
  });

  it('falls back when Gemini throws or returns nothing', async () => {
    const f = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(oai('ok'));
    expect((await callLlm(req, { env: envOf(ENV), fetch: f })).provider).toBe('groq');
    const g = vi.fn().mockResolvedValueOnce(gem('  ')).mockResolvedValueOnce(oai('ok2'));
    expect((await callLlm(req, { env: envOf(ENV), fetch: g })).text).toBe('ok2');
  });

  it('skips providers that are not configured', async () => {
    const f = vi.fn().mockResolvedValue(oai('only groq'));
    const r = await callLlm(req, { env: envOf({ ...ENV, GEMINI_API_KEY: '' }), fetch: f });
    expect(r.provider).toBe('groq');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('says so when nothing is configured, and when everything fails', async () => {
    const f = vi.fn();
    await expect(callLlm(req, { env: envOf({ AI_PROVIDERS: 'gemini,groq' }), fetch: f })).rejects.toThrow('no provider');
    expect(f).not.toHaveBeenCalled();
    const bad = vi.fn().mockResolvedValue(new Response('', { status: 500 }));
    await expect(callLlm(req, { env: envOf(ENV), fetch: bad })).rejects.toThrow('upstream');
  });

  it('honours a per-call Gemini model and the Cloudflare and custom URLs', async () => {
    const f = vi.fn().mockResolvedValue(gem('x'));
    await callLlm(req, { env: envOf(ENV), fetch: f, geminiModel: 'butler-model' });
    expect(f.mock.calls[0][0]).toContain('/models/butler-model:');
    const c = vi.fn().mockResolvedValue(oai('cf'));
    await callLlm(req, { env: envOf({ AI_PROVIDERS: 'cloudflare', CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_API_TOKEN: 't', CLOUDFLARE_MODEL: 'm' }), fetch: c });
    expect(c.mock.calls[0][0]).toBe('https://api.cloudflare.com/client/v4/accounts/acc/ai/v1/chat/completions');
    const u = vi.fn().mockResolvedValue(oai('c'));
    await callLlm(req, { env: envOf({ AI_PROVIDERS: 'custom', CUSTOM_LLM_BASE_URL: 'http://x/v1/', CUSTOM_LLM_API_KEY: 'k', CUSTOM_LLM_MODEL: 'm' }), fetch: u });
    expect(u.mock.calls[0][0]).toBe('http://x/v1/chat/completions');
  });
});

describe('extractJson', () => {
  it('reads plain, fenced and chatty replies', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n[{"q":"x"}]\n```')).toEqual([{ q: 'x' }]);
    expect(extractJson('Sure! Here you go:\n{"riddle":"r","answer":"a"}\nEnjoy')).toEqual({ riddle: 'r', answer: 'a' });
    expect(() => extractJson('no json here')).toThrow();
  });
});
