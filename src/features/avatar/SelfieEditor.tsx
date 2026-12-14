import { useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n';
import { clampCrop, drawCrop, OUT, renderAvatar, type Crop, type Effect } from './render';

const VIEW = 240; // size of the crop box on screen

interface Props {
  colorIdx: number;
  busy: boolean;
  onSave: (canvas: HTMLCanvasElement, jiggle: boolean) => void;
}

type Source = { img: CanvasImageSource; w: number; h: number };

/** Take or pick a photo, drag and zoom to crop it, choose chibi or plain, optionally jiggle. */
export function SelfieEditor({ colorIdx, busy, onSave }: Props) {
  const { t } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const crop = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const [src, setSrc] = useState<Source | null>(null);
  const [c, setC] = useState<Crop>({ zoom: 1, ox: 0, oy: 0 });
  const [effect, setEffect] = useState<Effect>('chibi');
  const [jiggle, setJiggle] = useState(true);
  const [err, setErr] = useState('');
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const stop = () => {
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
    setLive(false);
  };
  useEffect(() => stop, []);

  async function start() {
    setErr('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 } }, audio: false });
      stream.current = s;
      setLive(true);
      requestAnimationFrame(() => {
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      });
    } catch {
      setErr(t('avatarEditor.noCamera'));
    }
  }

  function snap() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const cv = document.createElement('canvas');
    cv.width = v.videoWidth;
    cv.height = v.videoHeight;
    const ctx = cv.getContext('2d')!;
    ctx.translate(cv.width, 0); // mirror, so the photo looks like the preview
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    stop();
    setSrc({ img: cv, w: cv.width, h: cv.height });
    setC({ zoom: 1, ox: 0, oy: 0 });
  }

  function pick(file: File | undefined) {
    if (!file) return;
    setErr('');
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      // Shrink big phone photos once, so dragging stays smooth.
      const k = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.round(im.naturalWidth * k);
      cv.height = Math.round(im.naturalHeight * k);
      cv.getContext('2d')!.drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      stop();
      setSrc({ img: cv, w: cv.width, h: cv.height });
      setC({ zoom: 1, ox: 0, oy: 0 });
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      setErr(t('avatarEditor.badImage'));
    };
    im.src = url;
  }

  // Redraw the crop box and the result preview whenever something changes.
  useEffect(() => {
    if (!src || !crop.current || !preview.current) return;
    const sq = document.createElement('canvas');
    sq.width = sq.height = OUT;
    drawCrop(sq.getContext('2d')!, src.img, src, c, OUT);
    const cctx = crop.current.getContext('2d')!;
    cctx.clearRect(0, 0, VIEW, VIEW);
    cctx.drawImage(sq, 0, 0, VIEW, VIEW);
    const out = renderAvatar(sq, effect, colorIdx);
    const pctx = preview.current.getContext('2d')!;
    pctx.clearRect(0, 0, 96, 96);
    pctx.drawImage(out, 0, 0, 96, 96);
  }, [src, c, effect, colorIdx]);

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !src) return;
    setC(clampCrop({ ...c, ox: d.ox + (e.clientX - d.x) / VIEW, oy: d.oy + (e.clientY - d.y) / VIEW }, src));
  };

  function save() {
    if (!src) return;
    const sq = document.createElement('canvas');
    sq.width = sq.height = OUT;
    drawCrop(sq.getContext('2d')!, src.img, src, c, OUT);
    onSave(renderAvatar(sq, effect, colorIdx), jiggle);
  }

  const btn = 'rounded-theme border-theme border-primary-soft bg-surface px-3 py-1 text-sm';
  return (
    <div className="space-y-3">
      {!src && !live && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={start}>
            📷 {t('avatarEditor.openCamera')}
          </button>
          <label className={`${btn} cursor-pointer`}>
            🖼 {t('avatarEditor.choosePhoto')}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        </div>
      )}
      {live && (
        <div className="space-y-2">
          <video ref={video} muted playsInline className="w-full max-w-xs rounded-theme" style={{ transform: 'scaleX(-1)' }} />
          <div className="flex gap-2">
            <button type="button" className={btn} onClick={snap}>
              {t('avatarEditor.snap')}
            </button>
            <button type="button" className={btn} onClick={stop}>
              {t('avatarEditor.cancel')}
            </button>
          </div>
        </div>
      )}
      {src && (
        <div className="space-y-3">
          <p className="text-sm text-muted">{t('avatarEditor.cropHint')}</p>
          <div className="flex flex-wrap items-start gap-4">
            <div className="relative touch-none" style={{ width: VIEW, height: VIEW }}>
              <canvas
                ref={crop}
                width={VIEW}
                height={VIEW}
                className="cursor-grab rounded-theme bg-surface"
                aria-label={t('avatarEditor.cropArea')}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { x: e.clientX, y: e.clientY, ox: c.ox, oy: c.oy };
                }}
                onPointerMove={move}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              />
              <div className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.25)]" style={{ clipPath: 'inset(0)' }} />
            </div>
            <div className="space-y-2">
              <p className="text-sm text-muted">{t('avatarEditor.result')}</p>
              <canvas ref={preview} width={96} height={96} className={jiggle ? 'pt-jiggle' : ''} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            {t('avatarEditor.zoom')}
            <input
              type="range"
              min={1}
              max={4}
              step={0.05}
              value={c.zoom}
              onChange={(e) => setC(clampCrop({ ...c, zoom: Number(e.target.value) }, src))}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3 text-sm" role="radiogroup" aria-label={t('avatarEditor.effect')}>
            {(['chibi', 'none'] as Effect[]).map((e) => (
              <label key={e} className="flex items-center gap-1">
                <input type="radio" name="avatar-effect" checked={effect === e} onChange={() => setEffect(e)} />
                {t(e === 'chibi' ? 'avatarEditor.chibi' : 'avatarEditor.plain')}
              </label>
            ))}
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={jiggle} onChange={(e) => setJiggle(e.target.checked)} />
              {t('avatarEditor.jiggle')}
            </label>
          </div>
          <div className="flex gap-2">
            <button type="button" className={`${btn} bg-primary text-white`} disabled={busy} onClick={save}>
              {busy ? t('avatarEditor.saving') : t('avatarEditor.useThis')}
            </button>
            <button type="button" className={btn} disabled={busy} onClick={() => setSrc(null)}>
              {t('avatarEditor.retake')}
            </button>
          </div>
        </div>
      )}
      {err && <p role="alert" className="text-sm text-accent">{err}</p>}
    </div>
  );
}
