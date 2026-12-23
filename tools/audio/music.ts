/**
 * Instruments and the five world loops (audio bible 5.5). Each world: 16 bars, four mono stems
 * (bed, lead, counter, sparkle) that loop seamlessly and line up bar for bar. Two parts a world (the theme A, and B with
 * other chords), each with a second melody: about three minutes before anything comes round again (review, 2026-12-22:
 * one loop of 45 seconds a world was all there was).
 */
import { type Buf, SR, biquad, bitcrush, buf, gain, loopWrap, midi, mix, modal, noise, osc, pluckEnv, reverb, rng, wobble } from './synth.ts';

export type Timbre = 'musicbox' | 'kalimba' | 'piano' | 'epiano' | 'glock';

/** One note of a lead instrument, added into `out` at `at` seconds. `note` is a MIDI number. */
export function pluck(out: Buf, timbre: Timbre, note: number, at: number, amp = 1, seed = 1): Buf {
  const f = midi(note);
  if (timbre === 'musicbox') {
    modal(out, f, [[1, 1, 0.55], [2.01, 0.22, 0.3], [6.27, 0.2, 0.12], [11.3, 0.05, 0.05]], at, amp * 0.5);
    noise(out, { start: at, dur: 0.004, amp: amp * 0.1, seed });
  } else if (timbre === 'kalimba') {
    modal(out, f, [[1, 1, 0.42], [2, 0.14, 0.18], [5.4, 0.26, 0.05], [8.2, 0.07, 0.03]], at, amp * 0.55);
    const tick = buf(0.01);
    noise(tick, { dur: 0.006, amp: (t) => Math.exp(-t * 600), seed });
    mix(out, biquad(tick, 'bp', 2400, 1.5), amp * 0.35, at);
  } else if (timbre === 'piano') {
    // soft felt piano: a few harmonics, each dying faster than the one below
    modal(out, f, [[1, 1, 0.8], [2, 0.42, 0.5], [3, 0.2, 0.35], [4.02, 0.1, 0.22], [5.03, 0.05, 0.15]], at, amp * 0.42, 0.006);
  } else if (timbre === 'epiano') {
    const len = 1.6;
    const n = Math.round(len * SR), i0 = Math.round(at * SR);
    for (let i = 0; i < n && i0 + i < out.length; i++) {
      const t = i / SR;
      const index = 1.6 * Math.exp(-t * 6) + 0.25;                         // the bark of the tine fades into a round tone
      const trem = 1 - 0.18 * (0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 4.6));
      const s = Math.sin(2 * Math.PI * f * t + index * Math.sin(2 * Math.PI * f * t)) + 0.16 * Math.exp(-t * 28) * Math.sin(2 * Math.PI * f * 14 * t);
      out[i0 + i] += s * amp * 0.34 * Math.min(1, t / 0.004) * Math.exp(-t * 2.6) * trem;
    }
  } else {
    modal(out, f, [[1, 1, 0.7], [2.76, 0.45, 0.4], [5.4, 0.22, 0.2], [8.93, 0.08, 0.1]], at, amp * 0.42);
  }
  return out;
}

