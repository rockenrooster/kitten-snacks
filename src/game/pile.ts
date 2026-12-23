/**
 * The win's cuddle pile, as pure maths (Fable's beat, docs/09_JUICE_CHECKLIST.md "Cuddle pile"; owner, 2026-11-27:
 * "more of a kitten cuddle pile, where they are all touching to stay warm and cozy ... allow 1-2 secs transition").
 * Stage.startCelebration fills the celebrants and calls planPile; Stage.celebrate samples windAt. tests/pile.test.ts.
 */
import type { Run } from './gather.ts';

/** Zoomies angular speed (radians a second), and when they end (seconds since the win; a win's own end is passed to
 * planPile: ZOOM_DUR after every kitten is on its place, gather.ts). */
export const ZOOM_SPIN = 2.4;
export const ZOOM_END = 2.2;
/** The last bit into its spot is a sleepy walk this long (s), from this far outside the spot (kitten heights). */
export const WALK = 0.35;
export const WALK_FROM = 0.7;
/** The longest wind inward with the wait to walk in (s). */
export const WIND_MAX = 2.6;
/** The zoomies last this long once every kitten of the win is on its place on the rings (src/game/gather.ts), and take
 * this long to get up to speed from a standstill (s). */
export const ZOOM_DUR = 1.0;
export const ZOOM_EASE = 0.35;
/** How far round the zoomies have taken a kitten t seconds after they began (radians): up to speed over ZOOM_EASE. */
export const zoomSpin = (t: number): number => ZOOM_SPIN * (t <= 0 ? 0 : t < ZOOM_EASE ? (t * t) / (2 * ZOOM_EASE) : t - ZOOM_EASE / 2);
/** The heap fills from the middle out: the rim's kittens walk in this long after the middle's (s). */
export const WALK_SPREAD = 0.5;

/**
 * A kitten of the win's zoomies and cuddle pile. One that was still out on the board when the picture was cleared
 * runs in from where it stood (sx, sz); the others come in from the sides or out of the bowls (run).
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
  /** how long it winds inward (s; the same for all), when it walks in (s after the zoomies end) and how far it winds */
  Dw: number;
  D: number;
  L: number;
  /** which Playroom kitten it is (your kittens in the levels: what it wears, its markings), -1 none */
  slot?: number;
  /** its way in to its place on the rings (gather.ts; a bowl kitten's from the foot of its bowl's wall) */
  run?: Run;
}

export function celebrant(color: number, a: number, r: number, i: number): Celebrant {
  return { color, a, r, seed: (i * 0.618034) % 1, px: 0, pz: 0, q: 0, lift: 0, face: 0, awake: false, sleepRate: 1, ax: 0, az: 0, a2: 0, Dw: 1, D: 1, L: 0 };
}

/** When celebrant c's zoomies begin (s): every kitten's together once all are on their places (gather.ts). */
export const enterTime = (c: Celebrant): number => c.enter ?? 0.5 + c.seed * 0.4;

/** The signed turn from heading a to heading b, -pi..pi. */
export const angleTo = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * The heap round (0, cz0) for kittens kh tall: spot j (0 = the middle) at angle j * 2.39996, radius
 * 0.372 kh sqrt(j + 0.35), so neighbours are 0.57 to 0.64 kitten heights apart and press into each other.
 *
 * The winding in (owner, 2026-11-29: kittens still went through each other at the win): the rings slow to a stop as
 * one, and while they do every kitten slides across them, all at once and each in a straight line as the rings see it,
 * to the point it walks in from (WALK_FROM outside its spot). Who takes which spot: the shortest moves overall (each
 * slice of the rings to the same slice of the heap, paired exactly), so no two ways cross and the inside of the rings
 * goes to the middle of the heap. Then they walk in, the middle first (WALK_SPREAD), and lie down.
 */
export function planPile(cs: Celebrant[], kh: number, cz0: number, zoomEnd = ZOOM_END): void {
  const m = cs.length;
  if (!m) return;
  const R = 0.372 * kh * Math.sqrt(m - 1 + 0.35);
  for (const c of cs) c.a2 = c.a + zoomSpin(zoomEnd - enterTime(c));
  // where each is when the zoomies end, and the heap's walk-in points, as the rings see them (z unsquashed)
  const fu = cs.map((c) => Math.cos(c.a2) * c.r);
  const fv = cs.map((c) => Math.sin(c.a2) * c.r);
  const spot = celebrant(0, 0, 0, 0);
  const au: number[] = [];
  const av: number[] = [];
  for (let j = 0; j < m; j++) {
    place(spot, j, m, R, kh, cz0);
    au.push(spot.ax);
    av.push((spot.az - cz0) / 0.8);
  }
  // the wind takes as long as the longest slide needs at 5 kitten heights a second on average (the slides go about
  // straight in: the k-th nearest the middle on the rings to the k-th nearest in the heap)
  const rf = fu.map((u, i) => Math.hypot(u, fv[i])).sort((p, q) => p - q);
  const ra = au.map((u, j) => Math.hypot(u, av[j])).sort((p, q) => p - q);
  let far = 0;
  for (let i = 0; i < m; i++) far = Math.max(far, rf[i] - ra[i]);
  const Dw = Math.min(WIND_MAX - WALK_SPREAD, Math.max(1.0, far / (5 * kh)));
  // the heap as the rings see it when the zoomies end: turned back by all they turn while they slow to a stop
  const turn = (ZOOM_SPIN * Dw) / 2;
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const of = pairUp(fu, fv, au.map((u, j) => u * ct + av[j] * st), au.map((u, j) => -u * st + av[j] * ct));
  for (let i = 0; i < m; i++) {
    const c = cs[i];
    place(c, of[i], m, R, kh, cz0);
    c.Dw = Dw;
    c.D = Dw + WALK_SPREAD * c.q;
    c.L = windLength(c, cz0);
  }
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
}

