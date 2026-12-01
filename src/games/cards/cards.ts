// Cards are numbers 0..51: id = rank * 4 + suit. Ranks run 3,4,…,K,A,2 (rank 12 is the 2). Suits: ♠ ♣ ♦ ♥ (0..3).
export const RANK_LABELS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export const SUIT_LABELS = ['♠', '♣', '♦', '♥'];
export const TWO = 12;

export const rankOf = (c: number) => c >> 2;
export const suitOf = (c: number) => c & 3;
/** 0 = black (♠ ♣), 1 = red (♦ ♥). */
export const colourOf = (c: number) => (suitOf(c) < 2 ? 0 : 1);
export const cardLabel = (c: number) => `${RANK_LABELS[rankOf(c)]}${SUIT_LABELS[suitOf(c)]}`;
export const sortCards = (cards: number[]) => [...cards].sort((a, b) => a - b);
export const fullDeck = () => Array.from({ length: 52 }, (_, i) => i);

// Small seeded generator so that dealing is the same on every client.
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
