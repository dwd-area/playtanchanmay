import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { safeGet, safeSet } from '@/lib/storage';
import en from './locales/en.json';
import vi from './locales/vi.json';

// ── Types ────────────────────────────────────────────────────────────────────
// en.json is the source of truth. Every other language must have the same shape:
// assigning it to `Messages` below makes TypeScript flag a missing key.
export type Messages = typeof en;

type Join<P extends string, K extends string> = P extends '' ? K : `${P}.${K}`;
type StrKeys<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? Join<P, K>
    : T[K] extends string[]
      ? never
      : StrKeys<T[K], Join<P, K>>;
}[keyof T & string];
type ListKeys<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string[]
    ? Join<P, K>
    : T[K] extends string
      ? never
      : ListKeys<T[K], Join<P, K>>;
}[keyof T & string];

export type TKey = StrKeys<Messages>;
export type TListKey = ListKeys<Messages>;
type Vars = Record<string, string | number>;

// ── Languages ────────────────────────────────────────────────────────────────
// To add a language: create src/i18n/locales/<id>.json, import it here, add one line to each map.
const viChecked: Messages = vi;
const DICTS = { en, vi: viChecked };
export const LANGS = [
  { id: 'en', label: 'EN' },
  { id: 'vi', label: 'VI' },
] as const;
export type Lang = keyof typeof DICTS;

// Dev only: open the app with ?i18n=keys to see translation keys instead of text.
const DEBUG_KEYS = import.meta.env.DEV && new URLSearchParams(window.location.search).get('i18n') === 'keys';

const LANG_STORAGE_KEY = 'pt-lang';

function detectLang(): Lang {
  const saved = safeGet(LANG_STORAGE_KEY);
  if (saved && saved in DICTS) return saved as Lang;
  return navigator.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

function lookup(dict: unknown, key: string): unknown {
  return key.split('.').reduce<any>((node, part) => (node == null ? undefined : node[part]), dict);
}

function format(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

// ── Context ──────────────────────────────────────────────────────────────────
interface I18nValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Typed lookup for a string. Falls back to English, then to the key. */
  t: (key: TKey, vars?: Vars) => string;
  /** Typed lookup for a list of strings (random quips etc.). */
  tList: (key: TListKey) => string[];
  /** Untyped lookup for keys built at runtime, e.g. `games.${id}.name`. */
  tDyn: (key: string, vars?: Vars) => string;
}

const I18nContext = createContext<I18nValue>(null as never);
export const useT = () => useContext(I18nContext);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    safeSet(LANG_STORAGE_KEY, next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18nValue>(() => {
    const tDyn = (key: string, vars?: Vars) => {
      if (DEBUG_KEYS) return key;
      const found = lookup(DICTS[lang], key) ?? lookup(DICTS.en, key);
      return typeof found === 'string' ? format(found, vars) : key;
    };
    const tList = (key: TListKey) => {
      if (DEBUG_KEYS) return [key];
      const found = lookup(DICTS[lang], key) ?? lookup(DICTS.en, key);
      return Array.isArray(found) ? (found as string[]) : [];
    };
    return { lang, setLang, t: tDyn, tList, tDyn };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
