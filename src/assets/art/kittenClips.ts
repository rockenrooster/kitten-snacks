/**
 * Kitten and Mama animation as code (art bible 5.4 - 5.6).
 * A clip is a function of time that fills a Pose: one transform per body part plus the face.
 * Clips are sampled at 30 frames a second into the pose texture by critters.ts; nothing here
 * touches three.js, so the clips can also be inspected or tested in Node.
 */

export const PART = { body: 0, head: 1, earL: 2, earR: 3, tail: 4, pawFL: 5, pawFR: 6, pawBL: 7, pawBR: 8 } as const;
export const PART_COUNT = 9;
export const FPS = 30;

/** Local transform of one part about its pivot: move, turn (radians, applied x then y then z), scale. */
export interface Xf {
  x: number; y: number; z: number;
  rx: number; ry: number; rz: number;
  sx: number; sy: number; sz: number;
}
export interface Pose {
  /** whole kitten: scale is about the feet, rotation about the belly */
  root: Xf;
  parts: Xf[];
  /** 0 open, 1 happy arcs, 2 sleepy, 3 sad, 4 wide (surprised) */
  eyes: number;
  /** 0 closed .. 1 open (the mew) */
  mouth: number;
}
export const EYES = { open: 0, happy: 1, sleepy: 2, sad: 3, wide: 4 } as const;

const xf = (): Xf => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 });
export const newPose = (): Pose => ({ root: xf(), parts: Array.from({ length: PART_COUNT }, xf), eyes: 0, mouth: 0 });
export function resetPose(p: Pose): void {
  for (const t of [p.root, ...p.parts]) Object.assign(t, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 });
  p.eyes = 0;
  p.mouth = 0;
}

export interface Clip {
  id: string;
  duration: number;
  loop: boolean;
  pose(t: number, p: Pose): void;
}

// ---- helpers ----------------------------------------------------------------------------------
const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => { const k = clamp01(v); return k * k * (3 - 2 * k); };
/** 0 before a, 1 after b */
const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
/** 1 inside [a, b], with soft edges of length e */
const window = (t: number, a: number, b: number, e = 0.06) => ramp(t, a - e, a) * (1 - ramp(t, b, b + e));
const outBack = (v: number) => { const k = clamp01(v) - 1; return 1 + k * k * (2.7 * k + 1.7); };

/** Squash and stretch that keeps the volume: s > 1 is tall and thin. */
function stretch(p: Pose, s: number): void {
  p.root.sy *= s;
  p.root.sx *= 1 / Math.sqrt(s);
  p.root.sz *= 1 / Math.sqrt(s);
}
const { body, head, earL, earR, tail, pawFL, pawFR, pawBL, pawBR } = PART;

/** Ears and tail trail the head and body: call with the same phase, a little late. */
function ears(p: Pose, back: number, twitch = 0): void {
  p.parts[earL].rx = -back; p.parts[earR].rx = -back;
  p.parts[earL].rz = twitch; p.parts[earR].rz = -twitch;
}
function breathe(p: Pose, t: number, rate = 0.5, amount = 0.035): void {
  const b = sin(t * TAU * rate);
  p.parts[body].sy *= 1 + b * amount; p.parts[body].sx *= 1 + b * amount * 0.6;
  p.parts[head].y += b * amount * 0.25;
}

function cuddle(t: number, p: Pose): void {
  const k = sin(t * TAU / 1.6);
  breathe(p, t, 0.625);
  p.root.rz = 0.3 + k * 0.05; p.root.x = 0.06;
  p.parts[head].rz = 0.3 + k * 0.12; p.parts[head].rx = 0.15; p.parts[head].x = 0.03 * k;
  p.parts[tail].rz = sin(t * TAU / 0.8) * 0.3; p.parts[tail].rx = 0.4;
  ears(p, 0.2);
  p.eyes = EYES.happy;
}

/** The pose as seen in a mirror (left for right): the kitten's sides swap, sideways moves and turns change sign. */
function mirror(p: Pose): void {
  for (const [a, b] of [[earL, earR], [pawFL, pawFR], [pawBL, pawBR]]) {
    const t = p.parts[a];
    p.parts[a] = p.parts[b];
    p.parts[b] = t;
  }
  for (const x of [p.root, ...p.parts]) {
    x.x = -x.x;
    x.ry = -x.ry;
    x.rz = -x.rz;
  }
}

