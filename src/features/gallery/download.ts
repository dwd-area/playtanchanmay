import { Zip, ZipPassThrough } from 'fflate';

export interface DownloadFile {
  name: string;
  url: string;
}

/** Fetches the photos one by one and packs them into a zip in the browser (JPEGs are already compressed, so they are stored as they are). */
export async function zipPhotos(files: DownloadFile[], onProgress: (done: number) => void): Promise<Blob> {
  const parts: BlobPart[] = [];
  let finish!: () => void;
  let fail!: (e: unknown) => void;
  const finished = new Promise<void>((res, rej) => {
    finish = res;
    fail = rej;
  });
  const zip = new Zip((err, chunk, final) => {
    if (err) return fail(err);
    parts.push(chunk as BlobPart);
    if (final) finish();
  });
  for (let i = 0; i < files.length; i++) {
    const res = await fetch(files[i].url);
    if (!res.ok) throw new Error(`download ${res.status}`);
    const file = new ZipPassThrough(files[i].name);
    zip.add(file);
    file.push(new Uint8Array(await res.arrayBuffer()), true);
    onProgress(i + 1);
  }
  zip.end();
  await finished;
  return new Blob(parts, { type: 'application/zip' });
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** One photo as a plain .jpg, many as .zip (split into parts of `partSize` so a single file never gets huge). */
export async function downloadPhotos(
  files: DownloadFile[],
  baseName: string,
  onProgress: (done: number, total: number) => void,
  partSize = 100
) {
  if (files.length === 0) return;
  if (files.length === 1) {
    const res = await fetch(files[0].url);
    if (!res.ok) throw new Error(`download ${res.status}`);
    saveBlob(await res.blob(), files[0].name);
    onProgress(1, 1);
    return;
  }
  let done = 0;
  const parts = Math.ceil(files.length / partSize);
  for (let p = 0; p < parts; p++) {
    const slice = files.slice(p * partSize, (p + 1) * partSize);
    const blob = await zipPhotos(slice, (n) => onProgress(done + n, files.length));
    done += slice.length;
    saveBlob(blob, parts > 1 ? `${baseName}-part${p + 1}of${parts}.zip` : `${baseName}.zip`);
    if (p < parts - 1) await new Promise((r) => setTimeout(r, 600)); // let the browser start the previous download
  }
}
