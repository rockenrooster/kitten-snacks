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
    id: 'cuddle', duration: 1.6, loop: true,
    pose(t, p) {
      const k = sin(t * TAU / 1.6);
      breathe(p, t, 0.625);
      p.root.rz = 0.3 + k * 0.05; p.root.x = 0.06;
      p.parts[head].rz = 0.3 + k * 0.12; p.parts[head].rx = 0.15; p.parts[head].x = 0.03 * k;
      p.parts[tail].rz = sin(t * TAU / 0.8) * 0.3; p.parts[tail].rx = 0.4;
      ears(p, 0.2);
      p.eyes = EYES.happy;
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
    // wide eyes, a quick shake, done.
    id: 'bonk', duration: 1.0, loop: false,
    pose(t, p) {
      const hit = window(t, 0, 0.07, 0.02);
      const back = window(t, 0.12, 0.78, 0.08);
      const shake = window(t, 0.8, 0.95, 0.04);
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
      p.eyes = t < 0.12 ? EYES.happy : t < 0.8 ? EYES.wide : EYES.open;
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
];

// ---- Mama (a loafing grown cat; the same nine parts, her own pivots) ---------------------------
function loaf(p: Pose, t: number): void {
  breathe(p, t, 1 / 3.5, 0.03);
  p.parts[tail].rz = sin(t * TAU / 3.5) * 0.06;
}
export const MAMA_CLIPS: Clip[] = [
  {
    id: 'loaf', duration: 3.5, loop: true,
    pose(t, p) {
      loaf(p, t);
      p.parts[head].rz = sin(t * TAU / 3.5) * 0.03;
      ears(p, 0, window(t, 2.2, 2.3, 0.03) * 0.3);
      p.eyes = window(t, 1.0, 1.5, 0.15) > 0.5 ? EYES.happy : EYES.sleepy;   // the slow blink
    },
  },
  {
    id: 'look_down', duration: 2.0, loop: true,
    pose(t, p) {
      loaf(p, t);
      p.parts[head].rx = 0.42 + sin(t * TAU / 2) * 0.03; p.parts[head].ry = sin(t * TAU / 4) * 0.2; p.parts[head].z = 0.03;
      ears(p, -0.15);
      p.eyes = EYES.open;
    },
  },
  {
    id: 'look_up', duration: 2.0, loop: true,
    pose(t, p) {
      loaf(p, t);
      p.parts[head].rx = -0.2; p.parts[head].rz = 0.14 + sin(t * TAU / 2) * 0.03;
      ears(p, -0.1);
      p.eyes = window(t, 0.9, 1.3, 0.12) > 0.5 ? EYES.happy : EYES.open;
    },
  },
  {
    id: 'worry', duration: 1.6, loop: true,
    pose(t, p) {
      loaf(p, t);
      p.parts[head].y = 0.05; p.parts[head].rx = 0.25; p.parts[head].ry = sin(t * TAU / 1.6) * 0.18;
      p.parts[earL].rz = 0.4; p.parts[earR].rz = -0.4; p.parts[earL].rx = 0.25; p.parts[earR].rx = 0.25;
      p.parts[tail].rz = sin(t * TAU * 1.25) * 0.14;
      p.eyes = EYES.sad;
    },
  },
  {
    id: 'purr', duration: 2.0, loop: true,
    pose(t, p) {
      loaf(p, t);
      const tremble = sin(t * TAU * 13) * 0.004;
      p.root.y = tremble; p.parts[body].sx *= 1 + tremble * 2;
      p.parts[head].rx = 0.12; p.parts[head].rz = 0.1 + sin(t * TAU / 2) * 0.04;
      p.parts[tail].rz = 0.12 + sin(t * TAU / 2) * 0.08;
      ears(p, 0.15);
      p.eyes = EYES.happy;
    },
  },
  {
    id: 'comfort', duration: 1.8, loop: true,
    pose(t, p) {
      loaf(p, t);
      const k = 0.8 + 0.2 * sin(t * TAU / 1.8);
      p.root.rx = 0.1 * k;
      p.parts[head].rx = 0.5 * k; p.parts[head].z = 0.08 * k; p.parts[head].y = -0.04 * k; p.parts[head].rz = 0.1 * sin(t * TAU / 1.8);
      ears(p, 0.1);
      p.eyes = EYES.sleepy;
    },
  },
  {
    id: 'ear_flick', duration: 0.6, loop: false,
    pose(t, p) {
      loaf(p, t);
      const f = window(t, 0.1, 0.22, 0.04) + window(t, 0.32, 0.42, 0.04);
      p.parts[earL].rz = f * 0.5; p.parts[earL].rx = -f * 0.2;
      p.eyes = EYES.sleepy;
    },
  },
  {
    id: 'perk', duration: 0.8, loop: false,
    pose(t, p) {
      loaf(p, t);
      const k = outBack(t / 0.3) * (1 - ramp(t, 0.55, 0.8));
      p.parts[head].y = 0.06 * k; p.parts[head].rx = -0.12 * k;
      ears(p, -0.25 * k);
      p.eyes = EYES.wide;
    },
  },
];

export type KittenClipId = 'idle' | 'look_up' | 'peek_knead' | 'tumble' | 'scamper' | 'wiggle' | 'pounce' | 'nibble' | 'sneeze'
  | 'full_sit' | 'waddle' | 'hop_in' | 'curl_sleep' | 'zoomies' | 'hop_joy' | 'cuddle' | 'droop' | 'sad_mew' | 'stretch' | 'pet' | 'bonk' | 'snuggle' | 'doze';
export type MamaClipId = 'loaf' | 'look_down' | 'look_up' | 'worry' | 'purr' | 'comfort' | 'ear_flick' | 'perk';