// ---- kitten clips -----------------------------------------------------------------------------
export const KITTEN_CLIPS: Clip[] = [
  {
    id: 'idle', duration: 2.0, loop: true,
    pose(t, p) {
      breathe(p, t);
      p.parts[head].rx = -0.26;                           // chin up: the camera looks down on them
      p.parts[head].rz = sin(t * TAU * 0.5) * 0.05;
      p.parts[tail].rz = sin(t * TAU) * 0.35; p.parts[tail].rx = 0.1 + sin(t * TAU * 0.5) * 0.1;
      ears(p, 0, window(t, 1.2, 1.32, 0.04) * 0.35);
      p.eyes = window(t, 0.9, 0.98, 0.03) > 0.5 ? EYES.happy : EYES.open;
    },
  },
  {
    id: 'look_up', duration: 1.6, loop: true,
    pose(t, p) {
      breathe(p, t, 0.625);
      const k = sin(t * TAU / 1.6);
      p.parts[head].rx = -0.5 + k * 0.04; p.parts[head].rz = 0.22 * k; p.parts[head].ry = 0.12 * k;
      p.parts[tail].rz = sin(t * TAU * 1.25) * 0.5;
      ears(p, -0.1, 0.08 * k);
      p.eyes = EYES.wide;
    },
  },
  {
    id: 'peek_knead', duration: 1.2, loop: true,
    pose(t, p) {
      const k = t / 1.2;
      const l = Math.max(0, sin(k * TAU)), r = Math.max(0, sin(k * TAU + Math.PI));
      p.root.rx = -0.25;
      p.parts[pawFL].y = 0.18 + l * 0.07; p.parts[pawFL].z = 0.06; p.parts[pawFL].rx = -0.6 - l * 0.3;
      p.parts[pawFR].y = 0.18 + r * 0.07; p.parts[pawFR].z = 0.06; p.parts[pawFR].rx = -0.6 - r * 0.3;
      p.parts[head].y = 0.02 + (l + r) * 0.012; p.parts[head].rx = -0.28; p.parts[head].rz = (l - r) * 0.09;
      p.parts[tail].rz = sin(k * TAU * 2) * 0.4;
      ears(p, 0, (l - r) * 0.1);
      p.eyes = window(k, 0.55, 0.62, 0.02) > 0.5 ? EYES.happy : EYES.open;
    },
  },
  {
    id: 'tumble', duration: 0.6, loop: false,
    pose(t, p) {
      const k = clamp01(t / 0.42);
      p.root.rx = smooth(k) * TAU;                       // one forward roll
      p.root.y = sin(k * Math.PI) * 0.34;
      p.root.z = 0;
      const land = window(t, 0.42, 0.5, 0.03);
      stretch(p, 1 - 0.22 * land + 0.1 * sin(k * Math.PI));
      const shake = window(t, 0.48, 0.6, 0.02) * sin(t * 90) * 0.18;  // the shake after landing
      p.parts[head].rz = shake; p.parts[body].rz = -shake * 0.5;
      for (const i of [pawFL, pawFR, pawBL, pawBR]) { p.parts[i].y = 0.04 * (1 - land); p.parts[i].rx = 0.5 * (1 - k); }
      ears(p, 0.5 * (1 - k), shake);
      p.parts[tail].rx = -0.6 * (1 - k);
      p.eyes = t < 0.42 ? EYES.happy : EYES.wide;
    },
  },
  {
    id: 'scamper', duration: 0.32, loop: true,
    pose(t, p) {
      const k = (t / 0.32) % 1;
      const air = sin(k * Math.PI);                       // 0 on the ground, 1 at the top of the bound
      p.root.y = air * 0.2;
      stretch(p, 0.78 + 0.5 * air);
      p.root.rx = cos(k * Math.PI) * 0.2;
      const f = cos(k * Math.PI);                         // front and back paws scissor
      p.parts[pawFL].rx = -f * 0.9; p.parts[pawFR].rx = -f * 0.9 + 0.2;
      p.parts[pawBL].rx = f * 0.9; p.parts[pawBR].rx = f * 0.9 - 0.2;
      p.parts[pawFL].z = f * 0.05; p.parts[pawFR].z = f * 0.05; p.parts[pawBL].z = -f * 0.05; p.parts[pawBR].z = -f * 0.05;
      p.parts[head].rx = -0.12 - air * 0.1;
      ears(p, 0.55 + 0.25 * sin((k - 0.12) * TAU));
      p.parts[tail].rx = -0.55 + sin((k - 0.15) * TAU) * 0.3;
    },
  },
  {
    id: 'wiggle', duration: 0.36, loop: false,
    pose(t, p) {
      const k = clamp01(t / 0.36);
      const down = ramp(t, 0, 0.09);
      const w = sin(k * TAU * 3) * down;                  // three hip swings
      p.root.rx = 0.38 * down;                            // chest down, rear up
      p.parts[body].rz = w * 0.2; p.parts[body].x = w * 0.03;
      p.parts[head].rx = -0.42 * down; p.parts[head].rz = -w * 0.08; p.parts[head].y = -0.02 * down;
      p.parts[tail].rz = -w * 1.1; p.parts[tail].rx = -0.5 * down;
      p.parts[pawBL].x = w * 0.02; p.parts[pawBR].x = w * 0.02;
      ears(p, -0.15 * down, w * 0.1);
      p.eyes = EYES.wide;
    },
  },
  {
    id: 'pounce', duration: 0.26, loop: false,
    pose(t, p) {
      const k = clamp01(t / 0.2);
      const arc = sin(k * Math.PI);
      p.root.y = arc * 0.42;
      p.root.rx = 0.5 * cos(k * Math.PI);
      const land = window(t, 0.2, 0.26, 0.02);
      stretch(p, 1 + 0.32 * arc - 0.28 * land);
      p.parts[pawFL].rx = -1.0 * (1 - k); p.parts[pawFR].rx = -1.0 * (1 - k);
      p.parts[pawBL].rx = 0.9 * arc; p.parts[pawBR].rx = 0.9 * arc;
      ears(p, 0.6 * arc);
      p.parts[tail].rx = -0.7 * arc;
      p.eyes = EYES.wide;
    },
  },
  {
    id: 'nibble', duration: 0.36, loop: true,
    pose(t, p) {
      const k = (t / 0.36) % 1;
      const bob = Math.abs(sin(k * TAU));                 // two head-bobs
      p.root.rx = 0.2;
      p.parts[head].rx = 0.32 + bob * 0.2; p.parts[head].y = -0.04 - bob * 0.03; p.parts[head].z = 0.02;
      p.parts[head].sx = 1 + bob * 0.07; p.parts[head].sy = 1 - bob * 0.05;   // cheeks puff
      p.parts[tail].rz = sin(k * TAU) * 0.3; p.parts[tail].rx = 0.25;
      ears(p, 0.12 + bob * 0.12);
      p.eyes = EYES.happy; p.mouth = bob;
    },
  },
  {
    id: 'sneeze', duration: 0.5, loop: false,
    pose(t, p) {
      const inh = window(t, 0.02, 0.22, 0.05);            // lean back
      const snap = window(t, 0.25, 0.33, 0.02);           // snap forward
      const rec = window(t, 0.33, 0.44, 0.03);
      p.root.rx = -0.3 * inh + 0.45 * snap;
      p.root.y = rec * 0.1; p.root.z = -rec * 0.03;
      p.parts[head].rx = -0.45 * inh + 0.6 * snap; p.parts[head].sy = 1 + 0.08 * inh - 0.1 * snap;
      ears(p, -0.2 * inh + 0.9 * snap, 0.25 * snap);
      p.parts[tail].rx = -0.8 * snap;
      stretch(p, 1 + 0.08 * inh - 0.14 * snap);
      p.eyes = snap > 0.3 || rec > 0.5 ? EYES.happy : inh > 0.3 ? EYES.sleepy : EYES.open;
      p.mouth = snap;
    },
  },
  {
    id: 'full_sit', duration: 2.0, loop: true,
    pose(t, p) {
      breathe(p, t, 0.5, 0.05);
      p.root.rx = -0.3 + sin(t * TAU * 0.5) * 0.03;       // sitting back on a round belly
      p.root.rz = sin(t * TAU * 0.5 + 1) * 0.04;
      p.parts[head].rx = 0.22; p.parts[head].rz = sin(t * TAU * 0.5) * 0.06;
      p.parts[pawFL].rx = -0.5; p.parts[pawFR].rx = -0.5; p.parts[pawFL].y = 0.1; p.parts[pawFR].y = 0.1;
      p.parts[tail].rz = sin(t * TAU * 0.5) * 0.2; p.parts[tail].rx = 0.6;
      ears(p, 0.1);
      p.eyes = window(t % 2, 0.6, 1.5, 0.2) > 0.5 ? EYES.happy : EYES.sleepy;
    },
  },
  {
    id: 'waddle', duration: 0.6, loop: true,
    pose(t, p) {
      const k = (t / 0.6) % 1;
      const s = sin(k * TAU);
      p.root.rz = s * 0.16; p.root.x = s * 0.035; p.root.y = Math.abs(cos(k * TAU)) * 0.025;
      p.root.rx = -0.08;
      p.parts[pawFL].rx = s * 0.45; p.parts[pawFR].rx = -s * 0.45; p.parts[pawBL].rx = -s * 0.4; p.parts[pawBR].rx = s * 0.4;
      p.parts[head].rz = -s * 0.1; p.parts[head].rx = 0.1;
      p.parts[tail].rz = -sin((k - 0.1) * TAU) * 0.5; p.parts[tail].rx = 0.3;
      ears(p, 0.1, -s * 0.06);
      p.eyes = EYES.sleepy;
    },
  },
  {
    id: 'hop_in', duration: 0.4, loop: false,
    pose(t, p) {
      const k = clamp01(t / 0.32);
      const arc = sin(k * Math.PI);
      p.root.y = arc * 0.55; p.root.rx = 0.3 * cos(k * Math.PI);
      const land = window(t, 0.32, 0.4, 0.02);
      stretch(p, 1 + 0.28 * arc - 0.2 * land);
      for (const i of [pawFL, pawFR, pawBL, pawBR]) p.parts[i].rx = (i === pawFL || i === pawFR ? -0.7 : 0.7) * arc;
      ears(p, 0.5 * arc);
      p.parts[tail].rx = -0.5 * arc;
      p.eyes = EYES.sleepy;
    },
  },
  {
    id: 'curl_sleep', duration: 2.4, loop: true,
    pose(t, p) {
      const b = sin(t * TAU / 2.4);
      p.root.sy = 0.72 + b * 0.03; p.root.sx = 1.14 - b * 0.012; p.root.sz = 1.1 - b * 0.012;
      p.root.ry = 0.5;
      p.parts[head].rx = 0.75; p.parts[head].y = -0.2; p.parts[head].z = 0.02; p.parts[head].rz = 0.35; p.parts[head].ry = 0.5;
      p.parts[tail].rx = 1.9; p.parts[tail].ry = -1.2; p.parts[tail].y = -0.1; p.parts[tail].sy = 1.5;
      for (const i of [pawFL, pawFR, pawBL, pawBR]) { p.parts[i].sy = 0.5; p.parts[i].y = 0.02; }
      ears(p, 0.25, 0.1 + window(t, 1.5, 1.62, 0.03) * 0.3);
      p.eyes = EYES.happy;
    },
  },
  {
    id: 'zoomies', duration: 0.24, loop: true,
    pose(t, p) {
      const k = (t / 0.24) % 1;
      const air = sin(k * Math.PI);
      p.root.y = air * 0.12; p.root.rx = 0.25 + cos(k * Math.PI) * 0.12; p.root.rz = 0.22;   // low, leaning into the turn
      stretch(p, 0.72 + 0.4 * air);
      const f = cos(k * Math.PI);
      p.parts[pawFL].rx = -f * 1.2; p.parts[pawFR].rx = -f * 1.2 + 0.3; p.parts[pawBL].rx = f * 1.2; p.parts[pawBR].rx = f * 1.2 - 0.3;
      p.parts[head].rx = -0.3;
      ears(p, 0.9);
      p.parts[tail].rx = -1.0; p.parts[tail].rz = sin(k * TAU) * 0.2;                          // tail straight up
      p.eyes = EYES.wide;
    },
  },
  {
    id: 'hop_joy', duration: 0.5, loop: false,
    pose(t, p) {
      const pre = window(t, 0, 0.1, 0.02);
      const k = clamp01((t - 0.1) / 0.32);
      const arc = t > 0.1 ? sin(k * Math.PI) : 0;
      const land = window(t, 0.42, 0.5, 0.02);
      p.root.y = arc * 0.5;
      stretch(p, 1 - 0.25 * pre + 0.3 * arc - 0.2 * land);
      p.root.ry = arc * sin(t * 40) * 0.25;                                                    // wiggle at the top
      p.parts[pawFL].rz = -1.1 * arc; p.parts[pawFR].rz = 1.1 * arc; p.parts[pawFL].y = 0.1 * arc; p.parts[pawFR].y = 0.1 * arc;
      p.parts[head].rx = -0.35 * arc;
      ears(p, -0.2 * arc, 0.15 * arc);
      p.parts[tail].rx = -0.8 * arc;
      p.eyes = EYES.happy; p.mouth = arc;
    },
  },
  {
    // Leaning to its right, the head tilted onto a friend's (the Playroom sits two side by side, cheek to cheek)
    id: 'cuddle', duration: 1.6, loop: true,
    pose: cuddle,
  },
  {
    // The same lean to its left, for the friend on that side (owner, 2026-12-06: face to face, the two tilted heads
    // "kind of looks like they are making out")
    id: 'cuddle_l', duration: 1.6, loop: true,
    pose(t, p) {
      cuddle(t, p);
      mirror(p);
    },
  },
  {
    id: 'droop', duration: 1.2, loop: false,
    pose(t, p) {
      const k = smooth(t / 0.7);
      p.root.sy = 1 - 0.08 * k; p.root.sx = 1 + 0.04 * k;
      p.parts[head].rx = 0.5 * k; p.parts[head].y = -0.07 * k;
      p.parts[earL].rz = 0.75 * k; p.parts[earR].rz = -0.75 * k; p.parts[earL].rx = 0.3 * k; p.parts[earR].rx = 0.3 * k;
      p.parts[tail].rx = 1.2 * k; p.parts[tail].sy = 1 - 0.1 * k;
      p.eyes = EYES.sad;
    },
  },
  {
    id: 'sad_mew', duration: 0.8, loop: false,
    pose(t, p) {
      const up = window(t, 0.12, 0.52, 0.1);
      p.root.sy = 0.92; p.root.sx = 1.04;
      p.parts[head].rx = 0.5 - 0.85 * up; p.parts[head].y = -0.07 + 0.05 * up;
      p.parts[earL].rz = 0.75 - 0.2 * up; p.parts[earR].rz = -0.75 + 0.2 * up; p.parts[earL].rx = 0.3; p.parts[earR].rx = 0.3;
      p.parts[tail].rx = 1.2;
      p.eyes = EYES.sad; p.mouth = window(t, 0.2, 0.48, 0.06);
    },
  },
  {
    id: 'stretch', duration: 0.9, loop: false,
    pose(t, p) {
      const k = window(t, 0.1, 0.62, 0.14);
      p.root.rx = 0.45 * k; p.root.sz = 1 + 0.25 * k; p.root.sy = 1 - 0.1 * k;
      p.parts[pawFL].z = 0.12 * k; p.parts[pawFR].z = 0.12 * k; p.parts[pawFL].rx = -1.0 * k; p.parts[pawFR].rx = -1.0 * k;
      p.parts[head].rx = -0.5 * k; p.parts[head].y = -0.05 * k;
      p.parts[tail].rx = -0.9 * k;
      ears(p, 0.3 * k);
      p.eyes = k > 0.3 ? EYES.happy : EYES.sleepy; p.mouth = k * 0.8;
    },
  },
  {
    id: 'pet', duration: 0.7, loop: false,
    pose(t, p) {
      const k = window(t, 0.05, 0.55, 0.12);
      p.root.sy = 1 - 0.1 * k; p.root.sx = 1 + 0.05 * k;
      p.parts[head].rx = -0.3 * k; p.parts[head].rz = 0.3 * k * sin(t * 9); p.parts[head].y = -0.02 * k;
      p.parts[earL].rz = 0.4 * k; p.parts[earR].rz = -0.4 * k;
      p.parts[tail].rz = sin(t * 26) * 0.6 * k; p.parts[tail].rx = -0.4 * k;
      p.eyes = EYES.happy;
    },
  },
  {
    // Head bonk (juice 57): two kittens walk into each other. t = 0 is the touch; the game slides the kitten back
    // 0.3 kitten heights during 0.08..0.38 s. Squash on the forehead, rocked back on the rump with a rolling head and
    // wide eyes until 1.25 s (longer since 2026-11-27: the owner missed the bonks), a quick shake, done.
    id: 'bonk', duration: 1.5, loop: false,
    pose(t, p) {
      const hit = window(t, 0, 0.07, 0.02);
      const back = window(t, 0.12, 1.22, 0.08);
      const shake = window(t, 1.27, 1.42, 0.04);
      const wob = sin(t * TAU * 2.2);
      p.root.rx = 0.1 * hit - 0.32 * back;
      p.root.rz = 0.07 * wob * back;
      p.root.y = 0.05 * window(t, 0.1, 0.26, 0.06);
      stretch(p, 1 - 0.14 * hit + 0.05 * window(t, 0.1, 0.24, 0.05));
      p.parts[head].sz = 1 - 0.18 * hit; p.parts[head].sy = 1 + 0.08 * hit;
      p.parts[head].rx = 0.14 * hit - 0.2 * back;
      p.parts[head].rz = 0.22 * wob * back + 0.35 * sin(t * TAU * 9) * shake;
      p.parts[head].ry = 0.15 * cos(t * TAU * 2.2) * back;
      p.parts[earL].rz = 0.9 * hit + 0.5 * back; p.parts[earR].rz = -0.9 * hit - 0.5 * back;
      p.parts[earL].rx = 0.3 * hit; p.parts[earR].rx = 0.3 * hit;
      p.parts[pawFL].rx = -0.45 * back; p.parts[pawFR].rx = -0.45 * back; p.parts[pawFL].y = 0.08 * back; p.parts[pawFR].y = 0.08 * back;
      p.parts[tail].rx = 0.6 * back - 0.8 * hit; p.parts[tail].rz = wob * 0.3 * back;
      p.eyes = t < 0.12 ? EYES.happy : t < 1.26 ? EYES.wide : EYES.open;
      p.mouth = 0.5 * window(t, 0.06, 0.3, 0.05);
    },
  },
  {
    // Snuggling down into the cuddle pile (juice 33): two sleepy kneads and a yawn on the spot, then the kitten sinks
    // and curls. Its last frame is exactly the first frame of `curl_sleep`, so the game cuts to that clip at time 0.
    id: 'snuggle', duration: 1.0, loop: false,
    pose(t, p) {
      const k = ramp(t, 0.4, 0.92);                     // 0 standing .. 1 curled
      const up = 1 - k;
      const knead = sin(t * TAU * 2.5) * window(t, 0.02, 0.4, 0.05);
      const yawn = window(t, 0.12, 0.42, 0.08);
      p.root.sy = 1 - 0.28 * k; p.root.sx = 1 + 0.14 * k; p.root.sz = 1 + 0.1 * k;
      p.root.ry = 0.5 * k; p.root.rz = 0.07 * knead;
      p.root.y = 0.02 * Math.abs(knead);
      p.parts[head].rx = 0.75 * k - 0.3 * yawn; p.parts[head].y = -0.2 * k; p.parts[head].z = 0.02 * k;
      p.parts[head].rz = 0.35 * k - 0.08 * knead * up; p.parts[head].ry = 0.5 * k;
      p.parts[tail].rx = 1.9 * k + 0.4 * up; p.parts[tail].ry = -1.2 * k; p.parts[tail].y = -0.1 * k; p.parts[tail].sy = 1 + 0.5 * k;
      p.parts[tail].rz = 0.25 * knead;
      for (const i of [pawFL, pawFR, pawBL, pawBR]) { p.parts[i].sy = 1 - 0.5 * k; p.parts[i].y = 0.02 * k; }
      p.parts[pawFL].rx = -0.4 * Math.max(0, knead); p.parts[pawFR].rx = -0.4 * Math.max(0, -knead);
      ears(p, 0.25 * k + 0.3 * yawn, 0.1 * k);
      p.eyes = k > 0.5 || yawn > 0.4 ? EYES.happy : EYES.sleepy;
      p.mouth = 0.8 * yawn;
    },
  },
  {
    // Dozing in the basket pile: a squashed loaf, chin up so the camera sees the shut eyes. The head sinks to one
    // side for two seconds, the kitten catches itself (half-lids, an ear flick) and settles again. Stays inside the
    // sitting kitten's outline, so it can be used anywhere in a heap.
    id: 'doze', duration: 3.2, loop: true,
    pose(t, p) {
      breathe(p, t, 1 / 1.6, 0.05);
      const nod = ramp(t, 0.5, 2.3) * (1 - ramp(t, 2.4, 2.56));
      const wake = window(t, 2.5, 2.9, 0.04);
      p.root.sy = 0.93; p.root.sx = 1.04; p.root.sz = 1.04;
      p.parts[head].rx = -0.2 + 0.26 * nod; p.parts[head].rz = 0.12 + 0.18 * nod; p.parts[head].y = -0.02 - 0.03 * nod;
      const flick = window(t, 2.52, 2.62, 0.03) * 0.35;
      p.parts[earL].rz = 0.3 - flick; p.parts[earR].rz = -0.3 + flick; p.parts[earL].rx = 0.15; p.parts[earR].rx = 0.15;
      p.parts[tail].rx = 0.5; p.parts[tail].rz = sin(t * TAU / 3.2) * 0.1;
      for (const i of [pawFL, pawFR, pawBL, pawBR]) p.parts[i].sy = 0.7;
      p.eyes = wake > 0.5 ? EYES.sleepy : EYES.happy;
    },
  },

  // ---- the review of 2026-12-22: clips the Playroom asked for and the kittens did not have ----
  {
    // Held by the scruff: long and limp, the belly to the front, front paws curled at the chest, hind legs and tail
    // hanging and swinging after the hand; now and then a little kick. The head looks down at the table far below.
    id: 'dangle', duration: 2.4, loop: true,
    pose(t, p) {
      const w = (t * TAU) / 1.2;
      const kick = window(t, 1.35, 1.95, 0.1);
      const paddle = sin((t - 1.35) * TAU * 3.4) * kick;
      p.root.rx = -0.95 + 0.05 * sin(w * 0.5 + 1); p.root.rz = 0.13 * sin(w);
      stretch(p, 1.1);
      p.parts[head].rx = 0.72 + 0.06 * sin(w * 0.5); p.parts[head].rz = -0.1 * sin(w - 0.6); p.parts[head].y = 0.03;
      p.parts[pawFL].rx = -0.25 + 0.08 * sin(w); p.parts[pawFR].rx = -0.25 - 0.08 * sin(w); p.parts[pawFL].y = 0.05; p.parts[pawFR].y = 0.05;
      p.parts[pawBL].rx = 0.55 + 0.5 * paddle; p.parts[pawBR].rx = 0.55 - 0.5 * paddle;
      p.parts[pawBL].rz = -0.16 * sin(w - 0.8); p.parts[pawBR].rz = -0.16 * sin(w - 0.8);
      p.parts[tail].rx = 1.15 + 0.1 * sin(w - 0.9); p.parts[tail].rz = -0.4 * sin(w - 1.2);
      ears(p, 0.28, 0.12 + 0.06 * sin(w));
      p.eyes = EYES.wide;
    },
  },
  {
    // Purring under a hand: leaning into it, head tilted and turning, eyes shut, front paws kneading, the whole kitten
    // humming.
    id: 'purr', duration: 1.6, loop: true,
    pose(t, p) {
      const k = (t * TAU) / 1.6;
      const l = Math.max(0, sin(k * 2)), r = Math.max(0, -sin(k * 2));
      const hum = sin(t * TAU * 7.5) * 0.012;
      p.root.rz = 0.09 + 0.03 * sin(k); p.root.x = 0.02;
      p.root.sy = 0.95 + hum; p.root.sx = 1.03 - hum;
      p.parts[head].rx = -0.2 - 0.05 * sin(k); p.parts[head].rz = 0.2 + 0.1 * sin(k); p.parts[head].ry = 0.14 * sin(k + 0.8);
      p.parts[pawFL].y = l * 0.05; p.parts[pawFL].rx = -0.35 * l; p.parts[pawFR].y = r * 0.05; p.parts[pawFR].rx = -0.35 * r;
      p.parts[tail].rx = -0.5; p.parts[tail].rz = 0.45 * sin(k - 0.5);
      ears(p, 0.16, 0.12);
      p.eyes = EYES.happy;
    },
  },
  {
    // The loaf: every paw tucked away, the tail wrapped round, a slow breath, an ear that keeps listening, one long blink.
    id: 'loaf', duration: 4.2, loop: true,
    pose(t, p) {
      breathe(p, t, 1 / 2.1, 0.045);
      p.root.sy = 0.86; p.root.sx = 1.07; p.root.sz = 1.03;
      p.parts[head].rx = -0.24; p.parts[head].rz = 0.05 * sin((t * TAU) / 4.2); p.parts[head].y = -0.035;
      for (const i of [pawFL, pawFR]) { p.parts[i].sy = 0.5; p.parts[i].z = -0.05; }
      for (const i of [pawBL, pawBR]) { p.parts[i].sy = 0.45; p.parts[i].z = 0.05; }
      p.parts[tail].rx = 1.7; p.parts[tail].ry = -1.1; p.parts[tail].y = -0.1; p.parts[tail].sy = 1.4;
      p.parts[tail].rz = 0.06 * sin((t * TAU) / 2.1);
      const swivel = window(t, 1.15, 1.5, 0.08);
      p.parts[earL].rz = 0.08; p.parts[earR].rz = -0.08 - 0.32 * swivel; p.parts[earR].ry = 0.5 * swivel;
      const lid = window(t, 2.5, 3.3, 0.22);
      p.eyes = lid > 0.75 ? EYES.happy : lid > 0.2 ? EYES.sleepy : EYES.open;
    },
  },
  {
    // Something tickles an ear: two quick flicks and a small shake of the head.
    id: 'ear_flick', duration: 0.7, loop: false,
    pose(t, p) {
      breathe(p, t);
      const f = window(t, 0.1, 0.15, 0.05) + window(t, 0.28, 0.33, 0.05);
      const shake = window(t, 0.42, 0.6, 0.05) * sin((t - 0.42) * TAU * 7);
      p.parts[head].rx = -0.26 + 0.04 * f; p.parts[head].rz = -0.1 * f + 0.14 * shake;
      p.parts[tail].rz = sin(t * TAU) * 0.35; p.parts[tail].rx = 0.1;
      p.parts[earL].rz = 0.75 * f; p.parts[earL].rx = 0.25 * f; p.parts[earR].rz = -0.08 * f;
      p.eyes = f > 0.4 ? EYES.happy : EYES.open;
    },
  },
  {
    // Washing: it sits, up comes a front paw, four licks, two wipes over the ear and down the face, and down again.
    id: 'groom', duration: 2.9, loop: false,
    pose(t, p) {
      breathe(p, t);
      const sit = ramp(t, 0, 0.25) * (1 - ramp(t, 2.6, 2.88));
      const up = ramp(t, 0.18, 0.45) * (1 - ramp(t, 2.42, 2.75));
      const lick = window(t, 0.5, 1.4, 0.1);
      const lk = 0.5 - 0.5 * cos((t - 0.5) * TAU * 3.6);
      const wipe = window(t, 1.52, 2.4, 0.1);
      const wp = 0.5 - 0.5 * cos((t - 1.52) * TAU * 2.2);
      p.root.rx = -0.2 * sit; p.root.sy = 1 - 0.05 * sit; p.root.rz = -0.05 * up;
      const pw = p.parts[pawFR];
      pw.y = 0.2 * up + 0.24 * wipe * wp; pw.z = 0.3 * up - 0.04 * wipe * wp; pw.x = 0.06 * lick - 0.1 * wipe * wp; pw.rx = -0.9 * up; pw.rz = 0.5 * wipe * wp;
      const h = p.parts[head];
      h.rx = -0.1 * (1 - up) + 0.12 * lick + 0.16 * lick * lk + 0.2 * wipe; h.ry = -0.2 * up; h.rz = 0.05 * lick - 0.3 * wipe * wp;
      p.parts[earR].rz = -0.6 * wipe * wp; p.parts[earR].rx = 0.3 * wipe * wp; p.parts[earL].rx = -0.1 * up;
      p.parts[tail].rx = 0.5 * sit; p.parts[tail].rz = 0.3 * sin(t * TAU * 0.7);
      p.mouth = 0.45 * lick * lk;
      p.eyes = up > 0.4 ? EYES.happy : EYES.open;
    },
  },
  {
    // A real yawn: a breath in, chin up, mouth wide, eyes squeezed shut, a shiver, two smacks of the lips.
    id: 'yawn', duration: 1.6, loop: false,
    pose(t, p) {
      const inh = ramp(t, 0.02, 0.4) * (1 - ramp(t, 0.95, 1.15));
      const o = window(t, 0.36, 0.86, 0.18);
      const shiver = window(t, 0.62, 0.92, 0.06) * sin(t * TAU * 11) * 0.03;
      const smack = window(t, 1.15, 1.45, 0.04) * Math.abs(sin((t - 1.15) * TAU * 3.2));
      stretch(p, 1 + 0.07 * inh - 0.05 * window(t, 1.02, 1.12, 0.06));
      p.root.rz = shiver;
      p.parts[head].rx = -0.14 - 0.44 * o; p.parts[head].y = 0.025 * o; p.parts[head].rz = 0.07 * o + shiver;
      p.parts[pawFL].z = 0.05 * o; p.parts[pawFR].z = 0.05 * o;
      p.parts[tail].rx = 0.1 - 0.7 * o; p.parts[tail].rz = 0.15 * sin(t * TAU);
      ears(p, 0.45 * o, 0.2 * o);
      p.eyes = o > 0.25 ? EYES.happy : t > 0.9 || t < 0.2 ? EYES.sleepy : EYES.open;
      p.mouth = o + 0.3 * smack;
    },
  },
  {
    // Lapping milk: head low over the bowl, quick little dips, the tail up and content.
    id: 'lap', duration: 0.54, loop: true,
    pose(t, p) {
      const k = (t / 0.54) * TAU;
      const dip = 0.5 - 0.5 * cos(k * 2);
      p.root.rx = 0.26; p.root.sy = 0.96;
      p.parts[head].rx = 0.36 + 0.13 * dip; p.parts[head].y = -0.06 - 0.03 * dip; p.parts[head].z = 0.04 + 0.01 * dip;
      p.parts[tail].rx = -0.75; p.parts[tail].rz = 0.3 * sin(k);
      ears(p, 0.05 + 0.06 * dip, 0.05);
      p.eyes = EYES.happy; p.mouth = 0.25 + 0.5 * dip;
    },
  },

  // ---- between two poses (owner, 2026-12-22: "transition animations are missing") ----
  {
    // Waking up: out of `curl_sleep` (it begins on that clip's first frame) the head comes up, sleepy; the front paws
    // push, then the hind ones with the rump in the air; a shake, and it stands.
    id: 'get_up', duration: 0.85, loop: false,
    pose(t, p) {
      const c = 1 - ramp(t, 0.24, 0.6);                  // 1 curled .. 0 standing
      const lift = ramp(t, 0.02, 0.26);                  // the head, first
      const push = window(t, 0.34, 0.44, 0.12);
      const rump = window(t, 0.52, 0.6, 0.1);
      const shake = window(t, 0.66, 0.8, 0.04) * sin((t - 0.66) * TAU * 8);
      p.root.sy = 1 - 0.28 * c; p.root.sx = 1 + 0.14 * c; p.root.sz = 1 + 0.1 * c + 0.08 * rump;
      p.root.ry = 0.5 * c; p.root.rx = -0.22 * push + 0.26 * rump; p.root.rz = 0.03 * shake;
      const h = p.parts[head];
      h.rx = 0.75 * c * (1 - lift) - 0.12 * lift - 0.2 * rump; h.y = -0.2 * c * (1 - 0.55 * lift); h.z = 0.02 * c;
      h.rz = 0.35 * c * (1 - 0.6 * lift) + 0.16 * shake; h.ry = 0.5 * c * (1 - 0.6 * lift);
      p.parts[tail].rx = 1.9 * c - 0.7 * rump; p.parts[tail].ry = -1.2 * c; p.parts[tail].y = -0.1 * c; p.parts[tail].sy = 1 + 0.5 * c;
      for (const i of [pawFL, pawFR, pawBL, pawBR]) { p.parts[i].sy = 1 - 0.5 * c; p.parts[i].y = 0.02 * c; }
      p.parts[pawFL].z = 0.07 * rump; p.parts[pawFR].z = 0.07 * rump;
      ears(p, 0.25 * c, 0.1 * c + 0.2 * Math.abs(shake));
      p.eyes = t < 0.12 ? EYES.happy : t < 0.68 ? EYES.sleepy : EYES.open;
      p.mouth = 0.5 * rump;
    },
  },
  {
    // Sitting (or loafing) down: the rump first, then the front settles after it with a little bounce.
    id: 'sit_down', duration: 0.36, loop: false,
    pose(t, p) {
      const rear = window(t, 0.06, 0.16, 0.07);
      const low = ramp(t, 0.04, 0.24);
      const bounce = window(t, 0.22, 0.27, 0.05);
      p.root.rx = -0.26 * rear; p.root.sy = 1 - 0.13 * low - 0.06 * bounce; p.root.sx = 1 + 0.06 * low + 0.04 * bounce;
      p.parts[head].rx = -0.18 + 0.2 * rear; p.parts[head].y = -0.03 * low - 0.02 * bounce;
      p.parts[tail].rx = 0.2 + 0.9 * low; p.parts[tail].rz = 0.5 * sin(t * TAU * 2.6) * (1 - low);
      ears(p, 0.2 * bounce, 0.05);
      p.eyes = EYES.open;
    },
  },
  {
    // ... and up again from there: the front lifts, a little spring, the rump follows.
    id: 'rise', duration: 0.32, loop: false,
    pose(t, p) {
      const low = 1 - ramp(t, 0.02, 0.2);
      const spring = window(t, 0.16, 0.2, 0.07);
      p.root.rx = -0.14 * window(t, 0.05, 0.1, 0.06) + 0.14 * spring; p.root.sy = 1 - 0.13 * low + 0.06 * spring; p.root.sx = 1 + 0.06 * low - 0.03 * spring;
      p.parts[head].rx = -0.2 - 0.06 * spring; p.parts[head].y = -0.03 * low;
      p.parts[tail].rx = 0.9 * low - 0.4 * spring;
      ears(p, -0.1 * spring);
      p.eyes = EYES.open;
    },
  },
  {
    // Stopping from a run: front paws braced, weight thrown back, then it tips forward over its toes and stands.
    id: 'skid', duration: 0.34, loop: false,
    pose(t, p) {
      const brake = 1 - ramp(t, 0.03, 0.17);
      const tip = window(t, 0.17, 0.21, 0.08);
      p.root.rx = -0.38 * brake + 0.2 * tip; p.root.sz = 1 + 0.12 * brake; p.root.sy = 1 - 0.1 * brake + 0.05 * tip;
      p.parts[pawFL].rx = -0.75 * brake; p.parts[pawFR].rx = -0.75 * brake; p.parts[pawFL].z = 0.06 * brake; p.parts[pawFR].z = 0.06 * brake;
      p.parts[pawBL].rx = -0.35 * brake; p.parts[pawBR].rx = -0.35 * brake;
      p.parts[head].rx = 0.2 * brake - 0.24 * (1 - brake) + 0.14 * tip;
      p.parts[tail].rx = -0.9 * brake + 0.15 * (1 - brake) - 0.35 * tip;
      ears(p, -0.35 * brake + 0.2 * tip);
      p.eyes = brake > 0.2 ? EYES.wide : EYES.open;
    },
  },
  {
    // Winding up to run: it drops back on its haunches, tail lashing, and goes.
    id: 'dash', duration: 0.2, loop: false,
    pose(t, p) {
      const k = ramp(t, 0, 0.1);
      p.root.rx = 0.16 * k; p.root.z = -0.09 * k; p.root.sy = 1 - 0.15 * k; p.root.sz = 1 + 0.07 * k;
      p.parts[head].rx = -0.3 * k; p.parts[head].z = 0.03 * k;
      p.parts[tail].rx = -0.4 * k; p.parts[tail].rz = 0.8 * k * sin(t * TAU * 5);
      ears(p, -0.15 * k);
      p.eyes = EYES.wide;
    },
  },
  {
    // A start: straight up on four stiff legs, back arched, tail like a bottle brush; down again, looking round.
    id: 'startle', duration: 0.5, loop: false,
    pose(t, p) {
      const k = clamp01((t - 0.02) / 0.26);
      const arc = sin(k * Math.PI);
      const land = window(t, 0.28, 0.34, 0.04);
      const puff = window(t, 0.03, 0.36, 0.08);
      p.root.y = 0.26 * arc; p.root.sy = 1 + 0.14 * arc - 0.14 * land; p.root.sz = 1 - 0.12 * arc + 0.06 * land; p.root.sx = 1 + 0.05 * land;
      for (const i of [pawFL, pawFR]) p.parts[i].rx = -0.3 * arc;
      for (const i of [pawBL, pawBR]) p.parts[i].rx = 0.3 * arc;
      p.parts[head].rx = -0.26 - 0.1 * arc; p.parts[head].ry = 0.35 * window(t, 0.36, 0.46, 0.05);
      p.parts[tail].rx = -1.0 * puff; p.parts[tail].sx = 1 + 0.7 * puff; p.parts[tail].sz = 1 + 0.7 * puff; p.parts[tail].sy = 1 + 0.15 * puff;
      ears(p, 0.6 * arc, 0.2 * arc);
      p.eyes = EYES.wide;
    },
  },
];