function pad(out: Buf, notes: number[], at: number, len: number, amp: number): void {
  const part = buf(len + 1.2);
  for (const nt of notes) {
    for (const cents of [-7, 6]) {
      osc(part, { type: 'tri', freq: midi(nt) * 2 ** (cents / 1200), dur: len + 1.0, amp: (t) => 0.2 * Math.min(1, t / 0.45) * (t > len ? Math.max(0, 1 - (t - len) / 0.9) : 1) });
    }
  }
  mix(out, biquad(part, 'lp', 1300, 0.6), amp, at);
}
function bass(out: Buf, note: number, at: number, len: number, amp: number): void {
  const f = midi(note);
  const e = pluckEnv(0.012, len, 3);
  // harmonics carry the note on a phone speaker, which has almost nothing below 300 Hz
  osc(out, { freq: f, start: at, dur: len, amp: (t) => amp * 0.5 * e(t) });
  osc(out, { freq: f * 2, start: at, dur: len, amp: (t) => amp * 0.32 * e(t) });
  osc(out, { freq: f * 3, start: at, dur: len, amp: (t) => amp * 0.16 * e(t) });
}
const drum = {
  kick(out: Buf, at: number, amp: number) { osc(out, { freq: (t) => 50 + 70 * Math.exp(-t * 38), start: at, dur: 0.16, amp: (t) => amp * Math.exp(-t * 20) }); osc(out, { freq: (t) => 150 + 100 * Math.exp(-t * 60), start: at, dur: 0.05, amp: (t) => amp * 0.4 * Math.exp(-t * 60) }); },
  brush(out: Buf, at: number, amp: number, seed: number) { const p = buf(0.14); noise(p, { dur: 0.12, amp: (t) => Math.min(1, t / 0.006) * Math.exp(-t * 26), seed }); mix(out, biquad(p, 'bp', 1900, 0.9), amp, at); },
  hat(out: Buf, at: number, amp: number, seed: number) { const p = buf(0.05); noise(p, { dur: 0.04, amp: (t) => Math.exp(-t * 110), seed }); mix(out, biquad(p, 'hp', 7000, 0.8), amp, at); },
  shaker(out: Buf, at: number, amp: number, seed: number) { const p = buf(0.07); noise(p, { dur: 0.06, amp: (t) => Math.min(1, t / 0.012) * Math.exp(-t * 50), seed }); mix(out, biquad(p, 'bp', 5200, 1.2), amp, at); },
};

// chord tones in semitones above the key note
const CH: Record<string, number[]> = {
  I: [0, 4, 7], Imaj7: [0, 4, 7, 11], ii7: [2, 5, 9, 12], iii7: [4, 7, 11, 14], iii: [4, 7, 11], IV: [5, 9, 12], IVmaj7: [5, 9, 12, 16],
  V: [7, 11, 14], V7: [7, 11, 14, 17], V9: [7, 11, 14, 17, 21], Vsus: [7, 12, 14], vi: [9, 12, 16], vi7: [9, 12, 16, 19], 'V/3': [-1, 2, 7],
};
// melody shapes: [step on the pentatonic ladder above the chord's root, length in beats]
type Motif = [number, number][];
const MOTIF: Record<string, Motif> = {
  A: [[0, 1], [2, 1], [1, 1], [2, 1], [4, 2], [2, 1], [1, 1]],
  B: [[4, 1.5], [3, 0.5], [2, 1], [1, 1], [2, 2], [0, 2]],
  C: [[2, 1], [2, 0.5], [3, 0.5], [4, 1], [2, 1], [1, 1], [0, 1], [-1, 1], [0, 1]],
  D: [[2, 1], [1, 1], [0, 2], [1, 1], [2, 1], [0, 2]],
  E: [[0, 0.5], [1, 0.5], [2, 1], [4, 1], [3, 1], [2, 2], [1, 1], [0, 1]],
  F: [[3, 2], [2, 1], [1, 1], [2, 1.5], [1, 0.5], [0, 2]],
  G: [[4, 1], [5, 1], [4, 1], [2, 1], [3, 2], [2, 2]],
  H: [[0, 1], [1, 1], [2, 1.5], [4, 0.5], [5, 2], [4, 1], [2, 1]],
  I: [[2, 0.5], [4, 0.5], [5, 1], [4, 1], [2, 1], [3, 1], [2, 1], [1, 2]],
  J: [[5, 1.5], [4, 0.5], [3, 1], [2, 1], [1, 1], [2, 1], [0, 2]],
  K: [[1, 1], [2, 1], [4, 1], [2, 1], [1, 1.5], [0, 0.5], [1, 2]],
  L: [[0, 2], [2, 2], [4, 1], [3, 1], [2, 2]],
  M: [[2, 1], [4, 1], [6, 1], [4, 1], [5, 1], [4, 1], [2, 2]],
  N: [[4, 0.5], [4, 0.5], [5, 1], [4, 1], [2, 1], [1, 1], [2, 1], [0, 2]],
};

