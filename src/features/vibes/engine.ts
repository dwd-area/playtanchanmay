import type { VibeDef } from './vibes';

/** Tiny audio engine: one vibe at a time, volume 0..1. Everything runs locally, nothing touches the network. */
export function createEngine() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let stopCurrent: (() => void) | null = null;
  let volume = 0.5;
  let audio: HTMLAudioElement | null = null;

  const ensure = () => {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as any).webkitAudioContext;
      ctx = new Ctor() as AudioContext;
      master = ctx.createGain();
      master.gain.value = volume * 0.4;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return { ctx, master: master! };
  };

  function noise(c: AudioContext, kind: 'white' | 'brown') {
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w;
      else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  function stop() {
    stopCurrent?.();
    stopCurrent = null;
    if (audio) {
      audio.pause();
      audio = null;
    }
  }

  function play(def: VibeDef) {
    stop();
    if (def.src) {
      audio = new Audio(def.src);
      audio.loop = true;
      audio.volume = volume;
      void audio.play().catch(() => {});
      return;
    }
    const { ctx: c, master: out } = ensure();
    const nodes: AudioScheduledSourceNode[] = [];
    const bus = c.createGain();
    bus.connect(out);

    if (def.synth === 'rain') {
      const n = noise(c, 'white');
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 500;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 6000;
      bus.gain.value = 0.35;
      n.connect(hp).connect(lp).connect(bus);
      n.start();
      nodes.push(n);
    } else if (def.synth === 'cafe') {
      const n = noise(c, 'brown');
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 700;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.07;
      const depth = c.createGain();
      depth.gain.value = 0.15;
      bus.gain.value = 0.6;
      lfo.connect(depth).connect(bus.gain);
      n.connect(lp).connect(bus);
      n.start();
      lfo.start();
      nodes.push(n, lfo);
    } else {
      // Soft A-minor pad with a slow tremolo.
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.15;
      const depth = c.createGain();
      depth.gain.value = 0.08;
      bus.gain.value = 0.25;
      lfo.connect(depth).connect(bus.gain);
      for (const f of [110, 220, 261.63, 329.63]) {
        for (const detune of [-6, 6]) {
          const o = c.createOscillator();
          o.type = 'sine';
          o.frequency.value = f;
          o.detune.value = detune;
          const g = c.createGain();
          g.gain.value = 0.15;
          o.connect(g).connect(lp);
          o.start();
          nodes.push(o);
        }
      }
      lp.connect(bus);
      lfo.start();
      nodes.push(lfo);
    }

    stopCurrent = () => {
      nodes.forEach((n) => {
        try {
          n.stop();
        } catch {
          /* already stopped */
        }
      });
      bus.disconnect();
    };
  }

  function setVolume(v: number) {
    volume = Math.max(0, Math.min(1, v));
    if (master && ctx) master.gain.setTargetAtTime(volume * 0.4, ctx.currentTime, 0.05);
    if (audio) audio.volume = volume;
  }

  function dispose() {
    stop();
    void ctx?.close();
    ctx = null;
    master = null;
  }

  return { play, stop, setVolume, dispose };
}
