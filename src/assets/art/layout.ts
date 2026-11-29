/**
 * Stage layout and the fixed diorama camera (art bible section 4).
 * World units: the board is about 11 wide. y is up, z points toward the player.
 */
import * as THREE from 'three';
import type { KittenClipId } from './kittenClips.ts';

export const LAYOUT = {
  /** the picture fits this box on the board */
  boardW: 11,
  boardD: 12,
  pictureZ: -2,
  /** block height and bevel, in cells */
  blockH: 0.8,
  bevel: 0.14,
  /** cushions */
  trayZ: 5.7,
  cushionPitch5: 1.85,
  cushionPitch6: 1.6,
  cushionSize: 1.7,
  /** baskets */
  laneZ: 8.2,
  laneRow: 2.0,
  lanePitch: 2.3,
  basketSize: 1.8,
  /** kittens: height in cells, clamped to world units */
  kittenPerCell: 1.35,
  kittenMin: 0.5,
  kittenMax: 1.0,
  /** Mama's perch (moved right and nearer 2026-11-28: at (3.4, -11.6) the jar counter covered her face) */
  mama: new THREE.Vector3(4.4, 1.7, -10.5),
  /** camera */
  hFovDeg: 12.6,
  pitchDeg: 56,
  distance: 56,
  target: new THREE.Vector3(0, 0, 2.4),
};

export const cellSize = (w: number, h: number): number => Math.min(LAYOUT.boardW / w, LAYOUT.boardD / h);

export const kittenHeight = (cell: number): number =>
  Math.min(LAYOUT.kittenMax, Math.max(LAYOUT.kittenMin, LAYOUT.kittenPerCell * cell));

/** How many kittens of this height sit in one basket. */
export const basketFit = (kittenH: number): number => (kittenH >= 0.9 ? 3 : kittenH >= 0.7 ? 5 : 8);

/** Centre of a picture cell on the board (y = 0 is the board surface). */
export function cellToWorld(x: number, y: number, w: number, h: number, out = new THREE.Vector3()): THREE.Vector3 {
  const c = cellSize(w, h);
  return out.set((x - (w - 1) / 2) * c, 0, LAYOUT.pictureZ + (y - (h - 1) / 2) * c);
}

export function slotToWorld(slot: number, slots: number, out = new THREE.Vector3()): THREE.Vector3 {
  const pitch = slots <= 5 ? LAYOUT.cushionPitch5 : LAYOUT.cushionPitch6;
  return out.set((slot - (slots - 1) / 2) * pitch, 0, LAYOUT.trayZ);
}

/** Row 0 is the front (tappable) basket. */
export function laneToWorld(lane: number, lanes: number, row: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set((lane - (lanes - 1) / 2) * LAYOUT.lanePitch, 0, LAYOUT.laneZ + row * LAYOUT.laneRow);
}

/**
 * The play camera. The horizontal field of view is constant, so nothing is ever cut at the sides;
 * taller screens see more backdrop and one more row of baskets.
 */
export function frameCamera(camera: THREE.PerspectiveCamera, aspect: number): void {
  const half = Math.tan(THREE.MathUtils.degToRad(LAYOUT.hFovDeg / 2));
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / aspect));
  camera.aspect = aspect;
  camera.near = 20;
  camera.far = 120;
  const p = THREE.MathUtils.degToRad(LAYOUT.pitchDeg);
  camera.position.set(LAYOUT.target.x, LAYOUT.target.y + LAYOUT.distance * Math.sin(p), LAYOUT.target.z + LAYOUT.distance * Math.cos(p));
  camera.lookAt(LAYOUT.target);
  camera.updateProjectionMatrix();
}

/** A close-up: `amount` 0 = play camera, 1 = right on the point. Used for win, fail and world intros. */
export function pushIn(camera: THREE.PerspectiveCamera, aspect: number, focus: THREE.Vector3, amount: number): void {
  frameCamera(camera, aspect);
  const target = LAYOUT.target.clone().lerp(focus, amount);
  const dist = LAYOUT.distance * (1 - 0.72 * amount);
  const p = THREE.MathUtils.degToRad(LAYOUT.pitchDeg - 22 * amount);
  camera.position.set(target.x, target.y + dist * Math.sin(p), target.z + dist * Math.cos(p));
  camera.lookAt(target);
}

/** Height of a basket's inner floor above the table, for a basket of the standard size. */
export const BASKET_FLOOR = 0.3;

/**
 * Where kitten `i` of `n` sits inside a basket (offset from the basket's centre, in world units).
 * One in the middle, the rest in a ring; all face the player.
 */
export function basketSeat(i: number, n: number, out = new THREE.Vector3()): THREE.Vector3 {
  if (n === 1) return out.set(0, BASKET_FLOOR, 0.05);
  const ring = n <= 3 ? 0.3 : 0.42;
  if (n > 5 && i === 0) return out.set(0, BASKET_FLOOR + 0.06, 0);
  const k = n > 5 ? i - 1 : i;
  const m = n > 5 ? n - 1 : n;
  const a = (k / m) * Math.PI * 2 + (n <= 3 ? Math.PI / 2 : Math.PI / 2 + Math.PI / m);
  return out.set(Math.cos(a) * ring, BASKET_FLOOR, Math.sin(a) * ring * 0.8);
}

