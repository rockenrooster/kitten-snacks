/**
 * Where kittens may walk. The picture is a grid of cells; a kitten walks only through open cells (empty, or the ring
 * of cells just outside the picture, which is always open), never through a block, and never squeezes diagonally
 * between two blocks that touch at a corner. Outside the ring the board is free.
 *
 * Coordinates: world x, z. "Padded" cells (px, py) run 0..w+2m-1, 0..h+2m-1 with a margin of m always-open cells
 * round the picture (wide enough for a kitten); inner cell (x, y) = (px-m, py-m).
 * Pure logic, no three.js: the director plans with it, the tests check it.
 */
import { LAYOUT } from '../assets/art/layout.ts';

export interface Route {
  /** x, z pairs from start to end, already straightened */
  pts: number[];
  /** inner cells (y * w + x) the route passes through */
  cells: number[];
}

export class PathGrid {
  readonly w: number;
  readonly h: number;
  readonly cell: number;
  /** open cells round the picture */
  readonly m: number;
  /** world position of padded cell (0, 0)'s centre */
  private ox: number;
  private oz: number;
  private pw: number;
  private ph: number;
  private prev: Int32Array;
  private queue: Int32Array;
  /** 1 = open, per padded cell (filled by route) */
  private pass: Uint8Array;

  constructor(w: number, h: number, cell: number, margin = 1) {
    this.w = w;
    this.h = h;
    this.cell = cell;
    this.m = Math.max(1, margin);
    this.pw = w + 2 * this.m;
    this.ph = h + 2 * this.m;
    this.ox = (-this.m - (w - 1) / 2) * cell;
    this.oz = LAYOUT.pictureZ + (-this.m - (h - 1) / 2) * cell;
    this.prev = new Int32Array(this.pw * this.ph);
    this.queue = new Int32Array(this.pw * this.ph);
    this.pass = new Uint8Array(this.pw * this.ph);
  }

  /** Padded cell under a world point (may lie outside the padded grid). */
  cellAt(x: number, z: number): [number, number] {
    return [Math.round((x - this.ox) / this.cell), Math.round((z - this.oz) / this.cell)];
  }

  centre(px: number, py: number): [number, number] {
    return [this.ox + px * this.cell, this.oz + py * this.cell];
  }

  /** Padded coordinates of inner cell (x, y). */
  pad(x: number, y: number): [number, number] {
    return [x + this.m, y + this.m];
  }

  inside(px: number, py: number): boolean {
    return px >= 0 && py >= 0 && px < this.pw && py < this.ph;
  }

  /** The padded cell nearest to a world point, clamped onto the grid (a point outside lands on the ring). */
  nearest(x: number, z: number): [number, number] {
    const [px, py] = this.cellAt(x, z);
    return [Math.max(0, Math.min(this.pw - 1, px)), Math.max(0, Math.min(this.ph - 1, py))];
  }