/**
 * How a pose goes over into another (owner, 2026-12-22: "transition animations are missing"). Every clip stands for one
 * of five ways to be; between two of them a short clip plays that ends where the next begins. Clips not listed stand on
 * their feet; the ones in the air (a pounce, a tumble, a hop) take off and land by themselves.
 */
export type Stance = 'stand' | 'run' | 'low' | 'curl' | 'air';
const STANCE: Record<string, Stance> = {
  scamper: 'run', zoomies: 'run', waddle: 'run',
  loaf: 'low', doze: 'low', full_sit: 'low', peek_knead: 'low',
  curl_sleep: 'curl',
  pounce: 'air', tumble: 'air', hop_in: 'air', dangle: 'air', startle: 'air', hop_joy: 'air', snuggle: 'air', get_up: 'air',
};
export const stanceOf = (clip: string): Stance => STANCE[clip] ?? 'stand';
/** The clip between two others, or '' when a cross-fade will do. `fast`: from or into a real run (not a trot). */
export function transitionClip(from: string, to: string, fast = false): KittenClipId | '' {
  const a = stanceOf(from), b = stanceOf(to);
  if (from === to || (a === b && a !== 'air') || (from === 'snuggle' && b === 'curl')) return '';
  if (a === 'curl') return 'get_up';
  if (b === 'air') return '';
  if (b === 'curl') return 'snuggle';
  if (a === 'run' && fast && b !== 'run') return 'skid';
  if (b === 'low') return 'sit_down';
  if (a === 'low') return 'rise';
  return b === 'run' && a === 'stand' && fast ? 'dash' : '';
}

