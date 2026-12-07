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

export function detectFaces(lm: FaceLandmarker, video: HTMLVideoElement, mirror: boolean): FaceAnchors[] {
  if (video.videoWidth === 0) return [];
  const res = lm.detectForVideo(video, performance.now());
  const aspect = video.videoWidth / video.videoHeight;
  const out: FaceAnchors[] = [];
  for (const mesh of res.faceLandmarks) {
    const a = faceAnchors(mesh, aspect, mirror);
    if (a) out.push(a);
  }
  return out;
}
