import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { safeGet, safeSet } from '@/lib/storage';

export type ThemeName = 'modern' | 'retro';
export type Mode = 'light' | 'dark';

const Ctx = createContext<{
  theme: ThemeName;
  mode: Mode;
  setTheme: (t: ThemeName) => void;
  setMode: (m: Mode) => void;
}>(null as never);

export const useTheme = () => useContext(Ctx);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeName>(() => (safeGet('pt-theme') === 'retro' ? 'retro' : 'modern'));
  const [mode, setMode] = useState<Mode>(() => (safeGet('pt-mode') === 'dark' ? 'dark' : 'light'));

  useEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = theme;
    el.dataset.mode = mode;
    safeSet('pt-theme', theme);
    safeSet('pt-mode', mode);
  }, [theme, mode]);

  return <Ctx.Provider value={{ theme, mode, setTheme, setMode }}>{children}</Ctx.Provider>;
}
