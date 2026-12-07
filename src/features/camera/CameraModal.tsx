import { useEffect, useRef, useState } from 'react';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { Modal } from '@/components/common/Modal';
import { useT } from '@/i18n';
import { fitWithin } from '../gallery/image';
import { FACE_FILTERS, type FaceAnchors, type FaceFilterId } from './face';
import { closeFaceLandmarker, detectFaces, loadFaceLandmarker } from './faceDetector';
import { FILTERS, getFilter } from './filters';
import { renderFrame, type RenderOpts } from './render';
import { FRAMES, STICKER_EMOJI, addSticker, hitSticker, moveSticker, removeSticker, resizeSticker, rotateSticker, type FrameId, type Sticker } from './stickers';

const PREVIEW_SIDE = 640;
const CAPTURE_SIDE = 1600;
type Status = 'starting' | 'live' | 'denied' | 'unsupported' | 'error';
type Tab = 'filters' | 'face' | 'stickers' | 'frames';

const chip = (on: boolean) => `shrink-0 rounded-theme border-theme px-3 py-1.5 text-sm ${on ? 'border-primary bg-primary text-white' : 'border-primary-soft bg-surface-2'}`;

interface Props {
  onClose: () => void;
  /** Called with the finished JPEG. The gallery uploads it like any other photo. */
  onUse: (file: File) => void;
}

