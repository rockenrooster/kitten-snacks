/**
 * Sound synthesis toolkit (audio bible section 2). Plain maths on Float32Array buffers at 44.1 kHz,
 * mono. No browser, no dependencies: `node tools/audio/bake.ts` runs it.
 */
import fs from 'node:fs';
import zlib from 'node:zlib';

export const SR = 44100;
export type Buf = Float32Array;
export type Fn = (t: number) => number;
export type Num = number | Fn;
const val = (v: Num, t: number): number => (typeof v === 'number' ? v : v(t));
const TAU = Math.PI * 2;

export const buf = (seconds: number): Buf => new Float32Array(Math.max(1, Math.ceil(seconds * SR)));
export const dur = (x: Buf): number => x.length / SR;
export const dbToGain = (db: number): number => 10 ** (db / 20);
export const midi = (note: number): number => 440 * 2 ** ((note - 69) / 12);

/** Seeded random numbers 0..1 (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Break-point curve: [[time, value], ...]. `exp` > 1 bends each segment (fast start, slow end). */
export function curve(points: [number, number][], exp = 1): Fn {
  return (t) => {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      if (t <= points[i][0]) {
        const [t0, v0] = points[i - 1], [t1, v1] = points[i];
        let k = (t - t0) / Math.max(1e-9, t1 - t0);
        if (exp !== 1) k = 1 - (1 - k) ** exp;
        return v0 + (v1 - v0) * k;
      }
    }
    return points[points.length - 1][1];
  };
}
/** Attack then exponential decay to silence at `length`. */
export const pluckEnv = (attack: number, length: number, shape = 5): Fn => (t) =>
  t < 0 ? 0 : t < attack ? t / attack : t > length ? 0 : Math.exp((-(t - attack) / (length - attack)) * shape) * (1 - ((t - attack) / (length - attack)) ** 8);

// ---- sources ------------------------------------------------------------------------------------

function blep(t: number, dt: number): number {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

export interface OscOpts { type?: 'sine' | 'tri' | 'saw' | 'pulse'; freq: Num; amp?: Num; start?: number; dur: number; duty?: number; phase?: number }
/** Adds an oscillator into `out`. `freq` and `amp` are functions of the time since `start`. */
export function osc(out: Buf, o: OscOpts): Buf {
  const i0 = Math.round((o.start ?? 0) * SR);
  const n = Math.min(out.length - i0, Math.round(o.dur * SR));
  let ph = o.phase ?? 0;
  const type = o.type ?? 'sine';
  const duty = o.duty ?? 0.5;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = val(o.freq, t);
    const dt = f / SR;
    let s: number;
    if (type === 'sine') s = Math.sin(ph * TAU);
    else if (type === 'tri') s = 1 - 4 * Math.abs(ph - 0.5);
    else if (type === 'saw') s = 2 * ph - 1 - blep(ph, dt);
    else { s = ph < duty ? 1 : -1; s += blep(ph, dt) - blep((ph + 1 - duty) % 1, dt); }
    out[i0 + i] += s * val(o.amp ?? 1, t);
    ph += dt;
    ph -= Math.floor(ph);
  }
  return out;
}

export interface NoiseOpts { amp?: Num; start?: number; dur: number; seed?: number; pink?: boolean }
export function noise(out: Buf, o: NoiseOpts): Buf {
  const r = rng(o.seed ?? 1);
  const i0 = Math.round((o.start ?? 0) * SR);
  const n = Math.min(out.length - i0, Math.round(o.dur * SR));
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    let w = r() * 2 - 1;
    if (o.pink) { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; w = (b0 + b1 + b2 + w * 0.1848) * 0.25; }
    out[i0 + i] += w * val(o.amp ?? 1, i / SR);
  }
  return out;
}

/** Sum of decaying sine partials: bells, tines, wood. partials: [ratio, level, decay seconds]. */
export function modal(out: Buf, freq: number, partials: [number, number, number][], start: number, amp = 1, attack = 0.002): Buf {
  for (const [ratio, level, decay] of partials) {
    const f = freq * ratio;
    if (f > SR * 0.45) continue;
    osc(out, { freq: f, start, dur: decay * 5, amp: (t) => amp * level * Math.min(1, t / attack) * Math.exp(-t / decay) });
  }
  return out;
}