// ---- Mama (a loafing grown cat; the same nine parts, her own pivots) ---------------------------
/** Mama's tail tip: her rig gives the part `pawBL` to the last two puffs of her tail, riding on `tail` (critters.ts). */
const tip = pawBL;
/** One breath. Every looping Mama clip lasts a whole number of breaths, so two of them blend in step on one clock. */
const BREATH = 3.5;

/**
 * What never stops while Mama lies there (reworked 2026-11-27; the owner found her "really stiff"): a breath with
 * weight (in a little faster than out; the belly stays on the floor, so the back and the head rise), the head and the
 * front paws following the chest half a beat late, her weight rolling slowly from haunch to haunch, and a tail that is
 * never quite still. `depth` scales the breath.
 */
function loaf(p: Pose, t: number, depth = 1): void {
  const ph = (t * TAU) / BREATH;
  const br = sin(ph + 0.45 * sin(ph));
  const late = sin(ph - 0.5 + 0.45 * sin(ph - 0.5));
  const b = p.parts[body];
  const up = 0.07 * br * depth;
  b.sy *= 1 + up; b.sx *= 1 + 0.6 * up; b.sz *= 1 + 0.25 * up;
  b.y += 0.3 * up;                                           // scaled about the middle of the body: keep the belly down
  p.parts[head].y += 0.032 * late * depth; p.parts[head].rx -= 0.04 * late * depth;
  p.parts[pawFL].y += 0.004 * late; p.parts[pawFR].y += 0.004 * late;
  const roll = sin((t * TAU) / (BREATH * 2));
  p.root.rz += 0.012 * roll;
  p.parts[tail].ry += 0.05 + 0.05 * sin((t * TAU) / (BREATH * 2) + 0.8);   // positive = away from her side
  p.parts[tail].y += 0.2 * up;
  p.parts[tip].ry += 0.14 + 0.14 * sin((t * TAU) / BREATH + 1.3);
  p.parts[tip].rx -= 0.07 + 0.05 * roll;                                   // negative = the tip lifts
}
/** Ears: `out` splays both (airplane ears), `fwd` pricks them forward (negative lays them back). */
function mamaEars(p: Pose, out: number, fwd: number): void {
  p.parts[earL].rz += out; p.parts[earR].rz -= out;
  p.parts[earL].rx += fwd * -1 + out * 0.6; p.parts[earR].rx += fwd * -1 + out * 0.6;
}
/** A steady look: the game blends these over `loaf` to turn her head (never her whole body). */
function gaze(id: string, ry: number, rx: number, rz: number, fwd: number): Clip {
  return {
    id, duration: BREATH * 2, loop: true,
    pose(t, p) {
      loaf(p, t);
      const w = TAU / (BREATH * 2);
      const h = p.parts[head];
      h.ry += ry + 0.04 * sin(t * w); h.rx += rx + 0.025 * sin(2 * t * w + 1); h.rz += rz + 0.02 * sin(t * w + 2);
      h.z += 0.02;
      mamaEars(p, 0, fwd);
      // the ear on the side she looks to opens toward it
      if (ry > 0) p.parts[earL].rz += 0.12; else if (ry < 0) p.parts[earR].rz -= 0.12;
      p.parts[tip].rx -= 0.22 * window(t, 2.9, 3.05, 0.08);
      p.eyes = EYES.open;                                    // open eyes blink by themselves (critters.ts)
    },
  };
}