// ---- the kitten pile in a basket ----------------------------------------------------------------
// A basket shows a heap: a huddle of kittens on the floor (concentric rings round the middle, looking out like a
// bouquet) and more nestled in the hollows between their heads, up to three layers. Seats are in fill order: seat i
// rests only on the floor and on seats before it, so any prefix of a pile stands on its own.

/** Most kittens a basket ever shows (the smallest kittens). */
export const PILE_MAX = 12;
/** Tallest a pile may reach (top of a head, world units above the table). */
export const PILE_TOP = 1.9;

export interface PileSeat {
  /** offset of the kitten's feet from the basket's centre, world units (y = height above the table) */
  x: number; y: number; z: number;
  yaw: number;
  /** seconds to add to the clip time, so a pile never moves in step */
  phase: number;
}

/** The collision model of a bean kitten, in kitten heights: a head and a body as spheres (a full belly squashes 0.04 into its neighbours). */
const HEAD = { y: 0.56, z: 0.1, r: 0.34 };
const BODY = { y: 0.23, z: -0.02, r: 0.22 };
const BALLS = [BODY, HEAD];

/** Inner radius of the basket at height y (the lathe profile in props.ts); above the rim: the rim's own top. */
export function basketWallAt(y: number): number {
  if (y <= 0.5) return 0.72 + ((Math.max(y, 0.3) - 0.3) / 0.2) * 0.08;
  if (y <= 0.72) return 0.8 + ((y - 0.5) / 0.22) * 0.03;
  return y <= 0.74 ? 0.83 + ((y - 0.72) / 0.02) * 0.05 : 0.88;
}

const hash = (i: number): number => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

/** Is a kitten at this seat clear of the basket's wall? */
function insideWall(s: PileSeat, kh: number): boolean {
  for (const b of BALLS) {
    const d = Math.hypot(s.x + Math.sin(s.yaw) * b.z * kh, s.z + Math.cos(s.yaw) * b.z * kh);
    const cy = s.y + b.y * kh, r = b.r * kh;
    for (let k = -4; k <= 4; k++) {
      const y = cy + (k / 4) * r;
      if (y >= BASKET_FLOOR && d + Math.sqrt(Math.max(0, r * r - (y - cy) * (y - cy))) > basketWallAt(y) - 0.005) return false;
    }
  }
  return true;
}

/** Lowest height at which a kitten at (x, z, yaw) rests on the floor and on the kittens already seated. */
function restY(x: number, z: number, yaw: number, kh: number, seated: PileSeat[]): number {
  let y = BASKET_FLOOR;
  for (const o of seated) {
    for (const a of BALLS) {
      const ax = x + Math.sin(yaw) * a.z * kh, az = z + Math.cos(yaw) * a.z * kh;
      for (const b of BALLS) {
        const h = Math.hypot(ax - o.x - Math.sin(o.yaw) * b.z * kh, az - o.z - Math.cos(o.yaw) * b.z * kh);
        const reach = (a.r + b.r) * kh;
        if (h < reach) y = Math.max(y, o.y + b.y * kh + Math.sqrt(reach * reach - h * h) - a.y * kh);
      }
    }
  }
  return y;
}

/** Tightest concentric rings for m circles of radius 1: ring sizes and radii, inside out. */
const RINGS: { ext: number; rings: [number, number][] }[] = [{ ext: -2, rings: [] }, { ext: 0, rings: [[1, 0]] }];
function ringsFor(m: number): { ext: number; rings: [number, number][] } {
  for (let n = RINGS.length; n <= m; n++) {
    let best = RINGS[0], rho = Infinity;
    for (let j = 0; j <= n - 2; j++) {
      const r = Math.max(1 / Math.sin(Math.PI / (n - j)), RINGS[j].ext + 2);
      if (r <= rho + 1e-9) { rho = r; best = RINGS[j]; }   // on a tie the fuller middle wins
    }
    RINGS[n] = { ext: rho, rings: [...best.rings, [n - best.rings.reduce((s, q) => s + q[0], 0), rho]] };
  }
  return RINGS[m];
}

