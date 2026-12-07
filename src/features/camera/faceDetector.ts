import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { faceAnchors, type FaceAnchors } from './face';

/**
 * Face tracking runs in the browser (MediaPipe). It is loaded only when someone picks a face filter, so people who
 * never use one download nothing. The files live on our own site (see scripts/fetch-mediapipe.mjs) and are cached by the browser.
 */
let loading: Promise<FaceLandmarker> | null = null;

export function loadFaceLandmarker(): Promise<FaceLandmarker> {
  if (!loading) {
    const base = `${import.meta.env.BASE_URL}mediapipe`;
    loading = (async () => {
      const { FaceLandmarker: FL, FilesetResolver } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(`${base}/wasm`);
      const make = (delegate: 'GPU' | 'CPU') =>
        FL.createFromOptions(fileset, { baseOptions: { modelAssetPath: `${base}/face_landmarker.task`, delegate }, runningMode: 'VIDEO', numFaces: 2 });
      try {
        return await make('GPU');
      } catch {
        return await make('CPU');
      }
    })();
    loading.catch(() => {
      loading = null; // allow a retry
    });
  }
  return loading;
}

/** Frees the model's memory. The downloaded files stay in the browser cache. */
export function closeFaceLandmarker(): void {
  const p = loading;
  loading = null;
  p?.then((l) => l.close()).catch(() => {});
}

/** `source` is the live video or, when there is no camera, a picture picked from the device. */
export function detectFaces(lm: FaceLandmarker, source: HTMLVideoElement | HTMLImageElement, mirror: boolean): FaceAnchors[] {
  const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (sw === 0 || sh === 0) return [];
  const res = lm.detectForVideo(source, performance.now());
  const aspect = sw / sh;
  const out: FaceAnchors[] = [];
  for (const mesh of res.faceLandmarks) {
    const a = faceAnchors(mesh, aspect, mirror);
    if (a) out.push(a);
  }
  return out;
}
