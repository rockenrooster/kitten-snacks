/**
 * Eating, game and interface sounds (audio bible 5.1, 5.3, 5.4). Every recipe is a function of a
 * variant number, so each baked file differs a little; pitched sounds are authored on C.
 */
import { type Timbre, WORLDS, phrase } from './music.ts';
import { type Buf, biquad, buf, copy, curve, gain, loopWrap, midi, mix, modal, noise, osc, reverb, rng } from './synth.ts';
import { type Recipe, voice } from './voices.ts';

/** `count` short bursts of filtered noise scattered over `span` seconds. */
function grains(out: Buf, count: number, at: number, span: number, fLo: number, fHi: number, q: number, lenLo: number, lenHi: number, amp: number, seed: number): Buf {
  const r = rng(seed);
  for (let k = 0; k < count; k++) {
    const len = lenLo + r() * (lenHi - lenLo);
    const g = buf(len + 0.01);
    noise(g, { dur: len, amp: (t) => Math.exp((-t / len) * 4), seed: seed * 17 + k });
    mix(out, biquad(g, 'bp', fLo + r() * (fHi - fLo), q), amp * (0.5 + 0.5 * r()), at + r() * span);
  }
  return out;
}
/** Noise through a band-pass that slides from f0 to f1. */
function sweep(len: number, f0: number, f1: number, q: number, attack: number, seed: number): Buf {
  const x = buf(len);
  noise(x, { dur: len, amp: curve([[0, 0], [attack, 1], [len, 0]], 2), seed });
  return biquad(x, 'bp', (t) => f0 + (f1 - f0) * (t / len), q);
}
const blip = (out: Buf, f0: number, f1: number, len: number, at = 0, amp = 1) =>
  osc(out, { freq: (t) => f1 + (f0 - f1) * Math.exp((-t / len) * 5), start: at, dur: len, amp: (t) => amp * Math.min(1, t / 0.004) * Math.exp((-t / len) * 4) });
const bell = (out: Buf, note: number, at: number, amp = 1) => modal(out, midi(note), [[1, 1, 0.35], [2.76, 0.4, 0.2], [5.4, 0.2, 0.1], [8.9, 0.07, 0.05]], at, amp * 0.5);
const timbreOf = (variant: number): Timbre => WORLDS[variant % WORLDS.length].timbre;

const eat: Record<string, (seed: number) => Buf> = {
  frosting: (s) => { const o = buf(0.14); mix(o, sweep(0.09, 1800, 600, 3, 0.008, s), 1.4); blip(o, 220, 140, 0.04, 0.01, 0.5); return o; },
  jelly: (s) => { const o = buf(0.16); const k = 1 + (rng(s)() - 0.5) * 0.2;
    osc(o, { freq: curve([[0, 320 * k], [0.04, 520 * k], [0.12, 380 * k]]), dur: 0.12, amp: curve([[0, 0], [0.006, 0.8], [0.12, 0]], 2) });
    mix(o, sweep(0.05, 1300, 1000, 2, 0.004, s), 0.7, 0.005); return o; },
  sponge: (s) => { const o = buf(0.13); grains(o, 5 + (s % 3), 0, 0.08, 2500, 4000, 1.5, 0.003, 0.008, 0.9, s); blip(o, 190, 170, 0.02, 0, 0.35); return o; },
  glaze: (s) => { const o = buf(0.15); const t = buf(0.01); noise(t, { dur: 0.006, amp: (x) => Math.exp(-x * 500), seed: s }); mix(o, biquad(t, 'hp', 3000, 0.7), 1);
    grains(o, 4, 0.004, 0.05, 1500, 3000, 2, 0.004, 0.009, 0.8, s + 1); mix(o, sweep(0.06, 2000, 900, 2.5, 0.006, s + 2), 0.7, 0.03); return o; },
  crust: (s) => { const o = buf(0.15); const t = buf(0.01); noise(t, { dur: 0.004, amp: (x) => Math.exp(-x * 700), seed: s }); mix(o, biquad(t, 'hp', 2500, 0.7), 1);
    grains(o, 8 + (s % 3), 0.002, 0.09, 2000, 5000, 2.2, 0.002, 0.006, 1, s + 1); blip(o, 720, 680, 0.03, 0, 0.18); return o; },
  chocolate: (s) => { const o = buf(0.09); const c = buf(0.01); noise(c, { dur: 0.002, seed: s }); mix(o, biquad(c, 'bp', 2200 * (1 + (rng(s)() - 0.5) * 0.15), 6), 2.2); blip(o, 420, 300, 0.03, 0.002, 0.7); return o; },
  cream: (s) => { const o = buf(0.14); const p = buf(0.12); noise(p, { dur: 0.1, amp: curve([[0, 0], [0.02, 1], [0.1, 0]], 2), seed: s }); const h = copy(p);
    mix(o, biquad(p, 'lp', 1200, 0.7), 1.2); mix(o, biquad(h, 'hp', 6000, 0.7), 0.13); return o; },
  candy: (s) => { const o = buf(0.14); const k = 1 + (rng(s)() - 0.5) * 0.12; modal(o, 2600 * k, [[1, 1, 0.02], [1.58, 0.7, 0.016]], 0, 0.6);
    const c = buf(0.01); noise(c, { dur: 0.002, seed: s }); mix(o, biquad(c, 'hp', 4000, 0.7), 0.9); grains(o, 1, 0.01, 0.02, 3000, 4500, 3, 0.004, 0.006, 0.5, s + 4); return o; },
};

