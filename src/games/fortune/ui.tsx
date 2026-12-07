import { useCallback, useState, type ReactNode } from 'react';
import { useT } from '@/i18n';
import { safeGet, safeSet } from '@/lib/storage';
import { isValidDate } from './astro';
import { FX, type Fx } from './content';

export const useFx = (): Fx => {
  const { lang } = useT();
  return FX[lang];
};

/** The look and the "just for fun" banner shared by every page of the Cung điện Thiên cơ. */
export function Frame({ children }: { children: ReactNode }) {
  const fx = useFx();
  return (
    <div className="mx-auto max-w-2xl space-y-3 rounded-theme border-theme border-amber-400/50 bg-purple-900/10 p-3">
      <p className="rounded-theme bg-amber-400/15 px-3 py-1.5 text-xs">🔮 {fx.banner}</p>
      {children}
    </div>
  );
}

/** Marks a block as tradition or as just for fun, so nobody mixes the two up. */
export function Tag({ kind }: { kind: 'tradition' | 'fun' }) {
  const fx = useFx();
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] ${kind === 'fun' ? 'bg-amber-500/20' : 'bg-indigo-500/20'}`}>{kind === 'fun' ? fx.tagFun : fx.tagTradition}</span>
  );
}

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`space-y-2 rounded-theme border-theme border-primary-soft bg-surface-2 p-3 ${className}`}>{children}</div>
);

export const btn = 'rounded-theme bg-primary px-4 py-2 text-white disabled:opacity-50';
export const ghostBtn = 'rounded-theme border-theme border-primary-soft px-3 py-2 disabled:opacity-50';
export const inputCls = 'rounded-theme border-theme border-primary-soft bg-surface px-2 py-1.5';

// ── Birth date: kept on this device only ────────────────────────────────────
export interface Birth {
  d: number;
  m: number;
  y: number;
}
const BIRTH_KEY = 'pt-birth';

function loadBirth(): Birth | null {
  try {
    const raw = safeGet(BIRTH_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw) as Birth;
    return isValidDate(j.d, j.m, j.y) ? { d: j.d, m: j.m, y: j.y } : null;
  } catch {
    return null;
  }
}

export function useBirth() {
  const [birth, setBirth] = useState<Birth | null>(loadBirth);
  const set = useCallback((b: Birth) => {
    setBirth(b);
    safeSet(BIRTH_KEY, JSON.stringify(b));
  }, []);
  return { birth, set };
}

export function BirthForm({ value, onSubmit }: { value: Birth | null; onSubmit: (b: Birth) => void }) {
  const fx = useFx();
  const [d, setD] = useState(value ? String(value.d) : '');
  const [m, setM] = useState(value ? String(value.m) : '');
  const [y, setY] = useState(value ? String(value.y) : '');
  const [bad, setBad] = useState(false);
  const digits = (v: string, n: number) => v.replace(/\D/g, '').slice(0, n);
  return (
    <form
      className="space-y-1"
      onSubmit={(e) => {
        e.preventDefault();
        const b = { d: Number(d), m: Number(m), y: Number(y) };
        if (isValidDate(b.d, b.m, b.y)) {
          setBad(false);
          onSubmit(b);
        } else setBad(true);
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs">
          {fx.birthDay}
          <input inputMode="numeric" className={`${inputCls} block w-16`} value={d} onChange={(e) => setD(digits(e.target.value, 2))} />
        </label>
        <label className="text-xs">
          {fx.birthMonth}
          <input inputMode="numeric" className={`${inputCls} block w-16`} value={m} onChange={(e) => setM(digits(e.target.value, 2))} />
        </label>
        <label className="text-xs">
          {fx.birthYear}
          <input inputMode="numeric" className={`${inputCls} block w-24`} value={y} onChange={(e) => setY(digits(e.target.value, 4))} />
        </label>
        <button type="submit" className={btn}>
          {fx.birthShow}
        </button>
      </div>
      <p className="text-xs text-muted">{fx.birthPrivacy}</p>
      {bad && (
        <p role="alert" className="text-xs text-red-600">
          {fx.birthInvalid}
        </p>
      )}
    </form>
  );
}

export const Stars = ({ n }: { n: number }) => <span aria-label={`${n}/5`}>{'★'.repeat(n)}{'☆'.repeat(5 - n)}</span>;