export const MAMA_CLIPS: Clip[] = [
  {
    // The idle: four breaths, and in them a look to the side, a look down at the kittens, a doze with one slow blink,
    // ear flicks, tail-tip flicks and one shuffle of the paws, none of them on the beat.
    id: 'loaf', duration: BREATH * 4, loop: true,
    pose(t, p) {
      loaf(p, t);
      const w = TAU / (BREATH * 4);
      const h = p.parts[head];
      const side = window(t, 4.3, 5.9, 0.5);
      const down = window(t, 9.6, 10.5, 0.45);
      const doze = window(t, 11.6, 13.2, 0.5);
      h.ry += 0.13 * sin(t * w) + 0.07 * sin(2 * t * w + 1) + 0.38 * side;
      h.rx += 0.03 * sin(t * w + 2) + 0.02 * sin(3 * t * w) + 0.26 * down + 0.13 * doze;
      h.rz += 0.035 * sin(2 * t * w + 0.5) + 0.1 * side - 0.05 * doze;
      h.y -= 0.02 * doze;
      const lead = window(t, 4.05, 5.6, 0.3);                // the ear turns before the head does
      const flickL = window(t, 2.3, 2.36, 0.06) + window(t, 2.6, 2.66, 0.06);
      const flickR = window(t, 7.5, 7.57, 0.06);
      mamaEars(p, 0.12 * doze, -0.1 * doze + 0.08 * down);
      p.parts[earL].rz += 0.45 * flickL + 0.15 * lead; p.parts[earL].rx -= 0.2 * flickL;
      p.parts[earR].rz -= 0.45 * flickR; p.parts[earR].rx -= 0.2 * flickR;
      const tf = window(t, 3.1, 3.25, 0.08) + window(t, 8.3, 8.42, 0.07) + window(t, 8.7, 8.82, 0.07);
      p.parts[tip].rx -= 0.28 * tf; p.parts[tip].ry += 0.12 * tf;
      const kn = window(t, 6.7, 7.5, 0.15), st = sin(t * TAU * 1.25);
      p.parts[pawFL].z += 0.02 * kn * Math.max(0, st); p.parts[pawFL].y += 0.012 * kn * Math.max(0, st);
      p.parts[pawFR].z += 0.02 * kn * Math.max(0, -st); p.parts[pawFR].y += 0.012 * kn * Math.max(0, -st);
      p.eyes = window(t, 12.2, 12.75, 0.05) > 0.5 ? EYES.happy : doze > 0.5 ? EYES.sleepy : EYES.open;
    },
  },
  gaze('look_down', 0, 0.42, 0, 0.12),
  gaze('look_up', 0, -0.22, 0.12, 0.1),
  gaze('look_left', -0.72, 0.16, -0.09, 0.14),   // toward the left of the screen (the board, from where she lies)
  gaze('look_right', 0.72, 0.16, 0.09, 0.14),
  {
    id: 'worry', duration: BREATH, loop: true,
    pose(t, p) {
      loaf(p, t, 1.3);
      const h = p.parts[head];
      h.y += 0.04; h.rx += 0.2; h.ry += sin(t * TAU / (BREATH / 2)) * 0.2; h.rz += sin(t * TAU / BREATH) * 0.05;
      mamaEars(p, 0.4 + 0.03 * sin(t * TAU / (BREATH / 4)), 0);
      p.parts[tip].ry += 0.2 * (0.5 + 0.5 * sin(t * TAU / (BREATH / 4))); p.parts[tip].rx -= 0.1;
      p.eyes = EYES.sad;
    },
  },
  {
    id: 'purr', duration: BREATH, loop: true,
    pose(t, p) {
      loaf(p, t, 1.25);
      const tremble = sin(t * TAU * 12) * 0.004;
      p.root.y = tremble; p.parts[body].sx *= 1 + tremble * 2;
      p.parts[head].rx += 0.1; p.parts[head].rz += 0.1 + sin(t * TAU / BREATH) * 0.05;
      const st = sin(t * TAU / (BREATH / 2));                // kneading, slowly
      p.parts[pawFL].z += 0.03 * Math.max(0, st); p.parts[pawFL].y += 0.02 * Math.max(0, st);
      p.parts[pawFR].z += 0.03 * Math.max(0, -st); p.parts[pawFR].y += 0.02 * Math.max(0, -st);
      p.parts[tip].ry += 0.12 * (0.5 + 0.5 * sin(t * TAU / BREATH));
      mamaEars(p, 0.08, -0.12);
      p.eyes = EYES.happy;
    },
  },
  {
    id: 'comfort', duration: BREATH * 2, loop: true,
    pose(t, p) {
      loaf(p, t);
      const k = 0.85 + 0.15 * sin(t * TAU / BREATH);
      p.root.rx = 0.1 * k;
      const h = p.parts[head];
      h.rx += 0.45 * k; h.z += 0.07 * k; h.y -= 0.04 * k; h.rz += 0.08 * sin(t * TAU / (BREATH * 2));
      mamaEars(p, 0.1, -0.08);
      p.eyes = window(t, 1.6, 2.3, 0.05) + window(t, 5.0, 5.6, 0.05) > 0.5 ? EYES.happy : EYES.sleepy;   // slow blinks
    },
  },
  {
    id: 'ear_flick', duration: 0.6, loop: false,
    pose(t, p) {
      loaf(p, t);
      const f = window(t, 0.12, 0.18, 0.06) + window(t, 0.38, 0.44, 0.06);
      p.parts[earL].rz += f * 0.5; p.parts[earL].rx -= f * 0.2;
      p.eyes = EYES.open;
    },
  },
  {
    id: 'perk', duration: 1.2, loop: false,
    pose(t, p) {
      loaf(p, t);
      const out = 1 - ramp(t, 0.8, 1.15);
      const k = outBack(t / 0.28) * out;
      const e = outBack(t / 0.16) * out;                     // the ears are there first
      p.parts[head].y += 0.06 * k; p.parts[head].rx -= 0.14 * k;
      p.parts[body].sy *= 1 + 0.03 * k;
      mamaEars(p, -0.05 * e, 0.3 * e);
      p.parts[tip].rx -= 0.3 * k;
      p.eyes = t < 0.9 ? EYES.wide : EYES.open;
    },
  },
  {
    // a small approving nod with closed, smiling eyes (a basket is full)
    id: 'nod', duration: 0.9, loop: false,
    pose(t, p) {
      loaf(p, t);
      const k = window(t, 0.14, 0.42, 0.1);
      p.parts[head].rx += 0.22 * k; p.parts[head].y -= 0.012 * k;
      mamaEars(p, 0.06 * k, 0);
      p.eyes = t > 0.08 && t < 0.7 ? EYES.happy : EYES.open;
    },
  },
  {
    id: 'tail_swish', duration: 1.4, loop: false,
    pose(t, p) {
      loaf(p, t);
      const k = window(t, 0.2, 1.1, 0.18);
      p.parts[tail].ry += 0.1 * k * (0.5 + 0.5 * sin(t * TAU * 1.5));
      p.parts[tip].ry += 0.3 * k * (0.5 + 0.5 * sin(t * TAU * 1.5 - 0.8)); p.parts[tip].rx -= 0.2 * k;
      p.eyes = EYES.open;
    },
  },
  {
    id: 'yawn', duration: 1.8, loop: false,
    pose(t, p) {
      loaf(p, t);
      const o = window(t, 0.4, 1.05, 0.25);
      p.parts[head].rx -= 0.28 * o; p.parts[head].y += 0.02 * o;
      p.parts[body].sy *= 1 + 0.03 * o;
      mamaEars(p, 0.1 * o, -0.3 * o);
      p.parts[tip].rx -= 0.15 * o;
      p.eyes = o > 0.3 ? EYES.happy : t < 0.4 ? EYES.sleepy : EYES.open;
      p.mouth = o;
    },
  },
  {
    // grooming: up comes a front paw, three licks, two wipes over the ear and down the face, and down again
    id: 'groom', duration: 3.6, loop: false,
    pose(t, p) {
      loaf(p, t);
      const up = ramp(t, 0.15, 0.55) * (1 - ramp(t, 3.0, 3.45));
      const lick = window(t, 0.55, 1.75, 0.1);
      const wipe = window(t, 1.85, 2.95, 0.12);
      const pw = p.parts[pawFR];
      const lk = 0.5 + 0.5 * sin((t - 0.55) * TAU * 2.6);
      const wp = 0.5 - 0.5 * cos((t - 1.85) * TAU * 1.8);
      pw.y += 0.12 * up + 0.1 * wipe * wp; pw.z += 0.08 * up - 0.03 * wipe; pw.x -= 0.05 * wipe * wp; pw.rx -= 0.7 * up;
      const h = p.parts[head];
      h.rx += 0.3 * lick + 0.06 * lick * lk + 0.12 * wipe; h.ry += 0.2 * up + 0.12 * wipe; h.rz += 0.06 * lick - 0.24 * wipe * wp;
      h.z += 0.03 * lick;
      mamaEars(p, 0.05 + 0.15 * wipe * wp, -0.1 * wipe);
      p.mouth = 0.35 * lick * lk;
      p.eyes = lick + wipe > 0.3 ? EYES.happy : EYES.open;
    },
  },
  {
    // a slow blink at you, the cat's kiss: she looks round at the camera, lids sink shut, a breath, open again
    id: 'slow_blink', duration: 2.4, loop: false,
    pose(t, p) {
      loaf(p, t);
      const k = window(t, 0.25, 2.05, 0.3);
      const h = p.parts[head];
      h.ry += 0.45 * k; h.rx -= 0.12 * k; h.rz += 0.06 * k;
      mamaEars(p, 0.08 * k, 0.05 * k);
      const lid = window(t, 0.9, 1.55, 0.25);
      p.eyes = lid > 0.75 ? EYES.happy : lid > 0.2 ? EYES.sleepy : EYES.open;
    },
  },
  {
    // a big stretch where she lies: both front paws reach out, chest and chin up, a wide yawn, settling back
    id: 'stretch', duration: 2.8, loop: false,
    pose(t, p) {
      loaf(p, t);
      const k = window(t, 0.3, 2.1, 0.45);
      const y = window(t, 0.75, 1.75, 0.3);
      for (const pw of [p.parts[pawFL], p.parts[pawFR]]) { pw.z += 0.22 * k; pw.y += 0.02 * k; pw.rx += 0.5 * k; }
      p.parts[body].sz *= 1 + 0.08 * k; p.parts[body].sy *= 1 - 0.03 * k;
      p.root.rx -= 0.05 * k;
      const h = p.parts[head];
      h.rx -= 0.32 * k + 0.1 * y; h.y += 0.04 * k; h.z += 0.05 * k;
      mamaEars(p, 0.15 * y, -0.25 * k);
      p.parts[tip].rx -= 0.3 * k;
      p.mouth = y;
      p.eyes = y > 0.3 ? EYES.happy : k > 0.3 ? EYES.sleepy : EYES.open;
    },
  },
  headTilt('head_tilt', 1),
  headTilt('head_tilt2', -1),
  {
    // the tail lifts and thumps twice on the floor
    id: 'tail_thump', duration: 1.4, loop: false,
    pose(t, p) {
      loaf(p, t);
      const k = window(t, 0.1, 1.2, 0.15);
      const th = Math.abs(sin((t - 0.1) * TAU * 1.6));
      p.parts[tail].rx -= 0.35 * k * th; p.parts[tail].ry += 0.15 * k;
      p.parts[tip].rx -= 0.5 * k * th; p.parts[tip].ry += 0.2 * k;
      p.eyes = EYES.open;
    },
  },
  {
    // a sniff at something: head forward and down, the nose twitching
    id: 'sniff', duration: 1.8, loop: false,
    pose(t, p) {
      loaf(p, t);
      const k = window(t, 0.2, 1.5, 0.25);
      const tw = window(t, 0.45, 1.3, 0.08) * sin(t * TAU * 7.5);
      const h = p.parts[head];
      h.rx += 0.24 * k + 0.035 * tw; h.z += 0.07 * k; h.y -= 0.02 * k;
      mamaEars(p, 0, 0.25 * k);
      p.eyes = EYES.open;
    },
  },
  {
    // a sneeze (something tickled her nose): a scrunch with her eyes shut, the sneeze jolts her head down, a shake
    id: 'sneeze', duration: 1.5, loop: false,
    pose(t, p) {
      loaf(p, t);
      const scr = ramp(t, 0.05, 0.45) * (1 - ramp(t, 0.5, 0.56));
      const jolt = window(t, 0.52, 0.66, 0.04);
      const shake = window(t, 0.7, 1.3, 0.1) * sin((t - 0.7) * TAU * 5) * (1.3 - t);
      const h = p.parts[head];
      h.rx += -0.16 * scr + 0.42 * jolt; h.y += 0.02 * scr - 0.03 * jolt; h.rz += 0.25 * shake;
      p.root.y -= 0.02 * jolt;
      mamaEars(p, 0.2 * scr + 0.2 * Math.abs(shake), -0.25 * scr);
      p.mouth = 0.3 * scr + 0.6 * jolt;
      p.eyes = scr + jolt > 0.3 ? EYES.happy : EYES.open;
    },
  },
  {
    // nodding off when nobody plays: head sunk toward her paws, eyes shut, slow deep breaths, an ear now and then
    id: 'doze', duration: BREATH * 2, loop: true,
    pose(t, p) {
      loaf(p, t, 1.5);
      const h = p.parts[head];
      h.rx += 0.36 + 0.03 * sin((t * TAU) / (BREATH * 2)); h.y -= 0.05; h.z += 0.03; h.rz -= 0.06;
      mamaEars(p, 0.14, -0.08);
      const fl = window(t, 4.2, 4.28, 0.05);
      p.parts[earR].rz -= 0.4 * fl; p.parts[earR].rx -= 0.15 * fl;
      p.eyes = EYES.happy;
    },
  },
];

