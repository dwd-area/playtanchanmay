export function fitWithin(w: number, h: number, max: number) {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
}

/**
 * Shrinks a photo in the browser and re-encodes it as JPEG. This saves free storage and also drops
 * camera metadata such as GPS location. Animated GIFs become still pictures.
 */
export async function toJpeg(file: Blob, maxSide: number, quality = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(file); // applies the camera's rotation
  const { w, h } = fitWithin(bmp.width, bmp.height, maxSide);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', quality));
}
