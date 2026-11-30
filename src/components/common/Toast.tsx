import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

interface ToastItem {
  id: number;
  message: string;
}

const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

const LIFETIME_MS = 2600;
const MAX_VISIBLE = 3;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const toast = useCallback((message: string) => {
    const id = ++seq.current;
    setItems((prev) => (prev[prev.length - 1]?.message === message ? prev : [...prev, { id, message }].slice(-MAX_VISIBLE)));
    window.setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), LIFETIME_MS);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
        {items.map((i) => (
          <div key={i.id} className="rounded-theme border-theme border-primary bg-surface px-4 py-2 text-text shadow-theme">
            {i.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
