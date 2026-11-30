import { supabase } from '@/lib/supabase';

export type ButlerError = 'cooldown' | 'user' | 'global' | 'generic';

/** Ask the Butler to answer a posted `ask` message. The server reads the context itself; we send only ids and language. */
export async function askButler(askId: number, lang: string, bilingual: boolean): Promise<void> {
  const { error } = await supabase.functions.invoke('butler', { body: { askId, lang, bilingual } });
  if (!error) return;
  let code: ButlerError = 'generic';
  try {
    const body = await (error as any).context?.json?.();
    if (body?.error === 'cooldown' || body?.error === 'user' || body?.error === 'global') code = body.error;
  } catch {
    /* keep generic */
  }
  throw Object.assign(new Error(code), { code });
}
