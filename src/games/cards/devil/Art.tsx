import type { ReactNode } from 'react';
import './devil.css';

/** A chibi little devil: big head, tiny body, horns, fangs, a curly tail and a pitchfork. */
export function LittleDevil({ size = 72, tint = '#ef4444', className = '' }: { size?: number; tint?: string; className?: string }) {
  return (
    <svg viewBox="0 0 80 84" width={size} height={size * 1.05} aria-hidden="true" className={className}>
      {/* tail */}
      <path d="M52 70 C66 70 70 58 62 54 C58 52 56 56 60 58" fill="none" stroke="#7f1d1d" strokeWidth="3" strokeLinecap="round" />
      <path d="M58 52 l8 0 l-4 -7 z" fill="#7f1d1d" transform="rotate(30 62 54)" />
      {/* pitchfork */}
      <g stroke="#3f3f46" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M14 78 L22 44" />
        <path d="M13 40 q-1 6 4 6 q5 0 4 -6" />
        <path d="M17 46 L17 34 M13 40 L12 33 M21 40 L22 33" />
      </g>
      {/* body */}
      <ellipse cx="38" cy="70" rx="14" ry="10" fill="#b91c1c" />
      <ellipse cx="30" cy="79" rx="6" ry="3.5" fill="#7f1d1d" />
      <ellipse cx="46" cy="79" rx="6" ry="3.5" fill="#7f1d1d" />
      {/* horns */}
      <path d="M20 22 L14 4 L30 16 Z" fill="#7f1d1d" />
      <path d="M56 22 L62 4 L46 16 Z" fill="#7f1d1d" />
      {/* head */}
      <circle cx="38" cy="38" r="26" fill={tint} stroke="#7f1d1d" strokeWidth="2" />
      <ellipse cx="22" cy="46" rx="5" ry="3.4" fill="#fca5a5" opacity="0.7" />
      <ellipse cx="54" cy="46" rx="5" ry="3.4" fill="#fca5a5" opacity="0.7" />
      {/* eyes with slanted brows */}
      <path d="M17 26 L31 31" stroke="#450a0a" strokeWidth="3" strokeLinecap="round" />
      <path d="M59 26 L45 31" stroke="#450a0a" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="27" cy="38" rx="6" ry="7" fill="#fff" />
      <ellipse cx="49" cy="38" rx="6" ry="7" fill="#fff" />
      <g className="dv-eyes">
        <circle cx="28" cy="39" r="3.2" fill="#111" />
        <circle cx="50" cy="39" r="3.2" fill="#111" />
      </g>
      {/* grin with fangs */}
      <path d="M22 50 Q38 66 54 50 Q38 56 22 50 Z" fill="#450a0a" />
      <path d="M28 52 l2.5 5 l2.5 -4 z M43 53 l2.5 4 l2.5 -5 z" fill="#fff" />
    </svg>
  );
}

/** The player's own picture wearing horns and a tail: "little you". `children` is the picture (an avatar). */
export function DevilYou({ children, size = 64 }: { children: ReactNode; size?: number }) {
  return (
    <div className="relative inline-block dv-giggle" style={{ width: size, height: size + 14 }}>
      <svg viewBox="0 0 64 20" width={size} height={size * 0.31} className="absolute left-0 top-0" aria-hidden="true">
        <path d="M10 20 L6 2 L24 14 Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.2" />
        <path d="M54 20 L58 2 L40 14 Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.2" />
      </svg>
      <div className="absolute left-1/2 -translate-x-1/2 overflow-hidden rounded-full border-2 border-red-700 bg-white/90" style={{ top: 10, width: size - 8, height: size - 8 }}>
        <div className="flex h-full w-full items-center justify-center">{children}</div>
      </div>
      <svg viewBox="0 0 24 24" width={size * 0.4} height={size * 0.4} className="absolute -right-1 bottom-0" aria-hidden="true">
        <path d="M2 20 C14 22 20 12 14 8" fill="none" stroke="#b91c1c" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M10 8 l8 -1 l-3 8 z" fill="#b91c1c" />
      </svg>
    </div>
  );
}

/** The butler as an angel: top hat, halo, moustache, monocle and little wings. */
export function AngelButler({ size = 72, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 80 84" width={size} height={size * 1.05} aria-hidden="true" className={className}>
      {/* wings */}
      <path d="M14 58 C0 50 2 36 10 34 C10 44 18 50 24 52 Z" fill="#fff" stroke="#cbd5e1" strokeWidth="1.2" />
      <path d="M66 58 C80 50 78 36 70 34 C70 44 62 50 56 52 Z" fill="#fff" stroke="#cbd5e1" strokeWidth="1.2" />
      {/* body: tailcoat and bow tie */}
      <path d="M24 82 C22 66 28 60 40 60 C52 60 58 66 56 82 Z" fill="#1f2937" />
      <path d="M34 60 L40 70 L46 60 Z" fill="#fff" />
      <path d="M36 63 l4 3 l4 -3 l0 5 l-4 -3 l-4 3 z" fill="#b91c1c" />
      {/* head */}
      <circle cx="40" cy="42" r="17" fill="#fde0c8" stroke="#c9a487" strokeWidth="1.4" />
      <ellipse cx="29" cy="47" rx="3.4" ry="2.2" fill="#fca5a5" opacity="0.6" />
      <ellipse cx="51" cy="47" rx="3.4" ry="2.2" fill="#fca5a5" opacity="0.6" />
      <circle cx="33" cy="41" r="2.2" fill="#111" />
      <circle cx="47" cy="41" r="2.2" fill="#111" />
      <circle cx="47" cy="41" r="5" fill="none" stroke="#d4a017" strokeWidth="1.2" />
      <path d="M47 46 q1 8 -2 12" fill="none" stroke="#d4a017" strokeWidth="0.9" />
      <path d="M28 49 Q34 45 40 49 Q46 45 52 49 Q46 54 40 50 Q34 54 28 49 Z" fill="#334155" />
      <path d="M36 55 q4 3 8 0" fill="none" stroke="#7c2d12" strokeWidth="1.4" strokeLinecap="round" />
      {/* top hat */}
      <rect x="29" y="12" width="22" height="16" rx="2" fill="#111827" />
      <rect x="29" y="22" width="22" height="3.5" fill="#b91c1c" />
      <rect x="23" y="27" width="34" height="4" rx="2" fill="#111827" />
      {/* halo */}
      <ellipse className="dv-halo" cx="40" cy="7" rx="12" ry="3.4" fill="none" stroke="#facc15" strokeWidth="2.6" />
    </svg>
  );
}

/** A puff of smoke for when a card is swapped. */
export function Puff() {
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
      <span className="dv-puff block h-10 w-10 rounded-full bg-slate-300/80 shadow-[12px_-8px_0_-2px_rgba(203,213,225,0.7),-12px_-6px_0_-3px_rgba(203,213,225,0.7)]" />
    </span>
  );
}

/** The back of a mystery card: what the devil promises. */
export function MysteryCard({ small }: { small?: boolean }) {
  return (
    <span className={`dv-cardback inline-flex shrink-0 items-center justify-center rounded-md text-xl font-bold shadow ${small ? 'h-12 w-8' : 'h-[4.5rem] w-12 sm:h-20 sm:w-14'}`} aria-label="?">
      ?
    </span>
  );
}
