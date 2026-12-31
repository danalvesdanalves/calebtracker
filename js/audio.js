// All sound is synthesised with WebAudio — no audio files.
let ctx = null, master = null, noiseBuf = null;

export function audioInit() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.5;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  master.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setVolume(v) { if (master) master.gain.value = v; }
export function setListener(x, y, z, fx, fy, fz) {
  if (!ctx) return;
  const l = ctx.listener;
  if (l.positionX) { l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; }
  else { l.setPosition(x, y, z); l.setOrientation(fx, fy, fz, 0, 1, 0); }
}
// destination node: straight to master for the player's own sounds, a 3-D panner for everything else
function out(pos, ref = 2.5, roll = 1.3) {
  if (!pos) return master;
  const p = ctx.createPanner();
  p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 80;
  if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(pos[0], pos[1], pos[2]);
  p.connect(master); return p;
}
function noise(dest, { t = 0, dur = 0.2, gain = 0.5, type = 'lowpass', f0 = 3000, f1 = 600, q = 0.7, attack = 0.002 }) {
  const n = ctx.currentTime + t, src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; src.loop = true;
  flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f0, n); flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), n + dur);
  g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(gain, n + attack); g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
  src.connect(flt); flt.connect(g); g.connect(dest);
  src.start(n, Math.random()); src.stop(n + dur + 0.02);
}
function tone(dest, { t = 0, dur = 0.15, gain = 0.4, f0 = 200, f1 = 60, type = 'sine', attack = 0.002 }) {
  const n = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + dur);
  g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(gain, n + attack); g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
  o.connect(g); g.connect(dest); o.start(n); o.stop(n + dur + 0.02);
}
const on = () => ctx && ctx.state === 'running';