function munchBed(): Buf {
  const len = 2.0;
  const o = buf(len + 0.2);
  grains(o, 50, 0, len, 800, 4000, 1.6, 0.004, 0.012, 1, 41);
  grains(o, 30, 0, len, 2000, 5000, 2.2, 0.002, 0.006, 0.7, 42);
  return loopWrap(o, len);
}
function whoosh(len: number, f0: number, f1: number, seed: number): Buf { return sweep(len, f0, f1, 1.4, len * 0.45, seed); }

export const SFX: Recipe[] = [
  ...Object.keys(eat).map((k): Recipe => ({ id: `sfx.eat.${k}`, count: 6, bus: 'sfx', db: k === 'cream' ? -27 : k === 'chocolate' ? -22 : -24, poly: 3, gapMs: 35, ceiling: -9, render: (v) => eat[k](v * 13 + 3) })),
  { id: 'sfx.nom', count: 6, bus: 'sfx', db: -30, poly: 2, gapMs: 60,
    render: (v) => { const x = voice({ len: 0.055, f0: [[0, 560 + v * 30], [1, 480 + v * 20]], vowels: [[0, 'a'], [1, 'm']], attack: 0.008, release: 0.025, seed: 50 + v }); return biquad(x, 'lp', (t) => 2000 - t * 27000, 0.8); } },
  { id: 'sfx.munch.bed', count: 1, bus: 'sfx', db: -26, loop: true, render: munchBed },
  { id: 'sfx.pop', count: 1, bus: 'sfx', db: -22, pitched: 84, poly: 4, gapMs: 25,
    render: () => { const o = buf(0.12); const f = midi(84); osc(o, { freq: (t) => f * (0.8 + 0.2 * Math.min(1, t / 0.015)), dur: 0.1, amp: (t) => Math.min(1, t / 0.003) * Math.exp(-t * 45) });
      osc(o, { freq: f * 2, dur: 0.06, amp: (t) => 0.2 * Math.exp(-t * 70) }); return o; } },

  // ---- game ----
  { id: 'sfx.basket.pick', count: 3, bus: 'sfx', db: -20, render: (v) => { const o = buf(0.14); blip(o, 520, 440, 0.06); grains(o, 4, 0.01, 0.06, 1200, 1900, 3, 0.006, 0.012, 0.5, 60 + v); return o; } },
  { id: 'sfx.basket.land', count: 3, bus: 'sfx', db: -20,
    render: (v) => { const o = buf(0.2); for (const [h, a] of [[1, 1], [2, 0.5], [3, 0.3]] as const) blip(o, 160 * h, 90 * h, 0.08, 0, a);
      mix(o, biquad(sweep(0.05, 860, 980, 8, 0.01, 70 + v), 'bp', (t) => 900 + 60 * Math.sin(t * 200), 8), 0.5, 0.02);
      const p = buf(0.07); noise(p, { dur: 0.06, amp: (t) => Math.exp(-t * 60), seed: 71 + v }); mix(o, biquad(p, 'lp', 900, 0.7), 0.5); return o; } },
  { id: 'sfx.tumble', count: 3, bus: 'sfx', db: -24, render: (v) => { const o = buf(0.3); for (let k = 0; k < 3; k++) { blip(o, 150 - k * 12, 90, 0.045, k * (0.07 + v * 0.008), 0.9 - k * 0.2); blip(o, 300, 190, 0.03, k * 0.07, 0.25); } return o; } },
  // two small soft heads: a hollow little knock (C5 falling to G4) with a felt thump, then a springy "oink" up and back
  // (E4 -> C#5 -> A4): "bo-ink". Louder since 2026-11-27 (the owner missed the bonks in a busy board).
  { id: 'sfx.bonk', count: 3, bus: 'sfx', db: -16, poly: 2, gapMs: 300, render: (v) => { const o = buf(0.24); const k = 1 + (v - 1) * 0.07;
    blip(o, 523 * k, 392 * k, 0.07, 0, 1); blip(o, 1046 * k, 784 * k, 0.03, 0, 0.22);
    const th = buf(0.03); noise(th, { dur: 0.02, amp: (t) => Math.exp(-t * 220), seed: 90 + v }); mix(o, biquad(th, 'lp', 900, 0.7), 0.5);
    osc(o, { freq: curve([[0, 330 * k], [0.05, 560 * k], [0.15, 440 * k]]), start: 0.055, dur: 0.15, amp: curve([[0, 0], [0.012, 0.6], [0.15, 0]], 2) });
    osc(o, { freq: curve([[0, 660 * k], [0.05, 1120 * k], [0.15, 880 * k]]), start: 0.055, dur: 0.15, amp: curve([[0, 0], [0.012, 0.2], [0.15, 0]], 2) });
    return o; } },
  { id: 'sfx.pounce', count: 3, bus: 'sfx', db: -30, render: (v) => whoosh(0.07, 1000, 3000 + v * 200, 80 + v) },
  { id: 'sfx.full', count: 1, bus: 'sfx', db: -24, pitched: 67, render: () => { const o = buf(0.4); modal(o, midi(67), [[1, 1, 0.14], [4, 0.3, 0.05], [10, 0.1, 0.02]], 0, 0.7); return o; } },
  { id: 'sfx.basket.full', count: 5, bus: 'sfx', db: -18, pitched: 72,
    render: (v) => { const o = phrase(timbreOf(v), [[0, 0, 0.8], [4, 0.085, 0.85], [7, 0.17, 0.95], [12, 0.3, 0.4], [16, 0.36, 0.3]], 1.0); return o; } },
  { id: 'sfx.basket.leave', count: 2, bus: 'sfx', db: -24, render: (v) => { const o = buf(0.7); mix(o, whoosh(0.18, 600, 2400, 90 + v), 1); bell(o, 79 + v * 5, 0.1, 0.5); return o; } },
  { id: 'sfx.wait', count: 1, bus: 'sfx', db: -22, pitched: 69,
    render: () => { const o = buf(0.5); for (const [n, at] of [[69, 0], [67, 0.14]] as const) { osc(o, { freq: midi(n), start: at, dur: 0.2, amp: curve([[0, 0], [0.015, 0.6], [0.2, 0]], 2) }); osc(o, { type: 'tri', freq: midi(n), start: at, dur: 0.2, amp: curve([[0, 0], [0.015, 0.3], [0.2, 0]], 2) }); } return o; } },
  { id: 'sfx.warn', count: 1, bus: 'sfx', db: -22, render: () => { const o = buf(0.3); for (const at of [0, 0.11]) modal(o, 880, [[1, 1, 0.03], [2.7, 0.4, 0.015]], at, 0.8); return o; } },
  { id: 'sfx.jam', count: 1, bus: 'sfx', db: -20, pitched: 60,
    render: () => { const o = buf(1.6); [67, 64, 60].forEach((n, i) => { for (const c of [-6, 6]) osc(o, { type: 'tri', freq: midi(n) * 2 ** (c / 1200), start: i * 0.26, dur: 0.7, amp: curve([[0, 0], [0.06, 0.4], [0.7, 0]], 2) }); }); return reverb(biquad(o, 'lp', 1500, 0.7), 0.3, 1, 0.5); } },
  { id: 'sfx.win', count: 5, bus: 'sfx', db: -14, pitched: 72, ceiling: -2,
    render: (v) => { const t = timbreOf(v); const s = 0.14;
      const run: [number, number, number?][] = [[0, 0], [4, s], [7, 2 * s], [12, 3 * s], [5, 4.5 * s], [9, 5.5 * s], [12, 6.5 * s], [7, 8 * s], [11, 9 * s], [14, 10 * s], [12, 11.6 * s, 1], [16, 11.6 * s, 0.8], [19, 11.6 * s, 0.8], [24, 12.6 * s, 0.6]];
      const o = phrase(t, run, 1.6, 0.28); for (const [n, at] of [[96, 11.6 * s], [100, 12.2 * s], [103, 12.8 * s]] as const) bell(o, n, at, 0.35); return o; } },
  { id: 'sfx.level.start', count: 5, bus: 'sfx', db: -20, pitched: 72, render: (v) => phrase(timbreOf(v), [[0, 0, 0.7], [4, 0.075, 0.8], [7, 0.15, 0.9]], 0.8) },
  { id: 'sfx.shimmer', count: 1, bus: 'sfx', db: -20, pitched: 72,
    render: () => { const notes: [number, number, number][] = []; [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26].forEach((n, i) => notes.push([n, i * 0.062, 0.5 + i * 0.03])); const o = phrase('glock', notes, 1.0, 0.3); mix(o, whoosh(0.8, 3000, 7000, 99), 0.12); return o; } },
  { id: 'sfx.confetti', count: 5, bus: 'sfx', db: -24, render: (v) => { const o = buf(0.12); blip(o, 300 + v * 30, 900 + v * 60, 0.02); const p = buf(0.03); noise(p, { dur: 0.02, amp: (t) => Math.exp(-t * 200), seed: 110 + v }); mix(o, biquad(p, 'bp', 1800, 1), 0.7); return o; } },
  { id: 'sfx.reveal', count: 3, bus: 'sfx', db: -30, render: (v) => { const o = buf(0.25); modal(o, 3100 + v * 240, [[1, 1, 0.05], [1.52, 0.6, 0.035]], 0, 0.5); return o; } },
  { id: 'sfx.peek', count: 1, bus: 'sfx', db: -26, render: () => { const o = buf(0.12); osc(o, { freq: (t) => 600 + 2500 * t, dur: 0.08, amp: curve([[0, 0], [0.01, 0.7], [0.08, 0]], 2) }); return o; } },
  { id: 'sfx.booster.rewind', count: 1, bus: 'sfx', db: -20, render: () => { const o = buf(0.32); mix(o, sweep(0.3, 500, 3000, 2, 0.03, 120), 1); osc(o, { type: 'saw', freq: (t) => 200 + 1400 * t, dur: 0.3, amp: (t) => 0.12 * (1 - t / 0.3) }); return biquad(o.reverse(), 'lp', 5000, 0.7); } },
  { id: 'sfx.booster.cushion', count: 1, bus: 'sfx', db: -20, render: () => { const o = buf(0.32); mix(o, eat.cream(130), 1.2); osc(o, { freq: curve([[0, 200], [0.08, 320], [0.22, 240]]), start: 0.03, dur: 0.22, amp: curve([[0, 0], [0.01, 0.6], [0.22, 0]], 2) }); return o; } },
  { id: 'sfx.booster.whistle', count: 1, bus: 'sfx', db: -18, pitched: 91,
    render: () => { const o = buf(0.9); for (const [n, at] of [[91, 0], [96, 0.16]] as const) { osc(o, { freq: (t) => midi(n) * (1 + 0.006 * Math.sin(t * 38)), start: at, dur: 0.15, amp: curve([[0, 0], [0.012, 0.6], [0.13, 0.5], [0.15, 0]]) }); const b = buf(0.16); noise(b, { dur: 0.15, amp: 0.4, seed: 140 + n }); mix(o, biquad(b, 'bp', midi(n), 10), 0.5, at); } bell(o, 103, 0.3, 0.3); bell(o, 108, 0.36, 0.25); return o; } },
  { id: 'sfx.treat', count: 1, bus: 'sfx', db: -22, pitched: 84, render: () => { const o = buf(0.35); modal(o, midi(84), [[1, 1, 0.08], [2.76, 0.4, 0.05], [5.4, 0.2, 0.03]], 0, 0.7); return o; } },
  { id: 'sfx.unlock', count: 1, bus: 'sfx', db: -16, pitched: 72,
    render: () => { const o = phrase('glock', [[0, 0], [4, 0.1], [7, 0.2], [12, 0.3, 1], [7, 0.5, 0.6], [16, 0.5, 0.8], [19, 0.5, 0.7], [24, 0.7, 0.6]], 1.5, 0.3); return o; } },

  // ---- interface ----
  { id: 'ui.tap', count: 1, bus: 'ui', db: -22, render: () => blip(buf(0.08), 520, 440, 0.06) },
  { id: 'ui.back', count: 1, bus: 'ui', db: -22, render: () => blip(buf(0.08), 440, 350, 0.06) },
  { id: 'ui.toggle.on', count: 1, bus: 'ui', db: -22, render: () => { const o = buf(0.3); bell(o, 76, 0, 0.7); bell(o, 81, 0.045, 0.8); return o; } },
  { id: 'ui.toggle.off', count: 1, bus: 'ui', db: -22, render: () => { const o = buf(0.3); bell(o, 81, 0, 0.7); bell(o, 76, 0.045, 0.8); return o; } },
  { id: 'ui.open', count: 1, bus: 'ui', db: -24, render: () => { const o = buf(0.24); mix(o, whoosh(0.18, 400, 1600, 150), 1); blip(o, 500, 700, 0.03, 0.15, 0.4); return o; } },
  { id: 'ui.close', count: 1, bus: 'ui', db: -24, render: () => { const o = buf(0.24); mix(o, whoosh(0.18, 1600, 400, 151), 1); return o; } },
  { id: 'ui.slider', count: 1, bus: 'ui', db: -28, render: () => { const o = buf(0.02); const c = buf(0.01); noise(c, { dur: 0.003, seed: 160 }); mix(o, biquad(c, 'bp', 2400, 3), 1); return o; } },
  { id: 'ui.locked', count: 1, bus: 'ui', db: -22, render: () => { const o = buf(0.12); osc(o, { type: 'tri', freq: (t) => 210 - 300 * t, dur: 0.08, amp: (t) => Math.exp(-t * 30) }); osc(o, { type: 'tri', freq: 420, dur: 0.05, amp: (t) => 0.3 * Math.exp(-t * 50) }); return biquad(o, 'lp', 1200, 0.7); } },
  ...[84, 88, 91].map((n, i): Recipe => ({ id: `ui.star.${i + 1}`, count: 1, bus: 'ui', db: -18, render: () => { const o = buf(0.7); bell(o, n, 0, 1); bell(o, n + 12, 0.03, 0.3); return reverb(o, 0.2, 0.8, 0.4); } })),
  { id: 'ui.gift', count: 1, bus: 'ui', db: -18, render: () => phrase('glock', [[12, 0, 0.7], [16, 0.07, 0.8], [19, 0.14, 0.9], [24, 0.21, 1], [28, 0.3, 0.5]], 1.0, 0.3) },
  // The Playroom's newer things (owner, 2026-11-28: "proper sounds for the new toys").
  // The wind-up mouse batted: a rubber squeaker, a reedy chirp that swoops up and falls, air hissing through the reed.
  { id: 'sfx.mouse.squeak', count: 3, bus: 'sfx', db: -24, gapMs: 120, render: (v) => {
    const len = 0.19 + v * 0.03;
    const o = buf(len + 0.03);
    const f0 = 1500 + v * 170;
    const freq = curve([[0, f0 * 0.78], [0.028, f0 * 1.36], [0.08, f0 * 1.26], [len, f0 * 0.88]], 1.4);
    osc(o, { type: 'pulse', duty: 0.3, freq, dur: len, amp: curve([[0, 0], [0.01, 0.9], [len * 0.6, 0.7], [len, 0]], 1.5) });
    const air = buf(len + 0.03);
    noise(air, { dur: len, amp: curve([[0, 0], [0.01, 0.5], [len, 0]]), seed: 70 + v });
    mix(o, biquad(air, 'bp', freq, 4), 0.35);
    // the rubber: a nasal ring and no harsh top
    return biquad(biquad(o, 'peak', 2600, 1.2, 6), 'lp', 5200, 0.7);
  } },
  // Winding it: a ratchet, click by click, a little quicker as the spring tightens, over a faint rising whine.
  { id: 'sfx.mouse.wind', count: 2, bus: 'sfx', db: -26, render: (v) => {
    const o = buf(0.64);
    const r = rng(80 + v);
    let t = 0;
    for (let k = 0; k < 8; k++) {
      const c = buf(0.03);
      noise(c, { dur: 0.004, amp: (x) => Math.exp(-x * 900), seed: 81 + v * 13 + k });
      mix(o, biquad(c, 'bp', 3200 + r() * 600, 4), 1, t);
      modal(o, 4200 + r() * 300, [[1, 0.12, 0.012], [2.3, 0.05, 0.008]], t, 1);
      t += 0.075 - k * 0.004;
    }
    osc(o, { freq: curve([[0, 520], [0.56, 760]]), dur: 0.58, amp: curve([[0, 0], [0.1, 0.05], [0.5, 0.06], [0.58, 0]]) });
    return o;
  } },
  // The bell collar: a little jingle bell, two or three quick taps of a thin brass shell and the pellet inside.
  { id: 'sfx.bell.jingle', count: 4, bus: 'sfx', db: -27, gapMs: 90, render: (v) => {
    const o = buf(0.46);
    const r = rng(90 + v);
    const f = 2900 + v * 160;
    const taps = 2 + (v % 2);
    let at = 0;
    for (let k = 0; k < taps; k++) {
      modal(o, f * (1 + (r() - 0.5) * 0.04), [[1, 1, 0.09], [1.47, 0.6, 0.07], [2.09, 0.4, 0.05], [2.95, 0.25, 0.035]], at, k ? 0.6 : 1, 0.001);
      const c = buf(0.02);
      noise(c, { dur: 0.006, amp: (x) => Math.exp(-x * 600), seed: 91 + v * 7 + k });
      mix(o, biquad(c, 'hp', 5000, 0.7), 0.4, at);
      at += 0.035 + r() * 0.03;
    }
    return o;
  } },
  // The music box's lullaby (docs/13 phase 3): an original little waltz plucked on a steel comb, eight bars in C at 104,
  // the bass on the first beat and a soft inner note on the second, slowing as the spring runs down in the last two
  // bars, a last twinkle on top; about 15 s with its ring.
  { id: 'sfx.musicbox', count: 1, bus: 'sfx', db: -21, poly: 1, gapMs: 500, render: () => {
    const beat = 60 / 104;
    const tine = (o: Buf, n: number, at: number, a: number) => {
      modal(o, midi(n), [[1, 1, 1.1], [2, 0.1, 0.3], [5.95, 0.2, 0.1], [9.1, 0.06, 0.05]], at, a, 0.0015);
      const c = buf(0.01);
      noise(c, { dur: 0.003, amp: (x) => Math.exp(-x * 900), seed: n * 7 + Math.round(at * 100) });
      mix(o, biquad(c, 'hp', 6000, 0.7), 0.05 * a, at);
    };
    const MEL = [[79, 84, 88], [86, 0, 84], [81, 84, 89], [88, 0, 0], [88, 86, 84], [83, 0, 79], [81, 83, 86], [84, 0, 0]];
    const BASS = [72, 67, 65, 72, 69, 64, 65, 60];
    const MID = [76, 74, 72, 79, 76, 71, 69, 76];
    const o = buf(18);
    const r = rng(77);
    let t = 0.05;
    for (let bar = 0; bar < 8; bar++) {
      const slow = bar === 6 ? 1.1 : bar === 7 ? 1.3 : 1;
      for (let b = 0; b < 3; b++) {
        const at = t + (r() - 0.5) * 0.012;
        const m = MEL[bar][b];
        if (m) tine(o, m, at, 0.85 + r() * 0.15);
        if (b === 0) tine(o, BASS[bar], at + 0.004, 0.6);
        if (b === 1) tine(o, MID[bar], at + 0.006, 0.32);
        if (bar === 6 && b === 2) tine(o, 67, at + 0.004, 0.45);
        t += beat * slow;
      }
    }
    tine(o, 96, t - beat * 1.2, 0.3);
    return reverb(o, 0.22, 0.8, 0.5);
  } },
];

export { gain };
