/**
 * Kitten and Mama voices (audio bible section 4): a tiny source-and-filter voice. A buzzing source
 * at the pitch of the mew goes through three moving band-pass filters (the formants of a very short
 * vocal tract), with breath, jitter and a mouth that closes at the end.
 *
 * TOY = true switches every voice to the fallback of the audio bible 4.3: sine and triangle
 * chirps with the same pitch shapes and only a hint of formant (a squeaky plush kitten).
 */
import { type Buf, type Fn, SR, biquad, buf, copy, curve, gain, loopWrap, mix, noise, osc, reverb, rng } from './synth.ts';

export const TOY = false;

/**
 * `voice` below is the first recipe (a buzz through three band-pass filters). It still makes Mama and `sfx.nom`;
 * the kittens use `kitten` further down since 2026-11-27. For a `voice` call without `tract`, pitch is multiplied
 * by KITTEN_PITCH and formants by KITTEN_TRACT (only `sfx.nom` is left in that case).
 */
export const KITTEN_PITCH = 1.35;
export const KITTEN_TRACT = 1.15;

/** Formants of the vowel points: F1, F2, F3 (Hz for a kitten), Q. */
const VOWEL = { m: [500, 1400, 2800, 4], e: [900, 3400, 5200, 6], a: [1500, 2600, 4800, 6], u: [800, 1700, 3600, 5] } as const;
type Vowel = keyof typeof VOWEL;

export interface VoiceOpts {
  len: number;
  /** pitch in Hz against normalised time 0..1 */
  f0: [number, number][];
  /** vowel path against normalised time */
  vowels: [number, Vowel][];
  breath?: number;
  /** flutter: rate in Hz, depth 0..1 */
  trill?: [number, number];
  attack?: number;
  release?: number;
  /** formant scale: 1 = kitten, 0.6 = grown cat */
  tract?: number;
  seed: number;
}

export function voice(o: VoiceOpts): Buf {
  const r = rng(o.seed);
  const n = Math.round(o.len * SR);
  const src = new Float32Array(n);
  // a kitten (no tract given) is pitched up and has a smaller mouth: the owner heard some mews as too low (2026-11-27)
  const kitten = o.tract === undefined;
  const pitch = curve(o.f0.map(([u, hz]) => [u * o.len, hz * (kitten ? KITTEN_PITCH : 1)] as [number, number]));
  // source: a buzz with a little wander (jitter) and a late, slow vibrato
  let ph = 0, wander = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, u = t / o.len;
    wander = wander * 0.995 + (r() - 0.5) * 0.004;
    const vib = Math.sin(t * 2 * Math.PI * 6) * 0.015 * Math.max(0, (u - 0.5) * 2);
    const f = pitch(t) * (1 + wander * 3 + vib);
    const dt = f / SR;
    const saw = 2 * ph - 1, pulse = ph < 0.3 ? 1 : -1, tri = 1 - 4 * Math.abs(ph - 0.5);
    src[i] = TOY ? 0.7 * Math.sin(ph * 2 * Math.PI) + 0.3 * tri : 0.7 * saw + 0.3 * pulse;
    // breath pulses with the pitch
    src[i] += (r() * 2 - 1) * (o.breath ?? 0.08) * (0.55 + 0.45 * (1 - ph));
    ph += dt;
    ph -= Math.floor(ph);
  }
  if (!TOY) biquad(src, 'lp', 9000, 0.7); // tame the aliasing of the raw buzz
  // tract: three formants that move along the vowel path
  const tract = o.tract ?? KITTEN_TRACT;
  const formant = (k: 0 | 1 | 2): Fn => curve(o.vowels.map(([u, v]) => [u * o.len, VOWEL[v][k] * tract] as [number, number]));
  const out = new Float32Array(n);
  ([0, 1, 2] as const).forEach((k) => mix(out, biquad(copy(src), 'bp', formant(k), 5.5), [0.9, 1.0, 0.55][k] * (TOY ? 0.5 : 1.6)));
  mix(out, src, TOY ? 0.6 : 0.15);
  // loudness shape, flutter, shimmer
  const a = o.attack ?? 0.035, rel = o.release ?? 0.09;
  const amp = curve([[0, 0], [a, 0.8], [o.len * 0.4, 1], [Math.max(o.len * 0.45, o.len - rel), 0.7], [o.len, 0]]);
  let sh = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    sh = sh * 0.998 + (r() - 0.5) * 0.002;
    let g = amp(t) * (1 + sh * 20);
    if (o.trill) g *= 1 - o.trill[1] * (0.5 + 0.5 * Math.sin(t * 2 * Math.PI * o.trill[0]));
    out[i] *= g;
  }
  // the mouth closes over the last quarter
  biquad(out, 'lp', (t) => (t < o.len * 0.75 ? 9000 : 9000 - ((t - o.len * 0.75) / (o.len * 0.25)) * 7400), 0.7);
  return biquad(out, 'hp', 300 * tract, 0.7);
}