  /**
   * A route from a world point to `end` (a world point inside padded cell `goal`). An inner cell is open when
   * `popAt[y * w + x] <= limit` (the time its block is gone; -Infinity = empty); the margin is always open. `clear`
   * is the clearance a kitten keeps from blocks when the route is straightened. Null when the goal cannot be reached.
   */
  route(fromX: number, fromZ: number, goal: [number, number], endX: number, endZ: number, popAt: Float64Array, limit: number, clear: number): Route | null {
    const { pw, ph, prev, queue, pass, m, w } = this;
    // which padded cells are open
    pass.fill(1);
    for (let y = 0; y < this.h; y++) {
      const row = (y + m) * pw + m;
      for (let x = 0; x < w; x++) pass[row + x] = popAt[y * w + x] <= limit ? 1 : 0;
    }
    let [sx, sy] = this.nearest(fromX, fromZ);
    if (!pass[sy * pw + sx]) {
      // standing over a block's border: the nearest open neighbour
      let best = -1;
      let bestD = Infinity;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = sx + dx;
        const ny = sy + dy;
        if (nx < 0 || ny < 0 || nx >= pw || ny >= ph || !pass[ny * pw + nx]) continue;
        const d = Math.hypot(this.ox + nx * this.cell - fromX, this.oz + ny * this.cell - fromZ);
        if (d < bestD) {
          bestD = d;
          best = ny * pw + nx;
        }
      }
      if (best < 0) return null;
      sx = best % pw;
      sy = (best / pw) | 0;
    }
    const startI = sy * pw + sx;
    const goalI = goal[1] * pw + goal[0];
    if (!pass[goalI] && goalI !== startI) return null;
    // breadth-first over 8 neighbours; a diagonal step needs both side cells open
    prev.fill(-2);
    let head = 0;
    let tail = 0;
    prev[startI] = -1;
    queue[tail++] = startI;
    let found = startI === goalI;
    while (head < tail && !found) {
      const i = queue[head++];
      const x = i % pw;
      const y = (i - x) / pw;
      for (let k = 0; k < 8; k++) {
        const dx = DX[k];
        const dy = DY[k];
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= pw || ny >= ph) continue;
        const n = ny * pw + nx;
        if (!pass[n] || prev[n] !== -2) continue;
        if (dx && dy && (!pass[i + dx] || !pass[i + dy * pw])) continue;
        prev[n] = i;
        if (n === goalI) {
          found = true;
          break;
        }
        queue[tail++] = n;
      }
    }
    if (!found) return null;
    // the chain of cell centres, start to goal
    const chain: number[] = [];
    for (let i = goalI; i >= 0; i = prev[i]) chain.push(i);
    chain.reverse();
    const raw: number[] = [fromX, fromZ];
    for (let j = 1; j < chain.length - 1; j++) raw.push(this.ox + (chain[j] % pw) * this.cell, this.oz + ((chain[j] / pw) | 0) * this.cell);
    raw.push(endX, endZ);
    // straighten: from each point, walk forward while the next point can still be seen with the kitten's clearance
    // (at most 16 points ahead: linear in the route's length)
    const pts: number[] = [raw[0], raw[1]];
    let a = 0;
    const n = raw.length / 2;
    while (a < n - 1) {
      let b = a + 1;
      const far = Math.min(n - 1, a + 16);
      while (b < far && this.sees(raw[a * 2], raw[a * 2 + 1], raw[(b + 1) * 2], raw[(b + 1) * 2 + 1], clear)) b++;
      pts.push(raw[b * 2], raw[b * 2 + 1]);
      a = b;
    }
    // every inner cell the straightened route passes within a kitten's width of (corners included)
    const cells: number[] = [];
    const seen = new Set<number>();
    const half = this.cell / 2;
    const r2 = clear * clear;
    for (let j = 2; j < pts.length; j += 2) {
      const ax = pts[j - 2], az = pts[j - 1], bx = pts[j], bz = pts[j + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (this.cell * 0.2)));
      for (let s = 0; s <= steps; s++) {
        const sx2 = ax + ((bx - ax) * s) / steps;
        const sz2 = az + ((bz - az) * s) / steps;
        const px = Math.round((sx2 - this.ox) / this.cell);
        const py = Math.round((sz2 - this.oz) / this.cell);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const x = px + dx - m;
            const y = py + dy - m;
            if (x < 0 || y < 0 || x >= w || y >= this.h) continue;
            const ex = Math.max(0, Math.abs(sx2 - (this.ox + (px + dx) * this.cell)) - half);
            const ez = Math.max(0, Math.abs(sz2 - (this.oz + (py + dy) * this.cell)) - half);
            if ((dx || dy) && ex * ex + ez * ez >= r2 * 0.999) continue;
            const c = y * w + x;
            if (!seen.has(c)) {
              seen.add(c);
              cells.push(c);
            }
          }
        }
      }
    }
    return { pts, cells };
  }

  /** Padded cell of index i (as `region` gives them). */
  cellOf(i: number): [number, number] {
    return [i % this.pw, (i / this.pw) | 0];
  }

  /**
   * The padded cells (as indices) a kitten at (x, z) can walk to, an inner cell open when `popAt <= limit`. On a closed
   * cell: `nudge` starts from its nearest open neighbour (a kitten over a block's border), otherwise it is just that
   * cell (a snack a kitten leaps onto).
   */
  region(x: number, z: number, popAt: Float64Array, limit: number, nudge: boolean): number[] {
    const { pw, ph, prev, queue, pass, m, w } = this;
    pass.fill(1);
    for (let y = 0; y < this.h; y++) {
      const row = (y + m) * pw + m;
      for (let i = 0; i < w; i++) pass[row + i] = popAt[y * w + i] <= limit ? 1 : 0;
    }
    const [sx, sy] = this.nearest(x, z);
    let s = sy * pw + sx;
    if (!pass[s] && nudge) {
      let bestD = Infinity;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = sx + dx;
        const ny = sy + dy;
        if (nx < 0 || ny < 0 || nx >= pw || ny >= ph || !pass[ny * pw + nx]) continue;
        const d = Math.hypot(this.ox + nx * this.cell - x, this.oz + ny * this.cell - z);
        if (d < bestD) {
          bestD = d;
          s = ny * pw + nx;
        }
      }
    }
    if (!pass[s]) return [s];
    prev.fill(-2);
    let head = 0;
    let tail = 0;
    prev[s] = -1;
    queue[tail++] = s;
    while (head < tail) {
      const i = queue[head++];
      const cx = i % pw;
      const cy = (i - cx) / pw;
      for (let k = 0; k < 8; k++) {
        const dx = DX[k];
        const dy = DY[k];
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= pw || ny >= ph) continue;
        const n = ny * pw + nx;
        if (!pass[n] || prev[n] !== -2) continue;
        if (dx && dy && (!pass[i + dx] || !pass[i + dy * pw])) continue;
        prev[n] = i;
        queue[tail++] = n;
      }
    }
    return Array.from(queue.subarray(0, tail));
  }

  /** Can a kitten walk straight from a to b, keeping `clear` away from every closed cell (of the last `route`)? */
  sees(ax: number, az: number, bx: number, bz: number, clear: number): boolean {
    const { pw, ph, pass, cell, ox, oz } = this;
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(len / (cell * 0.25)));
    const half = cell / 2;
    for (let s = 0; s <= steps; s++) {
      const x = ax + ((bx - ax) * s) / steps;
      const z = az + ((bz - az) * s) / steps;
      const px = Math.round((x - ox) / cell);
      const py = Math.round((z - oz) / cell);
      for (let dy = -1; dy <= 1; dy++) {
        const qy = py + dy;
        if (qy < 0 || qy >= ph) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const qx = px + dx;
          if (qx < 0 || qx >= pw || pass[qy * pw + qx]) continue;
          // distance from the point to this closed cell's square
          const ex = Math.max(0, Math.abs(x - (ox + qx * cell)) - half);
          const ez = Math.max(0, Math.abs(z - (oz + qy * cell)) - half);
          if (ex * ex + ez * ez < clear * clear) return false;
        }
      }
    }
    return true;
  }
}