export const sfx = {
  shot(kind, pos) {
    if (!on()) return;
    const d = out(pos, kind === 'sniper' ? 7 : 4, 1.1), k = pos ? 1.25 : 1;
    if (kind === 'sniper') {
      noise(d, { dur: 0.09, gain: 1.1 * k, type: 'highpass', f0: 1800, f1: 900 });
      noise(d, { dur: 0.5, gain: 0.95 * k, f0: 2600, f1: 180 });
      noise(d, { t: 0.05, dur: 1.2, gain: 0.3 * k, f0: 900, f1: 120 });
      tone(d, { dur: 0.38, gain: 1.0 * k, f0: 150, f1: 34 });
    } else {
      // suppressed: a short, dry snap with very little low end
      noise(d, { dur: 0.035, gain: 0.55 * k, type: 'bandpass', f0: 3600, f1: 2200, q: 1.2 });
      noise(d, { dur: 0.11, gain: 0.42 * k, f0: 2400, f1: 500 });
      tone(d, { dur: 0.06, gain: 0.22 * k, f0: 420, f1: 180, type: 'triangle' });
    }
  },
  step(pos, vol = 1) {
    if (!on()) return;
    const d = out(pos, 1.6, 1.8);
    noise(d, { dur: 0.07, gain: 0.22 * vol, f0: 900 + Math.random() * 500, f1: 180 });
    tone(d, { dur: 0.06, gain: 0.16 * vol, f0: 110, f1: 55 });
  },
  land() { if (on()) { noise(master, { dur: 0.12, gain: 0.3, f0: 700, f1: 120 }); tone(master, { dur: 0.1, gain: 0.3, f0: 90, f1: 40 }); } },
  jump() { if (on()) noise(master, { dur: 0.08, gain: 0.1, f0: 1200, f1: 400 }); },
  casing(pos) { if (on()) { const o = out(pos, 1.2, 1.8); noise(o, { dur: 0.03, gain: 0.12, type: 'bandpass', f0: 5200 + Math.random() * 1800, f1: 4200, q: 9 }); } },
  impact(pos) { if (on()) noise(out(pos, 1.5, 1.6), { dur: 0.06, gain: 0.35, type: 'bandpass', f0: 3200, f1: 1200, q: 2 }); },
  flesh(pos) { if (on()) { const d = out(pos, 2, 1.5); noise(d, { dur: 0.09, gain: 0.4, f0: 1100, f1: 250 }); } },
  hitmark() { if (on()) { tone(master, { dur: 0.05, gain: 0.22, f0: 950, f1: 700, type: 'triangle' }); } },
  dink() { if (on()) { tone(master, { dur: 0.22, gain: 0.34, f0: 2300, f1: 2100, type: 'triangle' }); tone(master, { dur: 0.3, gain: 0.2, f0: 3470, f1: 3300 }); noise(master, { dur: 0.04, gain: 0.3, type: 'highpass', f0: 4000, f1: 3000 }); } },
  kill() { if (on()) { tone(master, { dur: 0.09, gain: 0.3, f0: 660, f1: 660, type: 'triangle' }); tone(master, { t: 0.09, dur: 0.16, gain: 0.3, f0: 990, f1: 990, type: 'triangle' }); } },
  hurt() { if (on()) { noise(master, { dur: 0.16, gain: 0.5, f0: 600, f1: 140 }); tone(master, { dur: 0.14, gain: 0.4, f0: 120, f1: 50 }); } },
  die() { if (on()) { tone(master, { dur: 0.6, gain: 0.4, f0: 220, f1: 40, type: 'sawtooth' }); noise(master, { dur: 0.5, gain: 0.3, f0: 500, f1: 80 }); } },
  swing() { if (on()) noise(master, { dur: 0.16, gain: 0.3, type: 'bandpass', f0: 900, f1: 2600, q: 1.5 }); },
  stab() { if (on()) { noise(master, { dur: 0.08, gain: 0.5, f0: 1400, f1: 300 }); tone(master, { dur: 0.09, gain: 0.35, f0: 160, f1: 70 }); } },
  clank() { if (on()) { tone(master, { dur: 0.12, gain: 0.25, f0: 2900, f1: 2500, type: 'triangle' }); noise(master, { dur: 0.05, gain: 0.3, type: 'highpass', f0: 3000, f1: 2000 }); } },
  wind() { if (on()) noise(master, { dur: 1.3, gain: 0.35, type: 'bandpass', f0: 500, f1: 1800, q: 0.8 }); },
  click() { if (on()) noise(master, { dur: 0.03, gain: 0.25, type: 'bandpass', f0: 3000, f1: 2500, q: 4 }); },
  zoom() { if (on()) noise(master, { dur: 0.05, gain: 0.12, type: 'bandpass', f0: 1500, f1: 2600, q: 3 }); },
  draw() { if (on()) { noise(master, { dur: 0.1, gain: 0.14, f0: 2500, f1: 600 }); noise(master, { t: 0.14, dur: 0.03, gain: 0.2, type: 'bandpass', f0: 2600, f1: 2200, q: 5 }); } },
  bolt() {
    if (!on()) return;
    for (const [t, f] of [[0.28, 2400], [0.5, 1500], [0.86, 1700], [1.05, 2600]]) noise(master, { t, dur: 0.045, gain: 0.26, type: 'bandpass', f0: f, f1: f * 0.8, q: 5 });
    noise(master, { t: 0.5, dur: 0.3, gain: 0.07, f0: 1800, f1: 900 });
  },
  reload(kind) {
    if (!on()) return;
    const seq = kind === 'sniper' ? [[0.4, 1300], [0.55, 900], [1.7, 1100], [1.95, 1600], [2.75, 2300], [3.05, 2600]] : [[0.25, 1700], [0.4, 1100], [1.25, 1400], [1.4, 2000], [1.85, 2600]];
    for (const [t, f] of seq) noise(master, { t, dur: 0.05, gain: 0.26, type: 'bandpass', f0: f, f1: f * 0.75, q: 5 });
  },
  win() { if (on()) [523, 659, 784, 1047].forEach((f, i) => tone(master, { t: i * 0.13, dur: 0.3, gain: 0.3, f0: f, f1: f, type: 'triangle' })); },
  lose() { if (on()) [392, 330, 262].forEach((f, i) => tone(master, { t: i * 0.2, dur: 0.4, gain: 0.3, f0: f, f1: f, type: 'triangle' })); },
};
