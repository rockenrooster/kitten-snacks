/**
 * The win's run-in (owner, 2026-11-29, after a daily treat: kittens still went through each other "getting in position
 * to do the zoomies"). Every kitten of the win has a place on the zoomies' rings and stands on it until the last one is
 * in; then they all race off together, so nobody ever crosses a ring that is already racing. Each one's way in is
 * planned to keep clear of every other kitten all the way, waiting where it must: in from the side straight across to
 * its place (the places nearest the middle first, so nobody passes one already standing), out of a bowl over its wall,
 * or from where it stood on the board. Pure maths: Stage.startCelebration fills it; tests/gather.test.ts.
 */

/** A place on the zoomies' rings round (0, cz0): where it is (world), its ring and its angle there (z squashed by 0.8). */
export interface Spot {
  x: number;
  z: number;
  r: number;
  a: number;
}

/**
 * n places on rings of these radii round (0, cz0), z squashed by 0.8: each ring takes a share by its length, so they
 * are evenly spaced on every ring, and each ring is turned a little against the one inside it.
 */
export function ringSpots(n: number, radii: readonly number[], cz0: number): Spot[] {
  const sum = radii.reduce((s, r) => s + r, 0);
  const share = radii.map((r) => (n * r) / sum);
  const counts = share.map((s) => Math.floor(s));
  const left = n - counts.reduce((s, c) => s + c, 0);
  const order = share.map((s, k) => [s - counts[k], k]).sort((p, q) => q[0] - p[0]);
  for (let i = 0; i < left; i++) counts[order[i][1]]++;
  const spots: Spot[] = [];
  radii.forEach((r, k) => {
    const m = counts[k];
    for (let j = 0; j < m; j++) {
      const a = ((j + k / radii.length) / m) * Math.PI * 2;
      spots.push({ x: Math.cos(a) * r, z: cz0 + Math.sin(a) * r * 0.8, r, a });
    }
  });
  return spots;
}

/**
 * A kitten's way to its place: it stands at (x0, z0) from `hold` until t0 (hold Infinity: it is not on the table
 * before it sets off, off screen or in its bowl), runs straight to its place by t1 and stands there.
 */
export interface Run {
  spot: number;
  hold: number;
  t0: number;
  x0: number;
  z0: number;
  t1: number;
}

/** A piece of a run in time: from lo to hi at (px, pz) + (vx, vz) (t - lo). */
interface Piece {
  lo: number;
  hi: number;
  px: number;
  pz: number;
  vx: number;
  vz: number;
}

/** The closest two pieces come while both are on (Infinity when they never are). */
function pieceGap(p: Piece, q: Piece): number {
  const lo = Math.max(p.lo, q.lo);
  const hi = Math.min(p.hi, q.hi);
  if (lo > hi) return Infinity;
  const dx = q.px + q.vx * (lo - q.lo) - p.px - p.vx * (lo - p.lo);
  const dz = q.pz + q.vz * (lo - q.lo) - p.pz - p.vz * (lo - p.lo);
  const vx = q.vx - p.vx;
  const vz = q.vz - p.vz;
  const vv = vx * vx + vz * vz;
  let u = vv > 1e-12 ? -(dx * vx + dz * vz) / vv : 0;
  u = Math.max(0, Math.min(hi - lo, u));
  return Math.hypot(dx + vx * u, dz + vz * u);
}

export class Gather {
  readonly runs: Run[] = [];
  private pieces: Piece[][] = [];
  private boxes: number[][] = [];
  /** what every run keeps clear of besides the runs (block) */
  private blocks: Piece[] = [];
  /** places taken */
  readonly taken: boolean[];
  readonly spots: readonly Spot[];
  readonly clear: number;
  readonly pace: number;

  /**
   * @param spots the places
   * @param clear how far apart two kittens keep (world units), less only where their two places are closer than that
   * @param pace how fast a kitten runs in (world units a second)
   */
  constructor(spots: readonly Spot[], clear: number, pace: number) {
    this.spots = spots;
    this.clear = clear;
    this.pace = pace;
    this.taken = spots.map(() => false);
  }

  private piecesOf(r: Run): Piece[] {
    const s = this.spots[r.spot];
    const out: Piece[] = [];
    if (r.hold < r.t0) out.push({ lo: r.hold, hi: r.t0, px: r.x0, pz: r.z0, vx: 0, vz: 0 });
    const T = Math.max(1e-6, r.t1 - r.t0);
    out.push({ lo: r.t0, hi: r.t1, px: r.x0, pz: r.z0, vx: (s.x - r.x0) / T, vz: (s.z - r.z0) / T });
    out.push({ lo: r.t1, hi: Infinity, px: s.x, pz: s.z, vx: 0, vz: 0 });
    return out;
  }