const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DY = [0, 0, 1, -1, 1, -1, 1, -1];

/** Length of a polyline of x, z pairs. */
export function pathLength(pts: number[]): number {
  let L = 0;
  for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return L;
}

/** The point at fraction u (0..1) of a polyline's length, and the heading there. `out` = [x, z, yaw, index]. */
export function alongPath(pts: number[], u: number, out: number[]): number[] {
  const L = pathLength(pts);
  let want = Math.max(0, Math.min(1, u)) * L;
  for (let i = 2; i < pts.length; i += 2) {
    const dx = pts[i] - pts[i - 2];
    const dz = pts[i + 1] - pts[i - 1];
    const d = Math.hypot(dx, dz);
    if (want <= d || i === pts.length - 2) {
      const f = d > 1e-9 ? Math.min(1, want / d) : 1;
      out[0] = pts[i - 2] + dx * f;
      out[1] = pts[i - 1] + dz * f;
      out[2] = d > 1e-9 ? Math.atan2(dx, dz) : out[2] ?? 0;
      out[3] = i / 2 - 1;
      return out;
    }
    want -= d;
  }
  out[0] = pts[0];
  out[1] = pts[1];
  out[3] = 0;
  return out;
}

/** The first part of a polyline, up to fraction u: ends exactly where `alongPath(u)` is. */
export function cutPath(pts: number[], u: number): number[] {
  const p = alongPath(pts, u, [0, 0, 0, 0]);
  return [...pts.slice(0, (p[3] + 1) * 2), p[0], p[1]];
}

/** The rest of a polyline, from fraction u: starts exactly where `alongPath(u)` is (its first leg is part of leg p[3]). */
export function restPath(pts: number[], u: number): number[] {
  const p = alongPath(pts, u, [0, 0, 0, 0]);
  return [p[0], p[1], ...pts.slice((p[3] + 1) * 2)];
}