/** 16 bars: a chord every two bars, a melody shape for each, and the shapes of the second melody over the same chords */
export interface Part { chords: string[]; form: string[]; form2: string[] }
export interface World {
  id: number; key: string; root: number; bpm: number; timbre: Timbre;
  /** the theme (its first melody: `form`) and the other part */
  a: Part; b: Part; swing: number;
  /** semitones to shift the pitched effects (authored in C) into this key */
  shift: number;
}
export const WORLDS: World[] = [
  { id: 1, key: 'C', root: 60, bpm: 84, timbre: 'musicbox', shift: 0, swing: 0,
    a: { chords: ['I', 'vi7', 'IVmaj7', 'V', 'I', 'iii7', 'IVmaj7', 'Vsus'], form: ['A', 'B', 'A', 'C', 'A', 'B', 'E', 'D'], form2: ['H', 'G', 'I', 'K', 'H', 'J', 'M', 'D'] },
    b: { chords: ['IVmaj7', 'V', 'iii7', 'vi7', 'ii7', 'V7', 'I', 'Vsus'], form: ['L', 'I', 'L', 'J', 'G', 'K', 'N', 'D'], form2: ['E', 'M', 'C', 'G', 'H', 'I', 'B', 'K'] } },
  { id: 2, key: 'G', root: 55, bpm: 92, timbre: 'kalimba', shift: -5, swing: 0.12,
    a: { chords: ['I', 'V/3', 'vi7', 'IVmaj7', 'I', 'iii7', 'IVmaj7', 'Vsus'], form: ['E', 'A', 'C', 'B', 'E', 'A', 'F', 'D'], form2: ['N', 'K', 'I', 'G', 'N', 'M', 'H', 'D'] },
    b: { chords: ['vi7', 'IVmaj7', 'I', 'V/3', 'vi7', 'IVmaj7', 'ii7', 'V7'], form: ['I', 'H', 'N', 'K', 'I', 'M', 'J', 'D'], form2: ['C', 'E', 'G', 'A', 'L', 'E', 'N', 'K'] } },
  { id: 3, key: 'F', root: 53, bpm: 76, timbre: 'piano', shift: 5, swing: 0,
    a: { chords: ['Imaj7', 'vi7', 'IVmaj7', 'V', 'iii7', 'vi7', 'ii7', 'V7'], form: ['F', 'A', 'B', 'D', 'F', 'C', 'B', 'D'], form2: ['L', 'H', 'G', 'K', 'J', 'I', 'L', 'D'] },
    b: { chords: ['ii7', 'V7', 'Imaj7', 'vi7', 'ii7', 'V7', 'iii7', 'vi7'], form: ['J', 'K', 'L', 'G', 'J', 'I', 'F', 'D'], form2: ['A', 'B', 'H', 'F', 'E', 'G', 'C', 'K'] } },
  { id: 4, key: 'Eb', root: 51, bpm: 72, timbre: 'epiano', shift: 3, swing: 0.16,
    a: { chords: ['Imaj7', 'vi7', 'IVmaj7', 'V9', 'iii7', 'vi7', 'ii7', 'V7'], form: ['B', 'F', 'A', 'D', 'B', 'E', 'F', 'D'], form2: ['L', 'J', 'H', 'K', 'G', 'I', 'N', 'D'] },
    b: { chords: ['IVmaj7', 'iii7', 'ii7', 'Imaj7', 'IVmaj7', 'iii7', 'ii7', 'V9'], form: ['G', 'J', 'K', 'L', 'G', 'I', 'N', 'D'], form2: ['A', 'E', 'F', 'B', 'H', 'C', 'J', 'K'] } },
  { id: 5, key: 'D', root: 62, bpm: 80, timbre: 'glock', shift: 2, swing: 0,
    a: { chords: ['I', 'vi', 'IV', 'V', 'I', 'iii', 'IV', 'Vsus'], form: ['A', 'E', 'B', 'C', 'A', 'E', 'F', 'D'], form2: ['L', 'G', 'H', 'K', 'N', 'J', 'I', 'D'] },
    b: { chords: ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'ii7', 'Vsus'], form: ['H', 'L', 'M', 'K', 'G', 'I', 'J', 'D'], form2: ['C', 'B', 'E', 'A', 'N', 'H', 'F', 'K'] } },
];
export const STEMS = ['bed', 'lead', 'counter', 'sparkle'] as const;
/** what one part renders: its four stems and its second melody */
export const TRACKS = [...STEMS, 'lead2'] as const;
/** a track's file (without its ending): the theme's have always been `w1_bed` ..., the other part's are `w1b_bed` ... */
export const trackFile = (w: World, part: 'a' | 'b', track: (typeof TRACKS)[number]): string => `w${w.id}${part === 'b' ? 'b' : ''}_${track}`;
const PENTA = [0, 2, 4, 7, 9];

