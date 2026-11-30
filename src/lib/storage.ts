// localStorage can throw (private windows, blocked site data), so every access goes through here.
export function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the app still works, the preference just isn't remembered */
  }
}