/** Live camera with colour filters, face filters, stickers and frames. Everything is drawn in the browser; nothing leaves the device until "Use photo". */
export default function CameraModal({ onClose, onUse }: Props) {
  const { t, tDyn } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const landmarker = useRef<FaceLandmarker | null>(null);
  const faces = useRef<FaceAnchors[]>([]);
  const drag = useRef<number | null>(null);
  const nextUid = useRef(1);
  const fallbackInput = useRef<HTMLInputElement>(null);

  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [status, setStatus] = useState<Status>('starting');
  const [tab, setTab] = useState<Tab>('filters');
  const [filterId, setFilterId] = useState('none');
  const [faceFx, setFaceFx] = useState<FaceFilterId | null>(null);
  const [faceStatus, setFaceStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [frame, setFrame] = useState<FrameId>('none');
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  // No camera (or no permission)? A picture picked from the device goes through the same filters.
  const [picked, setPicked] = useState<HTMLImageElement | null>(null);
  const pickInput = useRef<HTMLInputElement>(null);
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);

  const mirror = facing === 'user' && !picked;
  // The draw loop reads the latest settings from here, so it does not restart on every change.
  const opts = useRef<RenderOpts>(null as never);
  opts.current = { filter: getFilter(filterId), faceFx, faces: [], stickers, frame, mirror, date: new Date(), selected };

  const stopStream = () => {
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  };

  // Camera on/off. Changing `facing` flips between the front and back camera.
  useEffect(() => {
    let cancelled = false;
    setStatus('starting');
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setStatus('unsupported');
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
        if (cancelled) {
          s.getTracks().forEach((tr) => tr.stop());
          return;
        }
        stream.current = s;
        const v = video.current!;
        v.srcObject = s;
        await v.play();
        if (!cancelled) setStatus('live');
      } catch (e) {
        if (!cancelled) setStatus((e as DOMException)?.name === 'NotAllowedError' ? 'denied' : 'error');
      }
    })();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facing]);

  // Everything is released when the window closes: camera light off, model freed (its files stay in the browser cache).
  useEffect(
    () => () => {
      landmarker.current = null;
      closeFaceLandmarker();
    },
    [],
  );
  useEffect(() => () => void (shot && URL.revokeObjectURL(shot.url)), [shot]);

  // Load face tracking only when a face filter is picked.
  useEffect(() => {
    if (!faceFx || landmarker.current) return;
    let alive = true;
    setFaceStatus('loading');
    loadFaceLandmarker()
      .then((l) => {
        landmarker.current = l;
        if (alive) setFaceStatus('ready');
      })
      .catch(() => alive && setFaceStatus('error'));
    return () => {
      alive = false;
    };
  }, [faceFx]);

  // Draw loop.
  useEffect(() => {
    if ((status !== 'live' && !picked) || shot) return;
    let raf = 0;
    let lastDetect = 0;
    const loop = (ts: number) => {
      const v: HTMLVideoElement | HTMLImageElement | null = picked ?? video.current;
      const c = canvas.current;
      const vw = v instanceof HTMLVideoElement ? v.videoWidth : (v?.naturalWidth ?? 0);
      const vh = v instanceof HTMLVideoElement ? v.videoHeight : (v?.naturalHeight ?? 0);
      if (v && c && vw > 0) {
        const { w, h } = fitWithin(vw, vh, PREVIEW_SIDE);
        if (c.width !== w || c.height !== h) {
          c.width = w;
          c.height = h;
        }
        const o = opts.current;
        if (o.faceFx && landmarker.current) {
          if (ts - lastDetect > 60) {
            lastDetect = ts;
            try {
              faces.current = detectFaces(landmarker.current, v, o.mirror);
            } catch {
              faces.current = [];
            }
          }
        } else faces.current = [];
        renderFrame(c.getContext('2d', { willReadFrequently: true })!, v, { ...o, faces: faces.current });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [status, shot, picked]);

  function snap() {
    const v: HTMLVideoElement | HTMLImageElement | null = picked ?? video.current;
    const vw = v instanceof HTMLVideoElement ? v.videoWidth : (v?.naturalWidth ?? 0);
    const vh = v instanceof HTMLVideoElement ? v.videoHeight : (v?.naturalHeight ?? 0);
    if (!v || vw === 0) return;
    const { w, h } = fitWithin(vw, vh, CAPTURE_SIDE);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    renderFrame(c.getContext('2d')!, v, { ...opts.current, faces: faces.current, selected: null, date: new Date() });
    c.toBlob((b) => b && setShot({ blob: b, url: URL.createObjectURL(b) }), 'image/jpeg', 0.9);
  }

  function pickPhoto(file: File) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setPicked(img);
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }
  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.src)), [picked]);

  const makeFile = (blob: Blob) => new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
  function use() {
    if (!shot) return;
    onUse(makeFile(shot.blob));
    onClose();
  }
  function saveToDevice() {
    if (!shot) return;
    const a = document.createElement('a');
    a.href = shot.url;
    a.download = makeFile(shot.blob).name;
    a.click();
  }

  // Drag stickers on the live picture.
  const frac = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget;
    const p = frac(e);
    const hit = hitSticker(stickers, p.x, p.y, c.width, c.height);
    setSelected(hit ? hit.uid : null);
    drag.current = hit ? hit.uid : null;
    if (hit) c.setPointerCapture(e.pointerId);
  }
  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (drag.current === null) return;
    const p = frac(e);
    setStickers((l) => moveSticker(l, drag.current!, p.x, p.y));
  }
  const sel = selected;
  const live = status === 'live' || !!picked;
  const failed = !picked && (status === 'denied' || status === 'unsupported' || status === 'error');

  return (
    <Modal title={t('camera.title')} onClose={onClose}>
      {/* The camera feed itself is never shown directly: it is drawn on the canvas below with the effects. */}
      <video ref={video} playsInline muted className="pointer-events-none absolute h-px w-px opacity-0" />

      {failed && (
        <div className="space-y-3 text-sm" role="alert">
          <p>{t(`camera.err_${status}`)}</p>
          <input
            ref={fallbackInput}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) {
                onUse(f);
                onClose();
              }
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button className="rounded-theme bg-primary px-4 py-2 text-white" onClick={() => pickInput.current?.click()}>
              🖼 {t('camera.tryPhoto')}
            </button>
            <button className={chip(false)} onClick={() => fallbackInput.current?.click()}>
              📷 {t('camera.fallback')}
            </button>
          </div>
          <input
            ref={pickInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) pickPhoto(f);
            }}
          />
        </div>
      )}

      {status === 'starting' && <p className="text-sm text-muted" role="status">{t('camera.starting')}</p>}

      {live && (
        <div className="space-y-3">
          <div className="relative">
            {shot ? (
              <img src={shot.url} alt={t('camera.preview')} className="mx-auto max-h-[55vh] w-auto max-w-full rounded-theme" />
            ) : (
              <canvas
                ref={canvas}
                className="mx-auto max-h-[55vh] w-auto max-w-full touch-none rounded-theme bg-black"
                aria-label={t('camera.live')}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              />
            )}
          </div>

          {shot ? (
            <div className="flex flex-wrap justify-center gap-2">
              <button className="rounded-theme bg-primary px-4 py-2 text-white" onClick={use}>
                ✔ {t('camera.use')}
              </button>
              <button className={chip(false)} onClick={() => setShot(null)}>
                ↺ {t('camera.retake')}
              </button>
              <button className={chip(false)} onClick={saveToDevice}>
                ⬇ {t('camera.save')}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-center gap-3">
                {picked ? (
                  <button className={chip(false)} onClick={() => setPicked(null)}>
                    ✕ {t('camera.otherPhoto')}
                  </button>
                ) : (
                  <button className={chip(false)} onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} aria-label={t('camera.flip')}>
                    🔄 {t('camera.flip')}
                  </button>
                )}
                <button className="h-14 w-14 rounded-full border-4 border-white bg-primary shadow-theme" onClick={snap} aria-label={t('camera.snap')} />
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
                {(['filters', 'face', 'stickers', 'frames'] as Tab[]).map((k) => (
                  <button key={k} role="tab" aria-selected={tab === k} className={chip(tab === k)} onClick={() => setTab(k)}>
                    {t(`camera.tab_${k}`)}
                  </button>
                ))}
              </div>

              {tab === 'filters' && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {FILTERS.map((f) => (
                    <button key={f.id} className={chip(filterId === f.id)} onClick={() => setFilterId(f.id)}>
                      {tDyn(`camera.filter_${f.id}`)}
                    </button>
                  ))}
                </div>
              )}

              {tab === 'face' && (
                <div className="space-y-1">
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    <button className={chip(faceFx === null)} onClick={() => setFaceFx(null)}>
                      {t('camera.face_none')}
                    </button>
                    {FACE_FILTERS.map((f) => (
                      <button key={f} className={chip(faceFx === f)} onClick={() => setFaceFx(f)}>
                        {t(`camera.face_${f}`)}
                      </button>
                    ))}
                  </div>
                  {faceFx && faceStatus === 'loading' && <p className="text-xs text-muted" role="status">{t('camera.faceLoading')}</p>}
                  {faceFx && faceStatus === 'error' && <p className="text-xs text-red-600" role="alert">{t('camera.faceError')}</p>}
                  {faceFx && faceStatus === 'ready' && faces.current.length === 0 && <p className="text-xs text-muted">{t('camera.faceHint')}</p>}
                </div>
              )}

              {tab === 'stickers' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1">
                    {STICKER_EMOJI.map((em) => (
                      <button
                        key={em}
                        className="rounded-theme bg-surface-2 px-2 py-1 text-2xl"
                        aria-label={em}
                        onClick={() => {
                          const uid = nextUid.current++;
                          setStickers((l) => addSticker(l, em, uid));
                          setSelected(uid);
                        }}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted">{t('camera.stickerHint')}</p>
                  {sel !== null && stickers.some((s) => s.uid === sel) && (
                    <div className="flex flex-wrap gap-2">
                      <button className={chip(false)} onClick={() => setStickers((l) => resizeSticker(l, sel, 1.2))}>＋ {t('camera.bigger')}</button>
                      <button className={chip(false)} onClick={() => setStickers((l) => resizeSticker(l, sel, 1 / 1.2))}>－ {t('camera.smaller')}</button>
                      <button className={chip(false)} onClick={() => setStickers((l) => rotateSticker(l, sel, -0.26))}>⟲</button>
                      <button className={chip(false)} onClick={() => setStickers((l) => rotateSticker(l, sel, 0.26))}>⟳</button>
                      <button
                        className={chip(false)}
                        onClick={() => {
                          setStickers((l) => removeSticker(l, sel));
                          setSelected(null);
                        }}
                      >
                        🗑 {t('camera.remove')}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {tab === 'frames' && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {FRAMES.map((f) => (
                    <button key={f} className={chip(frame === f)} onClick={() => setFrame(f)}>
                      {t(`camera.frame_${f}`)}
                    </button>
                  ))}
                </div>
              )}
              <p className="text-xs text-muted">{t('camera.privacy')}</p>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