/** A curious tilt of the head to one side (dir 1 or -1), ears forward, eyes wide, back to rest. */
function headTilt(id: string, dir: number): Clip {
  return {
    id, duration: 1.6, loop: false,
    pose(t, p) {
      loaf(p, t);
      const k = window(t, 0.12, 1.15, 0.22);
      const h = p.parts[head];
      h.rz += 0.38 * dir * k; h.rx -= 0.06 * k; h.ry += 0.12 * dir * k;
      mamaEars(p, -0.05 * k, 0.3 * k);
      p.eyes = k > 0.5 ? EYES.wide : EYES.open;
    },
  };
}

export type KittenClipId = 'idle' | 'look_up' | 'peek_knead' | 'tumble' | 'scamper' | 'wiggle' | 'pounce' | 'nibble' | 'sneeze'
  | 'full_sit' | 'waddle' | 'hop_in' | 'curl_sleep' | 'zoomies' | 'hop_joy' | 'cuddle' | 'cuddle_l' | 'droop' | 'sad_mew' | 'stretch' | 'pet' | 'bonk' | 'snuggle' | 'doze'
  | 'dangle' | 'purr' | 'loaf' | 'ear_flick' | 'groom' | 'yawn' | 'lap' | 'get_up' | 'sit_down' | 'rise' | 'skid' | 'dash' | 'startle';
export type MamaClipId = 'loaf' | 'look_down' | 'look_up' | 'look_left' | 'look_right' | 'worry' | 'purr' | 'comfort' | 'ear_flick' | 'perk' | 'nod'
  | 'tail_swish' | 'yawn' | 'groom' | 'slow_blink' | 'stretch' | 'head_tilt' | 'head_tilt2' | 'tail_thump' | 'sniff' | 'sneeze' | 'doze';
