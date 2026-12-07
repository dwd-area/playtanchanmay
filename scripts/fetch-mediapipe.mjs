// Copies the MediaPipe WASM files and downloads the face model into public/mediapipe, so the face filters are served
// from our own site (cached, private). Runs before `npm run dev` and `npm run build`. If it fails, the app still works
// without face filters (colour filters and stickers need none of this).
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'public/mediapipe';
const WASM_SRC = 'node_modules/@mediapipe/tasks-vision/wasm';
const MODEL = `${OUT}/face_landmarker.task`;
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

try {
  if (!existsSync(WASM_SRC)) throw new Error('@mediapipe/tasks-vision is not installed (run npm install)');
  mkdirSync(OUT, { recursive: true });
  cpSync(WASM_SRC, `${OUT}/wasm`, { recursive: true });
  if (!existsSync(MODEL)) {
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`model download failed: ${res.status}`);
    writeFileSync(MODEL, Buffer.from(await res.arrayBuffer()));
    console.log('mediapipe: face model downloaded');
  }
  console.log('mediapipe: ready');
} catch (e) {
  console.warn(`mediapipe: skipped (${e.message}). Face filters will be unavailable.`);
}