/**
 * A tiny kitten's voice (audio bible 4.1), built harmonic by harmonic. Why not the buzz of `voice`: at 1.2 to 2 kHz
 * only a handful of harmonics fit under 10 kHz, and a kitten's weak little larynx gives almost all its energy to the
 * first two. So: sines at f0, 2 f0, ... with a steep roll-off, each weighted by a 3 cm vocal tract (two resonances
 * that rise as the mouth opens), a baby's unsteady pitch and loudness, and a little breath. Closed mouth = nearly
 * pure "m"/"u"; open mouth = the second harmonic lights up ("ee"). That sweep is the "mew".
 */
export interface KittenOpts {
  len: number;
  /** pitch in Hz against normalised time 0..1 (real Hz: nothing is scaled afterwards) */
  f0: [number, number][];
  /** mouth against normalised time: 0 closed, 1 wide open */
  open: [number, number][];
  /** breath noise against the voice, default 0.09 */
  breath?: number;
  /** flutter ("brrrp"): rate in Hz, depth 0..1 */
  flutter?: [number, number];
  attack?: number;
  release?: number;
  seed: number;
}
/** harmonic roll-off (amplitude = h^-TILT; TOY: nearly a sine) and the two tract resonances [closed, open] in Hz */
const TILT = TOY ? 3.2 : 1.6, F1 = [1500, 3000], F2 = [5000, 6400], Q1 = 3.5, Q2 = 4;

export function kitten(o: KittenOpts): Buf {
  const r = rng(o.seed);
  const n = Math.round(o.len * SR);
  const pitch = curve(o.f0.map(([u, hz]) => [u * o.len, hz] as [number, number]));
  const mouth = curve(o.open.map(([u, m]) => [u * o.len, m] as [number, number]));
  const a = o.attack ?? 0.022, rel = o.release ?? 0.07;
  const amp = curve([[0, 0], [a, 0.85], [Math.max(a, o.len * 0.35), 1], [Math.max(o.len * 0.4, o.len - rel), 0.6], [o.len, 0]]);
  const tremRate = 9 + r() * 4, tremPh = r() * 6.283;
  const out = new Float32Array(n), air = new Float32Array(n);
  let ph = 0, wander = 0, shimmer = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    wander = wander * 0.997 + (r() - 0.5) * 0.003;          // jitter
    shimmer = shimmer * 0.998 + (r() - 0.5) * 0.002;
    const trem = Math.sin(t * 6.283 * tremRate + tremPh);   // a baby's wobble
    const fl = o.flutter ? 0.5 + 0.5 * Math.sin(t * 6.283 * o.flutter[0]) : 0;
    const f = pitch(t) * (1 + wander * 2.5 + trem * 0.008 - (o.flutter ? fl * o.flutter[1] * 0.04 : 0));
    const m = mouth(t), f1 = F1[0] + (F1[1] - F1[0]) * m, f2 = F2[0] + (F2[1] - F2[0]) * m;
    let s = 0, power = 0;
    for (let h = 1; h <= 8 && h * f < 12000; h++) {
      const x1 = (h * f) / f1, x2 = (h * f) / f2;
      const g = (1 / Math.sqrt((1 - x1 * x1) ** 2 + (x1 / Q1) ** 2) + 0.45 / Math.sqrt((1 - x2 * x2) ** 2 + (x2 / Q2) ** 2)) * h ** -TILT;
      s += Math.sin(ph * h * 6.283185307) * g;
      power += g * g;
    }
    // the same loudness whatever the mouth does to the spectrum; then the mouth itself: closed is quieter
    let g = (amp(t) * (0.5 + 0.5 * m) * (1 + shimmer * 20 + trem * 0.05)) / Math.sqrt(power);
    if (o.flutter) g *= 1 - o.flutter[1] * fl;
    out[i] = s * g;
    air[i] = (r() * 2 - 1) * amp(t) * (0.6 + 0.4 * m);
    ph += f / SR;
    ph -= Math.floor(ph);
  }
  // breath: air through the same small mouth
  mix(out, biquad(air, 'bp', (t) => 2600 + 2400 * mouth(t), 1.1), (o.breath ?? 0.09) * 1.5);
  return out;
}