/** A pile of n with `floor` kittens on the basket floor, or null when it does not fit. */
function buildPile(n: number, floor: number, kh: number): PileSeat[] | null {
  const seats: PileSeat[] = [];
  const r = HEAD.r * kh;
  const seat = (hx: number, hz: number, yaw: number): PileSeat => {
    const x = hx - Math.sin(yaw) * HEAD.z * kh, z = hz - Math.cos(yaw) * HEAD.z * kh;
    return { x, y: restY(x, z, yaw, kh, seats), z, yaw, phase: hash(seats.length + 11) * 3 };
  };
  // the floor: heads on rings, each kitten turned a little outward; front seats first
  const plan = ringsFor(floor);
  for (const [k, rho] of plan.rings) {
    const ring: PileSeat[] = [];
    for (let i = 0; i < k; i++) {
      const a = rho === 0 ? 0 : ((i + (k % 2 ? 0 : 0.5)) / k) * Math.PI * 2;
      const turn = a > Math.PI ? a - Math.PI * 2 : a;
      ring.push(seat(Math.sin(a) * rho * r, Math.cos(a) * rho * r, turn * 0.3 + (hash(seats.length + i) - 0.5) * 0.24));
    }
    ring.sort((p, q) => q.z - p.z);
    for (const s of ring) {
      s.y = restY(s.x, s.z, s.yaw, kh, seats);
      if (s.y > BASKET_FLOOR + 0.12 * kh || !insideWall(s, kh)) return null;
      seats.push(s);
    }
  }
  // the heap: each next kitten takes the lowest hollow, nearest the middle
  const lim = Math.max(0, plan.ext - 0.6) * r + 0.02;
  const top = Math.min(PILE_TOP - 0.9 * kh, BASKET_FLOOR + (n >= 10 ? 1.5 : 0.85) * kh);   // a third layer only in the big piles
  const step = 0.04;
  while (seats.length < n) {
    let best: PileSeat | null = null, score = Infinity;
    const jitter = (hash(seats.length + 40) - 0.5) * 0.7;
    for (let hx = -lim; hx <= lim + 1e-9; hx += step) {
      for (let hz = -lim; hz <= lim + 1e-9; hz += step) {
        const d = Math.hypot(hx, hz);
        if (d > lim) continue;
        const s = seat(hx, hz, Math.atan2(hx, hz + r) * 0.3 + jitter);
        const sc = s.y + 0.25 * d - 0.02 * hz;
        if (sc < score && s.y > BASKET_FLOOR + 0.25 * kh && s.y <= top && insideWall(s, kh)) { best = s; score = sc; }
      }
    }
    if (!best) return null;
    seats.push(best);
  }
  return seats;
}

const PILES = new Map<number, PileSeat[] | null>();
/** The pile of n kittens of height kh: the steepest heap that fits (the smallest floor), or null. */
function pile(n: number, kh: number): PileSeat[] | null {
  const key = Math.round(kh * 1e4) * 64 + n;
  let p = PILES.get(key);
  if (p === undefined) {
    p = null;
    for (let floor = Math.min(n, 3); floor <= n && !p; floor++) p = buildPile(n, floor, kh);
    PILES.set(key, p);
  }
  return p;
}

const PILE_MAXES = new Map<number, number>();
/** Most kittens of this height one basket shows: 5 of the largest, 12 of the smallest. */
export function pileMax(kittenH: number): number {
  let n = PILE_MAXES.get(kittenH);
  if (n === undefined) {
    n = Math.min(PILE_MAX, Math.round(4 / (kittenH * kittenH) + 1));
    while (n > 1 && !pile(n, kittenH)) n--;
    PILE_MAXES.set(kittenH, n);
  }
  return n;
}

/**
 * How many kittens a basket of `cap` blocks shows: one for every block, up to `pileMax` (as many as it can hold). All
 * of them go out to eat (owner, 2026-11-28: "We should allow as many parallel kitten eaters as pathfinding allows"):
 * how many eat at once is then up to the board, the blocks open and the places to stand at them.
 */
export const pileShown = (cap: number, kittenH: number): number => Math.max(1, Math.min(pileMax(kittenH), cap));

/**
 * How many of them go out to eat: all of them (owner, 2026-11-28: "If an available snack of a color is eatable then
 * there shouldn't be a limit per bowl"). The director deals the basket's bites round them, so as many eat at once as
 * there are blocks open to them, up to the whole pile; each still eats at a kitten's pace.
 */
export const pileEaters = (cap: number, kittenH: number): number => pileShown(cap, kittenH);

/** A basket waiting in its lane: how many sit up (the top of the heap); the rest doze until it is tapped. The look only. */
export const pileAwake = (cap: number, kittenH: number): number =>
  Math.max(1, Math.min(basketFit(kittenH), Math.ceil(cap / 3), pileShown(cap, kittenH)));

/**
 * Seat i of a pile of n kittens of height kittenH (n <= pileMax(kittenH)). The object is shared and cached: read it,
 * do not change it. Built once per (n, kittenH), a few milliseconds: ask for it when the level loads.
 */
export function pileSeat(i: number, n: number, kittenH: number): Readonly<PileSeat> {
  const p = pile(n, kittenH) ?? pile(pileMax(kittenH), kittenH)!;
  return p[Math.min(i, p.length - 1)];
}

/** What kitten i of a pile of n does while it rests there: the first n - eaters doze, the top one keeps watch. */
export function pileClip(i: number, n: number, eaters: number): KittenClipId {
  if (i < n - eaters) return 'doze';
  if (n >= 4 && i === n - 1) return 'look_up';
  return (['idle', 'peek_knead', 'idle', 'look_up'] as const)[(i * 7 + n) % 4];
}
