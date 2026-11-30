import { mulberry32 } from './logic';

const cache = new Map<number, string>();

/**
 * Placeholder picture, painted from a seed (landscape with shapes, so every piece looks different).
 * To use real photos later, return a URL instead (for example a gallery image) and keep the rest unchanged.
 */
export function makeArt(seed: number): string {
  const hit = cache.get(seed);
  if (hit) return hit;
  const W = 900;
  const H = 600;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  const hue = Math.floor(rnd() * 360);

  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, `hsl(${hue}, 70%, 62%)`);
  sky.addColorStop(1, `hsl(${(hue + 40) % 360}, 80%, 82%)`);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.5})`;
    g.beginPath();
    g.arc(rnd() * W, rnd() * H * 0.5, 1 + rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }

  g.fillStyle = `hsl(${(hue + 50) % 360}, 90%, 70%)`;
  g.beginPath();
  g.arc(120 + rnd() * (W - 240), 90 + rnd() * 120, 50 + rnd() * 30, 0, Math.PI * 2);
  g.fill();

  for (let layer = 0; layer < 4; layer++) {
    g.fillStyle = `hsl(${(hue + 120 + layer * 25) % 360}, 45%, ${58 - layer * 11}%)`;
    g.beginPath();
    g.moveTo(0, H);
    const base = H * (0.5 + layer * 0.12);
    for (let x = 0; x <= W; x += 60) g.lineTo(x, base - Math.sin(x / (90 + layer * 40) + rnd() * 6) * (40 + rnd() * 40));
    g.lineTo(W, H);
    g.closePath();
    g.fill();
  }

  for (let i = 0; i < 14; i++) {
    g.fillStyle = `hsla(${Math.floor(rnd() * 360)}, 80%, 60%, 0.75)`;
    const x = rnd() * W;
    const y = H * 0.55 + rnd() * H * 0.4;
    if (rnd() < 0.5) g.fillRect(x, y, 20 + rnd() * 40, 20 + rnd() * 40);
    else {
      g.beginPath();
      g.arc(x, y, 12 + rnd() * 25, 0, Math.PI * 2);
      g.fill();
    }
  }

  const url = c.toDataURL('image/jpeg', 0.85);
  cache.set(seed, url);
  return url;
}