// ---- filters ------------------------------------------------------------------------------------

export type FilterType = 'lp' | 'hp' | 'bp' | 'peak' | 'ls' | 'hs';
/** RBJ biquad, in place. `freq` may move in time; coefficients are refreshed every 32 samples. */
export function biquad(x: Buf, type: FilterType, freq: Num, q = 0.707, gainDb = 0): Buf {
  let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const A = 10 ** (gainDb / 40);
  for (let i = 0; i < x.length; i++) {
    if ((i & 31) === 0) {
      const f = Math.min(SR * 0.45, Math.max(20, val(freq, i / SR)));
      const w = (TAU * f) / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q);
      let a0 = 1;
      if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
      else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
      else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
      else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; }
      else {
        const s = type === 'ls' ? 1 : -1, sq = 2 * Math.sqrt(A) * al;
        b0 = A * (A + 1 - s * (A - 1) * cs + sq); b1 = s * 2 * A * (A - 1 - s * (A + 1) * cs); b2 = A * (A + 1 - s * (A - 1) * cs - sq);
        a0 = A + 1 + s * (A - 1) * cs + sq; a1 = -s * 2 * (A - 1 + s * (A + 1) * cs); a2 = A + 1 + s * (A - 1) * cs - sq;
      }
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    }
    const v = x[i];
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    x[i] = y;
  }
  return x;
}
export const copy = (x: Buf): Buf => x.slice();

// ---- shaping and mixing -------------------------------------------------------------------------

export function gain(x: Buf, g: Num): Buf {
  for (let i = 0; i < x.length; i++) x[i] *= val(g, i / SR);
  return x;
}
export function softclip(x: Buf, drive = 1): Buf {
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * drive) / Math.tanh(drive);
  return x;
}
export function bitcrush(x: Buf, bits: number, hold: number): Buf {
  const q = 2 ** (bits - 1);
  let h = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % hold === 0) h = Math.round(x[i] * q) / q;
    x[i] = h;
  }
  return x;
}
/** Adds `src * g` into `dst` at an offset (seconds). Returns dst. */
export function mix(dst: Buf, src: Buf, g = 1, at = 0): Buf {
  const i0 = Math.round(at * SR);
  const n = Math.min(src.length, dst.length - i0);
  for (let i = Math.max(0, -i0); i < n; i++) dst[i0 + i] += src[i] * g;
  return dst;
}
export function fade(x: Buf, fadeIn: number, fadeOut: number): Buf {
  const a = Math.round(fadeIn * SR), b = Math.round(fadeOut * SR);
  for (let i = 0; i < a && i < x.length; i++) x[i] *= i / a;
  for (let i = 0; i < b && i < x.length; i++) x[x.length - 1 - i] *= i / b;
  return x;
}
/** Variable delay line: slow pitch wobble (tape) or chorus. `depth` in seconds. */
export function wobble(x: Buf, rate: number, depth: number, base = 0.004): Buf {
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const d = (base + depth * (0.5 + 0.5 * Math.sin((TAU * rate * i) / SR))) * SR;
    const p = i - d, j = Math.floor(p), f = p - j;
    out[i] = j < 0 ? 0 : x[j] * (1 - f) + (x[j + 1] ?? 0) * f;
  }
  return out;
}
/** Small-room reverb (four combs, two all-passes). Returns a longer buffer; `wet` 0..1. */
export function reverb(x: Buf, wet = 0.25, size = 1, damp = 0.4): Buf {
  const out = new Float32Array(x.length + Math.round(1.6 * size * SR));
  const acc = new Float32Array(out.length);
  for (const [len, fb] of [[1557, 0.82], [1617, 0.8], [1491, 0.83], [1422, 0.81]] as const) {
    const n = Math.round(len * size);
    const line = new Float32Array(n);
    let lp = 0, k = 0;
    for (let i = 0; i < out.length; i++) {
      const y = line[k];
      lp = y * (1 - damp) + lp * damp;
      line[k] = (x[i] ?? 0) + lp * fb;
      k = (k + 1) % n;
      acc[i] += y * 0.25;
    }
  }
  for (const len of [225, 556]) {
    const line = new Float32Array(len);
    let k = 0;
    for (let i = 0; i < acc.length; i++) {
      const d = line[k];
      const v = acc[i] + d * 0.5;
      line[k] = v;
      acc[i] = d - v * 0.5;
      k = (k + 1) % len;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = (x[i] ?? 0) * (1 - wet * 0.5) + acc[i] * wet;
  return out;
}
/** Makes a seamless loop of `loopSeconds`: whatever rings past the end is folded onto the start. */
export function loopWrap(x: Buf, loopSeconds: number): Buf {
  const n = Math.round(loopSeconds * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < x.length; i++) out[i % n] += x[i];
  return out;
}
export function trimTail(x: Buf, floorDb = -66): Buf {
  const g = dbToGain(floorDb);
  let n = x.length;
  while (n > 1 && Math.abs(x[n - 1]) < g) n--;
  return fade(x.slice(0, Math.min(x.length, n + Math.round(0.01 * SR))), 0, 0.008);
}

// ---- measuring ----------------------------------------------------------------------------------

export function peakDb(x: Buf): number {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  return 20 * Math.log10(p || 1e-9);
}
export function rmsDb(x: Buf): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return 10 * Math.log10(s / x.length || 1e-12);
}
/** Loudness of the loud part: RMS over the samples above -40 dB of the peak (short sounds have long tails). */
export function activeDb(x: Buf): number {
  const p = 10 ** (peakDb(x) / 20) * 0.01;
  let s = 0, n = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > p) { s += x[i] * x[i]; n++; }
  return 10 * Math.log10(s / Math.max(1, n) || 1e-12);
}
/** Scales to a target loudness (activeDb), then pulls down if the peak would pass `ceilingDb`. */
export function level(x: Buf, targetDb: number, ceilingDb = -3): Buf {
  gain(x, dbToGain(targetDb - activeDb(x)));
  const over = peakDb(x) - ceilingDb;
  if (over > 0) gain(x, dbToGain(-over));
  return x;
}

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -TAU / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
function spectrum(x: Buf, at: number, size: number): Float64Array {
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let i = 0; i < size; i++) re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((TAU * i) / (size - 1)));
  fft(re, im);
  const mag = new Float64Array(size / 2);
  for (let i = 0; i < size / 2; i++) mag[i] = Math.hypot(re[i], im[i]);
  return mag;
}
/** Spectral centroid in Hz: where the "weight" of the sound sits. */
export function centroid(x: Buf): number {
  const size = 2048;
  let num = 0, den = 0;
  for (let at = 0; at + size <= Math.max(size, x.length); at += size) {
    const m = spectrum(x, at, size);
    for (let i = 1; i < m.length; i++) { num += m[i] * m[i] * ((i * SR) / size); den += m[i] * m[i]; }
  }
  return den ? num / den : 0;
}