  /**
   * How far apart runs a and b must keep: the clearance, or a little less than the two places are apart (they stand
   * side by side there), or than the two stood apart at the start when both were already on the table then.
   */
  private need(a: Run, b: Run): number {
    const p = this.spots[a.spot];
    const q = this.spots[b.spot];
    let n = Math.min(this.clear, 0.98 * Math.hypot(p.x - q.x, p.z - q.z));
    if (a.hold <= 0 && b.hold <= 0) n = Math.min(n, 0.98 * Math.hypot(a.x0 - b.x0, a.z0 - b.z0));
    return n * this.room;
  }

  /**
   * The earliest run from (x0, z0) to place s that keeps clear of every run planned so far: setting off at tMin or
   * later (in steps of `step`), there by tMax; standing at (x0, z0) from `hold` until it sets off. Null when none, or
   * when the place is taken. `room` below 1 asks for that share of the clearance only (when there is no better way:
   * close by, never through).
   */
  plan(s: number, x0: number, z0: number, hold: number, tMin: number, tMax: number, room = 1, step = 0.02): Run | null {
    if (this.taken[s]) return null;
    this.room = room;
    try {
      return this.plan1(s, x0, z0, hold, tMin, tMax, step);
    } finally {
      this.room = 1;
    }
  }

  /** the share of the clearance asked for (plan's room) */
  private room = 1;

  private plan1(s: number, x0: number, z0: number, hold: number, tMin: number, tMax: number, step: number): Run | null {
    const sp = this.spots[s];
    const T = Math.hypot(sp.x - x0, sp.z - z0) / this.pace;
    const c = this.clear;
    const bx0 = Math.min(x0, sp.x) - c;
    const bx1 = Math.max(x0, sp.x) + c;
    const bz0 = Math.min(z0, sp.z) - c;
    const bz1 = Math.max(z0, sp.z) + c;
    // only the runs whose ways come near this one's
    const near: number[] = [];
    for (let i = 0; i < this.runs.length; i++) {
      const b = this.boxes[i];
      if (b[0] <= bx1 && b[1] >= bx0 && b[2] <= bz1 && b[3] >= bz0) near.push(i);
    }
    const run: Run = { spot: s, hold, t0: tMin, x0, z0, t1: tMin + T };
    // one standing on its place near the way: this one must be past it before it gets there (or it never gets through)
    let last = tMax - T;
    const dx = sp.x - x0;
    const dz = sp.z - z0;
    const L2 = dx * dx + dz * dz;
    for (const i of near) {
      const o = this.runs[i];
      const q = this.spots[o.spot];
      const u = L2 > 1e-12 ? Math.max(0, Math.min(1, ((q.x - x0) * dx + (q.z - z0) * dz) / L2)) : 0;
      const d = Math.hypot(x0 + dx * u - q.x, z0 + dz * u - q.z);
      const need = this.need(run, o);
      if (d >= need) continue;
      const w = Math.sqrt(need * need - d * d) / Math.max(1e-9, Math.sqrt(L2));
      last = Math.min(last, o.t1 - Math.min(1, u + w) * T);
    }
    for (let t0 = tMin; t0 <= last + 1e-9; t0 += step) {
      run.t0 = t0;
      run.t1 = t0 + T;
      if (this.fits(run, near)) return { ...run };
    }
    return null;
  }

  /**
   * Something every run keeps clear of, all the way (a kitten still jumping into its bowl as the win begins): from
   * (x0, z0) at t0 to (x1, z1) at t1, and nowhere before or after.
   */
  block(x0: number, z0: number, x1: number, z1: number, t0: number, t1: number): void {
    const T = Math.max(1e-6, t1 - t0);
    this.blocks.push({ lo: t0, hi: t1, px: x0, pz: z0, vx: (x1 - x0) / T, vz: (z1 - z0) / T });
  }

  private fits(run: Run, near: number[]): boolean {
    const mine = this.piecesOf(run);
    for (const p of mine) for (const q of this.blocks) if (pieceGap(p, q) < this.clear * this.room) return false;
    for (const i of near) {
      const need = this.need(run, this.runs[i]);
      for (const p of mine) for (const q of this.pieces[i]) if (pieceGap(p, q) < need) return false;
    }
    return true;
  }

  /** Plans in a run (from plan, or any run) and takes its place. */
  add(r: Run): void {
    const s = this.spots[r.spot];
    this.runs.push(r);
    this.pieces.push(this.piecesOf(r));
    this.boxes.push([Math.min(r.x0, s.x), Math.max(r.x0, s.x), Math.min(r.z0, s.z), Math.max(r.z0, s.z)]);
    this.taken[r.spot] = true;
  }

  /** The closest any two runs come, as a share of what they must keep (1 or more: all clear). For checks. */
  worst(): number {
    let w = Infinity;
    for (let i = 0; i < this.runs.length; i++) {
      for (let j = i + 1; j < this.runs.length; j++) {
        const need = this.need(this.runs[i], this.runs[j]);
        for (const p of this.pieces[i]) for (const q of this.pieces[j]) w = Math.min(w, pieceGap(p, q) / need);
      }
    }
    return w;
  }
}
