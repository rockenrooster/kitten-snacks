/**
 * The win's cuddle pile, as pure maths (Fable's beat, docs/09_JUICE_CHECKLIST.md "Cuddle pile"; owner, 2026-11-27:
 * "more of a kitten cuddle pile, where they are all touching to stay warm and cozy ... allow 1-2 secs transition").
 * Stage.startCelebration fills the celebrants and calls planPile; Stage.celebrate samples windAt. tests/pile.test.ts.
 */

/** Zoomies angular speed (radians a second), and when they end (seconds since the win). */
export const ZOOM_SPIN = 2.4;
export const ZOOM_END = 2.2;
/** The last bit into its spot is a sleepy walk this long (s), from this far outside the spot (kitten heights). */
export const WALK = 0.35;
export const WALK_FROM = 0.7;
/** The longest wind inward (s): with the walk and the snuggle the last kitten is asleep by 6.2 s. */
export const WIND_MAX = 2.6;

/**
 * A kitten of the win's zoomies and cuddle pile. One that was still out on the board when the picture was cleared
 * runs in from where it stood (sx, sz) and takes `enter` seconds to reach the ring; the others come in from the sides.
 */
export interface Celebrant {
  color: number;
  /** its place on the zoomies' ring (angle, radius; z squashed by 0.8), its angle there when the zoomies end, a seed */
  a: number;
  r: number;
  a2: number;
  seed: number;
  sx?: number;
  sz?: number;
  enter?: number;
  /** its spot in the heap, the point it walks in from, its rank (0 middle .. 1 rim), how high the heap lifts it, the
   * way it lies, whether it stays awake, how fast it breathes asleep */
  px: number;
  pz: number;
  ax: number;
  az: number;
  q: number;
  lift: number;
  face: number;
  awake: boolean;
  sleepRate: number;
  /** how long it winds inward (s) and how far that is */
  D: number;
  L: number;
  /**
   * A kitten that cannot be on the ring in time (a bowl kitten jumping out late; docs/09 "Bowl kittens join the
   * pile"): it runs straight to the point outside its pile spot from (x, z), where it is at time t, at `pace` (world
   * units a second). It takes one of the outer spots, the one nearest where it comes from, and D is when it is there.
   */
  late?: { x: number; z: number; t: number; pace: number };
  /** what it wears (your kittens in the levels: dress * 8 + tint of its Playroom kitten) */
  dress?: number;
}

export function celebrant(color: number, a: number, r: number, i: number): Celebrant {
  return { color, a, r, seed: (i * 0.618034) % 1, px: 0, pz: 0, q: 0, lift: 0, face: 0, awake: false, sleepRate: 1, ax: 0, az: 0, a2: 0, D: 1, L: 0 };
}

/** When celebrant c has run in onto the ring (s). */
export const enterTime = (c: Celebrant): number => c.enter ?? 0.5 + c.seed * 0.4;

/** The signed turn from heading a to heading b, -pi..pi. */
export const angleTo = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * The heap round (0, cz0) for kittens kh tall: spot j (0 = the middle) at angle j * 2.39996, radius
 * 0.372 kh sqrt(j + 0.35), so neighbours are 0.57 to 0.64 kitten heights apart and press into each other. Inner spots
 * fill first (a shorter wind inward: 0.9 + 0.6 q s, longer where the way is long, 6 kitten heights a second at most
 * on average). Each spot, the outer ones first, goes to the kitten whose winding would end nearest it, so nobody
 * crosses the heap.
 */