/** Renders the four stems of one part of a world, and its second melody. Each is exactly 16 bars long and loops. */
export function renderWorld(w: World, part: 'a' | 'b' = 'a'): Record<(typeof TRACKS)[number], Buf> {
  const { chords, form, form2 } = w[part];
  const beat = 60 / w.bpm;
  const loop = 16 * 4 * beat;
  const r = rng(w.id * 977 + (part === 'b' ? 5003 : 0));
  const more = part === 'b' ? 7000 : 0; // other plucks and rattles than the theme's
  const mk = () => buf(loop + 3);
  const bed = mk(), lead = mk(), counter = mk(), sparkle = mk(), lead2 = mk();
  // the pentatonic ladder of the key, low to high
  const ladder: number[] = [];
  for (let o = -1; o < 4; o++) for (const p of PENTA) ladder.push(w.root + 12 * o + p);
  const swung = (b: number) => (w.swing && Math.abs((b * 2) % 2 - 1) < 0.01 ? b + w.swing * 0.5 : b); // off-beat eighths are late

  chords.forEach((name, ci) => {
    const t0 = ci * 8 * beat;
    const tones = CH[name].map((s) => w.root + s);
    // ---- bed: pad and bass ----
    pad(bed, tones.map((n) => (n > w.root + 9 ? n - 12 : n) + (w.root < 56 ? 12 : 0)), t0, 8 * beat, 0.8);
    const bassNote = w.root + CH[name][0] - (w.root + CH[name][0] > 50 ? 12 : 0);
    for (const [b, len, note] of [[0, 3, bassNote], [4, 1.5, bassNote], [6, 1.5, bassNote + 7]] as const) bass(bed, note, t0 + b * beat, len * beat, 0.5);
    if (w.id === 4) for (let k = 0; k < 40; k++) noise(bed, { start: t0 + r() * 8 * beat, dur: 0.002, amp: 0.25 * r(), seed: more + ci * 100 + k }); // vinyl crackle
    // ---- lead: the melody ----
    const top = w.timbre === 'kalimba' || w.timbre === 'piano' || w.timbre === 'epiano' ? 12 : 12;
    const anchor = ladder.findIndex((n) => n >= w.root + CH[name][0] + top);
    const rung = (step: number) => ladder[Math.max(0, Math.min(ladder.length - 1, anchor + step))];
    let b = 0;
    for (const [step, len] of MOTIF[form[ci]]) {
      pluck(lead, w.timbre, rung(step), t0 + swung(b) * beat, 0.9, more + ci * 50 + b * 7);
      b += len;
    }
    // ---- the second melody: other shapes, and a softer voice under its long notes ----
    b = 0;
    for (const [step, len] of MOTIF[form2[ci]]) {
      pluck(lead2, w.timbre, rung(step), t0 + swung(b) * beat, 0.85, more + 900 + ci * 50 + b * 7);
      if (len >= 2) pluck(lead2, w.timbre, rung(step - 2), t0 + swung(b + 0.5) * beat, 0.4, more + 1700 + ci * 50 + b * 7);
      b += len;
    }
    // ---- counter ----
    if (w.id === 4) {
      // lo-fi kit: soft kick on 1 and 3, brushed snare on 2 and 4, swung hats
      for (let bar = 0; bar < 2; bar++) {
        const tb = t0 + bar * 4 * beat;
        drum.kick(counter, tb, 0.8); drum.kick(counter, tb + 2.5 * beat + w.swing * beat * 0.5, 0.55);
        drum.brush(counter, tb + beat, 0.5, more + ci * 9 + bar); drum.brush(counter, tb + 3 * beat, 0.55, more + ci * 9 + bar + 3);
        for (let e = 0; e < 8; e++) drum.hat(counter, tb + swung(e / 2) * beat, e % 2 ? 0.14 : 0.22, more + ci * 70 + bar * 8 + e);
      }
    } else {
      // broken chords in eighths, an octave under the melody
      const alt: Timbre = w.timbre === 'musicbox' ? 'glock' : w.timbre === 'kalimba' ? 'musicbox' : w.timbre === 'piano' ? 'kalimba' : 'musicbox';
      const up = tones.map((n) => n + (w.root < 56 ? 12 : 0));
      const pat = part === 'b' ? [0, 2, 1, 2, 0, 1, 2, 1] : [0, 1, 2, 1, 0, 2, 1, 2];
      for (let e = 0; e < 16; e++) if (e % 8 !== 7) pluck(counter, alt, up[pat[e % 8] % up.length], t0 + swung(e / 2) * beat, e % 2 ? 0.42 : 0.6, more + ci * 30 + e);
    }
    // ---- sparkle ----
    for (let e = 0; e < 16; e++) {
      if (w.id === 2) drum.shaker(sparkle, t0 + swung(e / 2) * beat, e % 2 ? 0.5 : 0.28, more + ci * 40 + e);
      if (w.id === 4 && e % 2) drum.hat(sparkle, t0 + swung(e / 2 + 0.25) * beat, 0.12, more + ci * 41 + e);
      if (r() < (w.id === 2 ? 0.2 : 0.34)) pluck(sparkle, w.id === 5 || w.id === 1 ? 'glock' : 'musicbox', tones[Math.floor(r() * tones.length)] + 24 + (w.root < 56 ? 12 : 0), t0 + swung(e / 2) * beat, 0.3 + r() * 0.25, more + ci * 60 + e);
    }
  });

  // character per world
  let bedOut = bed, leadOut = lead, lead2Out = lead2;
  if (w.id === 4) {
    bedOut = bitcrush(wobble(bed, 0.4, 0.0012), 12, 2);
    leadOut = wobble(biquad(lead, 'lp', 3000, 0.7), 0.4, 0.0012);
    lead2Out = wobble(biquad(lead2, 'lp', 3000, 0.7), 0.4, 0.0012);
  }
  if (w.id === 3) { // rain against the window, in the bed
    const rain = buf(loop);
    noise(rain, { dur: loop, amp: 0.05, seed: more + 77, pink: true });
    mix(bedOut, biquad(biquad(rain, 'hp', 1800, 0.7), 'lp', 7000, 0.7), 1);
    for (let k = 0; k < 260; k++) noise(bedOut, { start: r() * loop, dur: 0.003, amp: 0.05 + 0.1 * r(), seed: more + 300 + k });
  }
  const room = (x: Buf, wet: number) => loopWrap(reverb(x, wet, 1.1, 0.45), loop);
  return {
    bed: biquad(room(bedOut, 0.2), 'hp', 110, 0.7),
    lead: room(leadOut, 0.26),
    lead2: room(lead2Out, 0.26),
    counter: w.id === 4 ? loopWrap(gain(counter, 1), loop) : room(counter, 0.22),
    sparkle: room(sparkle, 0.3),
  };
}

/** A short phrase in a world's lead timbre: notes are [semitones above C5, start in seconds, loudness]. */
export function phrase(timbre: Timbre, notes: [number, number, number?][], tail = 1.4, wet = 0.2): Buf {
  const last = Math.max(...notes.map((n) => n[1]));
  const out = buf(last + tail);
  notes.forEach(([semi, at, amp], i) => pluck(out, timbre, 72 + semi, at, amp ?? 0.9, i * 13 + 5));
  return reverb(out, wet, 0.9, 0.45);
}