/**
 * Kitten i (at fu, fv) to spot k (at bu, bv), so that the moves (squared) are shortest overall: both sorted round the
 * middle into the same number of equal slices, each slice paired exactly (Hungarian); then, twice, the kittens of
 * slices half a slice round pair up their spots again among themselves, so none cross where two slices meet. Returns
 * the spot of each kitten.
 */
function pairUp(fu: number[], fv: number[], bu: number[], bv: number[]): number[] {
  const m = fu.length;
  const ks = [...fu.keys()].sort((p, q) => Math.atan2(fv[p], fu[p]) - Math.atan2(fv[q], fu[q]));
  const js = [...bu.keys()].sort((p, q) => Math.atan2(bv[p], bu[p]) - Math.atan2(bv[q], bu[q]));
  const out = new Array<number>(m);
  const S = Math.max(1, Math.round(m / 16));
  const cut = (s: number, off: number) => Math.floor(((s + off) * m) / S);
  for (let s = 0; s < S; s++) {
    const K = ks.slice(cut(s, 0), cut(s + 1, 0));
    const J = js.slice(cut(s, 0), cut(s + 1, 0));
    const p = hungarian(K.length, J.length, (x, y) => (fu[K[x]] - bu[J[y]]) ** 2 + (fv[K[x]] - bv[J[y]]) ** 2);
    K.forEach((i, x) => (out[i] = J[p[x]]));
  }
  if (S < 2) return out;
  for (const off of [0.5, 0]) {
    for (let s = 0; s < S; s++) {
      // a slice from (s + off) to (s + 1 + off), round past the end
      const K: number[] = [];
      for (let x = cut(s, off); x < cut(s + 1, off); x++) K.push(ks[x % m]);
      const J = K.map((i) => out[i]);
      const p = hungarian(K.length, J.length, (x, y) => (fu[K[x]] - bu[J[y]]) ** 2 + (fv[K[x]] - bv[J[y]]) ** 2);
      K.forEach((i, x) => (out[i] = J[p[x]]));
    }
  }
  // and two near each other round the rings that would still do better swapped (their ways would cross): swapped
  const cost = (i: number, j: number) => (fu[i] - bu[j]) ** 2 + (fv[i] - bv[j]) ** 2;
  for (let pass = 0, again = true; again && pass < 6; pass++) {
    again = false;
    for (let x = 0; x < m; x++) {
      for (let d = 1; d <= 10; d++) {
        const i = ks[x];
        const k = ks[(x + d) % m];
        const a = out[i];
        const b = out[k];
        if (cost(i, b) + cost(k, a) < cost(i, a) + cost(k, b) - 1e-9) {
          out[i] = b;
          out[k] = a;
          again = true;
        }
      }
    }
  }
  return out;
}

/** The pairing of n rows to m >= n columns with the least total cost(row, column) (Hungarian): the column of each row. */
export function hungarian(n: number, m: number, cost: (i: number, j: number) => number): number[] {
  const a = new Float64Array(n * m);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) a[i * m + j] = cost(i, j);
  const u = new Float64Array(n + 1);
  const v = new Float64Array(m + 1);
  const p = new Int32Array(m + 1);
  const way = new Int32Array(m + 1);
  const minv = new Float64Array(m + 1);
  const used = new Uint8Array(m + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    minv.fill(Infinity);
    used.fill(0);
    do {
      used[j0] = 1;
      const i0 = p[j0];
      const row = (i0 - 1) * m - 1;
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = a[row + j] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }
  const ans = new Array<number>(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j] > 0) ans[p[j] - 1] = j - 1;
  return ans;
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
 * Where celebrant c is at fraction w of its wind inward (out[0], out[1]): the rings slow smoothly to a stop as one (the
 * same turn for everybody), and as they see it the kitten slides straight from where the zoomies left it to the point
 * it walks in from (ax, az), setting off and arriving gently.
 */
export function windAt(c: Celebrant, w: number, cz0: number, out: number[]): void {
  const e = w * w * (3 - 2 * w);
  const turn = ZOOM_SPIN * c.Dw * (w - (w * w) / 2);
  const end = (ZOOM_SPIN * c.Dw) / 2;
  // the walk-in point as the rings saw it when the zoomies ended: turned back by all they turn meanwhile
  const au = c.ax;
  const av = (c.az - cz0) / 0.8;
  const ce = Math.cos(end);
  const se = Math.sin(end);
  const bu = au * ce + av * se;
  const bv = -au * se + av * ce;
  const fu = Math.cos(c.a2) * c.r;
  const fv = Math.sin(c.a2) * c.r;
  const qu = fu + (bu - fu) * e;
  const qv = fv + (bv - fv) * e;
  const cp = Math.cos(turn);
  const sp = Math.sin(turn);
  out[0] = qu * cp - qv * sp;
  out[1] = cz0 + 0.8 * (qu * sp + qv * cp);
}
