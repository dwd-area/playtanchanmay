import { useCallback, useEffect, useRef, useState } from 'react';
import { safeGet, safeSet } from '@/lib/storage';

// Minimal typings: the browser API is not in TypeScript's DOM lib everywhere.
interface RecEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Rec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecCtor = new () => Rec;

const ctor = (): RecCtor | null => {
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export type SpeechLang = 'vi' | 'en';
const BCP47: Record<SpeechLang, string> = { vi: 'vi-VN', en: 'en-US' };
const KEY = 'pt-stt-lang';

/** Vietnamese first, whatever the interface language is. The choice is remembered per browser. */
export const getSpeechLang = (): SpeechLang => (safeGet(KEY) === 'en' ? 'en' : 'vi');

export interface SpeechHandlers {
  /** A finished piece of speech. */
  onFinal: (text: string) => void;
  /** Words still being recognised (replaced by the next call). Empty string when nothing is pending. */
  onInterim?: (text: string) => void;
  onError?: (code: string) => void;
}

/** Free browser speech-to-text (Web Speech API). Chrome and Edge send the audio to Google for recognition. */
export function useSpeech(h: SpeechHandlers) {
  const supported = typeof window !== 'undefined' && ctor() !== null;
  const [listening, setListening] = useState(false);
  const [lang, setLangState] = useState<SpeechLang>(getSpeechLang);
  const rec = useRef<Rec | null>(null);
  const handlers = useRef(h);
  handlers.current = h;

  const stop = useCallback(() => {
    rec.current?.stop();
  }, []);

  const start = useCallback(() => {
    const C = ctor();
    if (!C || rec.current) return;
    const r = new C();
    r.lang = BCP47[getSpeechLang()];
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) handlers.current.onFinal(text.trim());
        else interim += text;
      }
      handlers.current.onInterim?.(interim.trim());
    };
    r.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') handlers.current.onError?.(e.error);
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
      handlers.current.onInterim?.('');
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      rec.current = null;
    }
  }, []);

  const setLang = useCallback((l: SpeechLang) => {
    safeSet(KEY, l);
    setLangState(l);
    rec.current?.abort(); // restart with the new language on the next press
  }, []);

  useEffect(() => () => rec.current?.abort(), []);

  return { supported, listening, lang, setLang, start, stop };
}