const semis = (r: () => number, range: number) => 2 ** (((r() * 2 - 1) * range) / 12);
const scaleF0 = (pts: [number, number][], k: number): [number, number][] => pts.map(([u, hz]) => [u, hz * k]);

export interface Recipe { id: string; count: number; render(variant: number): Buf; db: number; bus: 'sfx' | 'vox' | 'ui' | 'music'; loop?: boolean; pitched?: number; poly?: number; gapMs?: number; ceiling?: number }

function purr(rate: number, low: number, seed: number, body = 300): Buf {
  const r = rng(seed);
  const len = 2.0;
  const out = buf(len + 0.2);
  const pulses = Math.round(rate * len);
  for (let k = 0; k < pulses; k++) {
    const t0 = (k / pulses) * len + (r() - 0.5) * 0.002;
    const inhale = (k / pulses) % 0.5 < 0.24;                 // two breaths in the loop, the in-breath is brighter
    const p = buf(0.05);
    noise(p, { dur: 0.012, amp: (t) => Math.exp(-t * 320), seed: seed * 31 + k });
    osc(p, { type: 'saw', freq: low * (inhale ? 1.08 : 1), dur: 0.03, amp: (t) => 0.8 * Math.exp(-t * 110) });
    biquad(p, 'lp', (inhale ? 5 : 2.67) * body, 0.9);
    const breathShape = 0.55 + 0.45 * Math.sin(((k / pulses) * 2 + 0.25) * 2 * Math.PI);
    mix(out, p, breathShape * (inhale ? 1 : 0.8), t0);
  }
  biquad(out, 'peak', body, 1.2, 5);
  biquad(out, 'peak', body * 4, 2, 3);
  return loopWrap(out, len);
}

function sneeze(seed: number): Buf {
  const r = rng(seed);
  const out = buf(0.3);
  const k = semis(r, 2);
  // thin inhale ("ih")
  const inh = buf(0.06);
  noise(inh, { dur: 0.05, amp: curve([[0, 0], [0.036, 0.5], [0.05, 0]]), seed });
  mix(out, biquad(inh, 'bp', (t) => 3400 + t * 36000, 3), 0.45);
  mix(out, kitten({ len: 0.045, f0: [[0, 1700 * k], [1, 2100 * k]], open: [[0, 0.5], [1, 0.8]], seed: seed + 1, breath: 0.2, attack: 0.008, release: 0.02 }), 0.22, 0.005);
  // the burst: a small nose, so higher and shorter than a cat's
  const b = buf(0.1);
  noise(b, { dur: 0.08, amp: (t) => Math.exp(-t * 70), seed: seed + 2 });
  const b2 = copy(b);
  mix(out, biquad(b, 'bp', 3800, 2), 1.0, 0.08);
  mix(out, biquad(b2, 'bp', 6800, 2.5), 0.55, 0.08);
  // the tiny voiced "chu"
  mix(out, kitten({ len: 0.07, f0: [[0, 2000 * k], [1, 1250 * k]], open: [[0, 0.9], [1, 0.1]], seed: seed + 3, attack: 0.004, release: 0.04 }), 0.6, 0.088);
  return out;
}