// ---- files --------------------------------------------------------------------------------------

export function writeWav(file: string, x: Buf): void {
  const data = Buffer.alloc(44 + x.length * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + x.length * 2, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22); data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  fs.writeFileSync(file, data);
}

/** A spectrogram as a PNG (0 to 8 kHz, bright = loud): the way to "look at" a sound. */
export function spectrogramPng(file: string, x: Buf, maxHz = 8000): void {
  const size = 1024, hop = 128;
  const cols = Math.max(8, Math.floor((x.length - size) / hop) + 1);
  const rows = Math.floor((maxHz / SR) * size);
  const W = Math.min(cols, 900), H = rows;
  const px = Buffer.alloc(W * H * 3);
  let top = 1e-9;
  const grid: Float64Array[] = [];
  for (let c = 0; c < W; c++) {
    const m = spectrum(x, Math.floor((c / W) * cols) * hop, size);
    grid.push(m);
    for (let r = 0; r < rows; r++) top = Math.max(top, m[r]);
  }
  for (let c = 0; c < W; c++) {
    for (let r = 0; r < rows; r++) {
      const db = 20 * Math.log10(grid[c][r] / top + 1e-9);
      const k = Math.max(0, Math.min(1, (db + 66) / 66));
      const o = ((H - 1 - r) * W + c) * 3;
      px[o] = 255 * Math.min(1, k * 1.6); px[o + 1] = 255 * k * k; px[o + 2] = 255 * Math.max(0, 0.45 - Math.abs(k - 0.35)) * 1.4;
    }
  }
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  const chunk = (type: string, d: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(d.length);
    const td = Buffer.concat([Buffer.from(type), d]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