export function planPile(cs: Celebrant[], kh: number, cz0: number): void {
  const m = cs.length;
  const R = 0.372 * kh * Math.sqrt(m - 1 + 0.35);
  for (const c of cs) c.a2 = c.a + (ZOOM_END - enterTime(c)) * ZOOM_SPIN;
  const free = cs.slice();
  const bySpot: Celebrant[] = [];
  const spotAt = (j: number, out: number[]) => {
    const rho = 0.372 * kh * Math.sqrt(j + 0.35);
    out[0] = Math.cos(j * 2.39996) * rho;
    out[1] = cz0 + Math.sin(j * 2.39996) * rho;
  };
  // the late ones first: spots of the outer band (the outer 30%, or as many as there are late ones), the latest
  // arrival first, each the spot nearest the point it runs in from, so its way in stays off the heap
  const late = free.filter((c) => c.late).sort((a, b) => b.late!.t - a.late!.t);
  const band: number[] = [];
  for (let j = m - 1; j >= Math.max(0, m - Math.max(late.length, Math.ceil(0.3 * m))); j--) band.push(j);
  const p = [0, 0];
  for (const c of late) {
    let bi = 0;
    let bd = Infinity;
    band.forEach((j, i) => {
      spotAt(j, p);
      const d = Math.hypot(p[0] - c.late!.x, p[1] - c.late!.z);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    const j = band.splice(bi, 1)[0];
    free.splice(free.indexOf(c), 1);
    place(c, j, m, R, kh, cz0);
    bySpot[j] = c;
  }
  for (let j = m - 1; j >= 0; j--) {
    if (bySpot[j]) continue;
    const th = j * 2.39996;
    // where its winding ends with a typical 1.2 s wind: the sweep is half the spin times the time
    let best = 0;
    for (let k = 1; k < free.length; k++) if (Math.abs(angleTo(free[k].a2 + 0.6 * ZOOM_SPIN, th)) < Math.abs(angleTo(free[best].a2 + 0.6 * ZOOM_SPIN, th))) best = k;
    const c = free.splice(best, 1)[0];
    place(c, j, m, R, kh, cz0);
    bySpot[j] = c;
  }
  // the heap fills strictly from the middle out: nobody walks over a kitten already lying down. A late one may need
  // more than WIND_MAX; then the ones outside it wait for it too
  for (let j = 1; j < m; j++) {
    const prev = bySpot[j - 1].D + 0.005;
    bySpot[j].D = Math.max(bySpot[j].D, bySpot[j].late || bySpot[j - 1].D > WIND_MAX ? prev : Math.min(WIND_MAX, prev));
  }
  for (const c of cs) c.L = windLength(c, cz0);
}

/** Celebrant c takes heap spot j of m (R: the heap's radius). */
function place(c: Celebrant, j: number, m: number, R: number, kh: number, cz0: number): void {
  const th = j * 2.39996;
  const rnd = (k: number) => ((Math.sin((j + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const rho = 0.372 * kh * Math.sqrt(j + 0.35);
  const jx = (rnd(1) - 0.5) * 0.08 * kh;
  const jz = (rnd(2) - 0.5) * 0.08 * kh;
  c.px = Math.cos(th) * rho + jx;
  c.pz = cz0 + Math.sin(th) * rho + jz;
  c.ax = Math.cos(th) * (rho + WALK_FROM * kh) + jx;
  c.az = cz0 + Math.sin(th) * (rho + WALK_FROM * kh) + jz;
  c.q = m > 1 ? rho / R : 0;
  c.lift = 0.2 * kh * (1 - c.q) * (1 - c.q);
  // lying along the ring, alternating; the middle three any way
  c.face = j < 3 ? rnd(3) * Math.PI * 2 : Math.atan2(-Math.cos(th), -Math.sin(th)) + ((j % 2 ? 1 : -1) * Math.PI) / 2 + (rnd(3) - 0.5) * 0.8;
  c.awake = j >= 3 && rnd(4) < 0.2;
  c.sleepRate = 0.85 + rnd(5) * 0.3;
  c.D = 0.9 + 0.6 * c.q;
  if (c.late) {
    // straight in at its own pace, then it waits at the edge until the ones inside it have lain down
    c.D = Math.max(c.D, c.late.t + Math.hypot(c.ax - c.late.x, c.az - c.late.z) / c.late.pace - ZOOM_END);
    return;
  }
  for (let pass = 0; pass < 6; pass++) c.D = Math.min(WIND_MAX, Math.max(c.D, windLength(c, cz0) / (6 * kh)));
}

/** How far celebrant c winds inward. */
function windLength(c: Celebrant, cz0: number): number {
  const p = [0, 0];
  let x = 0;
  let z = 0;
  let L = 0;
  for (let s = 0; s <= 32; s++) {
    windAt(c, s / 32, cz0, p);
    if (s) L += Math.hypot(p[0] - x, p[1] - z);
    x = p[0];
    z = p[1];
  }
  return L;
}

/**
 * Where celebrant c is at fraction w of its wind inward (out[0], out[1]): it keeps circling the same way, slowing
 * smoothly to a stop, while its ring shrinks to the point it walks in from (ax, az), and slides over onto that point.
 */
export function windAt(c: Celebrant, w: number, cz0: number, out: number[]): void {
  const e = w * w * (3 - 2 * w);
  const a = c.a2 + ZOOM_SPIN * c.D * (w - (w * w) / 2);
  const a1 = c.a2 + 0.5 * ZOOM_SPIN * c.D;
  const rA = Math.hypot(c.ax, c.az - cz0);
  const rr = c.r + (rA - c.r) * e;
  const sq = 0.8 + 0.2 * e;
  out[0] = Math.cos(a) * rr + (c.ax - Math.cos(a1) * rA) * e;
  out[1] = cz0 + Math.sin(a) * rr * sq + (c.az - cz0 - Math.sin(a1) * rA) * e;
}