export const VOICES: Recipe[] = [
  // Levels: 3 dB up on 2026-11-27 (owner: "Not hearing a lot of mews, maybe they are quiet???"); a mew at most every 0.6 s.
  // Kittens. Pitches are real Hz (a kitten of a few weeks calls at 1.1 to 2.2 kHz); `k` moves each variant a little.
  { id: 'vox.mew.short', count: 6, bus: 'vox', db: -17, gapMs: 600,
    render: (v) => { const r = rng(100 + v); const k = semis(r, 2); const peak = 0.26 + r() * 0.14;
      return kitten({ len: 0.17 + r() * 0.08, f0: scaleF0([[0, 1250], [0.12, 1600], [peak, 1750], [0.8, 1560], [1, 1250]], k), open: [[0, 0.15], [0.25, 1], [0.6, 0.75], [1, 0.05]], seed: 100 + v }); } },
  { id: 'vox.mew.long', count: 4, bus: 'vox', db: -18,
    render: (v) => { const r = rng(200 + v); const k = semis(r, 1.5);
      return kitten({ len: 0.42 + r() * 0.16, f0: scaleF0([[0, 1200], [0.1, 1580], [0.25, 1720], [0.7, 1540], [0.9, 1360], [1, 1150]], k), open: [[0, 0.1], [0.2, 1], [0.55, 0.85], [0.85, 0.35], [1, 0]], seed: 200 + v, breath: 0.11, release: 0.1 }); } },
  { id: 'vox.chirp', count: 5, bus: 'vox', db: -19,
    render: (v) => { const r = rng(300 + v); const k = semis(r, 2);
      return kitten({ len: 0.07 + r() * 0.03, f0: scaleF0([[0, 1500], [0.6, 2250], [1, 2450]], k), open: [[0, 0.3], [0.5, 1], [1, 0.6]], attack: 0.006, release: 0.025, seed: 300 + v }); } },
  { id: 'vox.trill', count: 4, bus: 'vox', db: -18,
    render: (v) => { const r = rng(400 + v); const k = semis(r, 2);
      return kitten({ len: 0.26 + r() * 0.1, f0: scaleF0([[0, 1050], [0.7, 1450], [1, 1600]], k), open: [[0, 0.05], [0.6, 0.2], [1, 0.7]], flutter: [27, 0.75], release: 0.05, seed: 400 + v }); } },
  { id: 'vox.sneeze', count: 4, bus: 'vox', db: -18, render: (v) => sneeze(500 + v * 7) },
  { id: 'vox.squeak', count: 3, bus: 'vox', db: -21,
    render: (v) => { const r = rng(600 + v); const k = semis(r, 2);
      return kitten({ len: 0.06, f0: scaleF0([[0, 2050], [0.4, 2450], [1, 2250]], k), open: [[0, 0.6], [1, 0.8]], attack: 0.005, release: 0.025, seed: 600 + v }); } },
  { id: 'vox.yawn', count: 2, bus: 'vox', db: -20,
    render: (v) => kitten({ len: 0.6, f0: scaleF0([[0, 1150], [0.4, 1480], [0.8, 1100], [1, 900]], 1 + v * 0.06), open: [[0, 0.2], [0.45, 1], [1, 0.1]], breath: 0.35, attack: 0.14, release: 0.2, seed: 700 + v }) },
  { id: 'vox.mrrp.sad', count: 3, bus: 'vox', db: -19,
    render: (v) => { const r = rng(800 + v); const k = semis(r, 1.5);
      return kitten({ len: 0.34, f0: scaleF0([[0, 1350], [0.3, 1250], [1, 950]], k), open: [[0, 0.35], [0.5, 0.2], [1, 0]], flutter: [21, 0.3], attack: 0.05, release: 0.12, seed: 800 + v }); } },
  // a kitten's purr beats as fast as a cat's but comes out of a much smaller chest: lighter and brighter
  { id: 'vox.purr', count: 2, bus: 'vox', db: -28, loop: true, render: (v) => purr(27 + v, 150 + v * 10, 900 + v, 430) },
  { id: 'vox.mama.mrow', count: 3, bus: 'vox', db: -20,
    render: (v) => { const r = rng(1000 + v); const k = semis(r, 1.5);
      return voice({ len: 0.5, f0: scaleF0([[0, 380], [0.35, 520], [1, 340]], k), vowels: [[0, 'm'], [0.2, 'e'], [0.55, 'a'], [1, 'u']], tract: 0.6, seed: 1000 + v }); } },
  { id: 'vox.mama.trill', count: 3, bus: 'vox', db: -20,
    render: (v) => { const r = rng(1100 + v); const k = semis(r, 1.5);
      return voice({ len: 0.45, f0: scaleF0([[0, 300], [1, 420]], k), vowels: [[0, 'u'], [1, 'e']], trill: [22, 0.7], tract: 0.6, seed: 1100 + v }); } },
  { id: 'vox.mama.purr', count: 1, bus: 'vox', db: -28, loop: true, render: () => purr(22, 82, 1200) },
];

/**
 * A touch of room on every voice so they sit in the diorama rather than in the phone. The kittens get a much smaller
 * and drier one: a long tail made a small voice sound like a big one far away.
 */
export const voiceRoom = (x: Buf, mama = true): Buf => (mama ? reverb(gain(x, 1), 0.12, 0.6, 0.5) : reverb(x, 0.06, 0.3, 0.6));
