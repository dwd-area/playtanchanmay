/** One landmark of the face mesh, each coordinate 0..1 of the video frame. */
export interface Pt {
  x: number;
  y: number;
}

/** Positions (0..1 of the picture) and sizes that the face filters hang on. */
export interface FaceAnchors {
  /** Roll angle in radians (head tilt). */
  angle: number;
  /** Face width as a fraction of the picture width. */
  width: number;
  leftEye: Pt;
  rightEye: Pt;
  nose: Pt;
  mouth: Pt;
  forehead: Pt;
  chin: Pt;
  /** 0 closed .. 1 wide open. */
  mouthOpen: number;
}

// Indices of the MediaPipe face mesh (468 points).
const IDX = { leftOuterEye: 33, leftInnerEye: 133, rightInnerEye: 362, rightOuterEye: 263, nose: 1, upperLip: 13, lowerLip: 14, forehead: 10, chin: 152, leftCheek: 234, rightCheek: 454 } as const;

const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * Turns the landmarks into anchors. `aspect` is video width / height (distances in x and y are not equal
 * in a non-square picture). With `mirror` the picture is flipped like a selfie mirror.
 */
export function faceAnchors(lm: readonly Pt[], aspect: number, mirror: boolean): FaceAnchors | null {
  if (lm.length < 455) return null;
  const fl = (p: Pt): Pt => ({ x: mirror ? 1 - p.x : p.x, y: p.y });
  const at = (i: number) => fl(lm[i]);
  const leftEye = mid(at(IDX.leftOuterEye), at(IDX.leftInnerEye));
  const rightEye = mid(at(IDX.rightInnerEye), at(IDX.rightOuterEye));
  const a = at(IDX.leftCheek);
  const b = at(IDX.rightCheek);
  const width = Math.hypot(b.x - a.x, (b.y - a.y) / aspect);
  if (!(width > 0.02)) return null;
  // Keep "left" and "right" in screen terms so the angle is the tilt of the line from the left to the right eye.
  const [le, re] = leftEye.x <= rightEye.x ? [leftEye, rightEye] : [rightEye, leftEye];
  const angle = Math.atan2((re.y - le.y) / aspect, re.x - le.x);
  const up = at(IDX.upperLip);
  const low = at(IDX.lowerLip);
  const faceH = Math.hypot(at(IDX.forehead).x - at(IDX.chin).x, (at(IDX.forehead).y - at(IDX.chin).y) / aspect);
  const open = faceH > 0 ? Math.hypot(up.x - low.x, (up.y - low.y) / aspect) / (faceH * 0.25) : 0;
  return {
    angle,
    width,
    leftEye: le,
    rightEye: re,
    nose: at(IDX.nose),
    mouth: mid(up, low),
    forehead: at(IDX.forehead),
    chin: at(IDX.chin),
    mouthOpen: Math.max(0, Math.min(1, open)),
  };
}

export const FACE_FILTERS = ['dog', 'crown', 'shades', 'clown', 'hearts'] as const;
export type FaceFilterId = (typeof FACE_FILTERS)[number];
