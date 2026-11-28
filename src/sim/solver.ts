/**
 * Solver and difficulty meters (docs/06_LEVEL_PIPELINE.md sections 4-5).
 * Depth-first search over tap orders with a table of dead states. Deterministic.
 */
import { type LevelDef, type State, canTap, clone, createState, hashState, tap, waiting } from './rules.ts';
import { type Rng, mulberry32, randInt } from './rng.ts';

export interface SolveResult {
  solvable: boolean;
  /** lane index per tap */
  solution: number[];
  nodes: number;
  /** false = the node budget ran out before the search finished (then "not solvable" is not a proof) */
  proven: boolean;
}

/** `from`: search from this state (it is not modified) instead of from the start of the level. */
export function solve(level: LevelDef, opts: { slots?: number; nodeBudget?: number; from?: State } = {}): SolveResult {
  const budget = opts.nodeBudget ?? 300_000;
  const dead = new Set<number>();
  const path: number[] = [];
  let nodes = 0;
  let aborted = false;

  const dfs = (s: State): boolean => {
    if (++nodes > budget) {
      aborted = true;
      return false;
    }
    const before = waiting(s);
    const kids: { lane: number; s: State; h: number; dw: number; eaten: number }[] = [];
    for (let lane = 0; lane < s.head.length; lane++) {
      if (!canTap(s, lane)) continue;
      const c = clone(s);
      const st = tap(c, lane);
      if (st === 'won') {
        path.push(lane);
        return true;
      }
      if (st === 'jammed') continue;
      const h = hashState(c);
      if (dead.has(h)) continue;
      kids.push({ lane, s: c, h, dw: waiting(c) - before, eaten: s.blocks - c.blocks });
    }
    // try the moves that free or keep slots first, then the ones that eat the most
    kids.sort((a, b) => a.dw - b.dw || b.eaten - a.eaten || a.lane - b.lane);
    for (const k of kids) {
      if (dead.has(k.h)) continue;
      path.push(k.lane);
      if (dfs(k.s)) return true;
      path.pop();
      if (aborted) return false;
      dead.add(k.h);
    }
    return false;
  };

  const solvable = dfs(opts.from ? clone(opts.from) : createState(level, opts.slots));
  return { solvable, solution: solvable ? path.slice() : [], nodes, proven: solvable || !aborted };
}

/** Smallest number of holding slots with which the level can still be won (0 = not even with level.slots). */
export function minSlots(level: LevelDef, nodeBudget = 300_000): number {
  for (let n = 1; n <= level.slots; n++) {
    if (solve(level, { slots: n, nodeBudget }).solvable) return n;
  }
  return 0;
}

/**
 * How many different tap orders win the level, counted up to `cap`. `count === 1 && proven` is the
 * proof that a level has exactly one correct way to be completed (the last five levels need it).
 */
export function countWins(level: LevelDef, cap = 2, nodeBudget = 400_000): { count: number; proven: boolean } {
  const memo = new Map<number, number>();
  let nodes = 0;
  let aborted = false;
  const go = (s: State): number => {
    if (++nodes > nodeBudget) {
      aborted = true;
      return 0;
    }
    let total = 0;
    for (let lane = 0; lane < s.head.length && total < cap; lane++) {
      if (!canTap(s, lane)) continue;
      const c = clone(s);
      const st = tap(c, lane);
      if (st === 'won') total++;
      else if (st === 'playing') {
        const h = hashState(c);
        let v = memo.get(h);
        if (v === undefined) {
          v = go(c);
          if (aborted) return total;
          memo.set(h, v);
        }
        total += v;
      }
    }
    return Math.min(total, cap);
  };
  const count = go(createState(level));
  return { count, proven: !aborted };
}

/** Replays a tap list. Returns the final state, or null if a tap was illegal. */
export function replay(level: LevelDef, taps: number[]): State | null {
  const s = createState(level);
  for (const lane of taps) {
    if (!canTap(s, lane)) return null;
    tap(s, lane);
  }
  return s;
}

// ---- bots: how forgiving is the level? --------------------------------------------------------

export interface Playout {
  won: boolean;
  taps: number;
  peak: number;
}

/** Taps a random legal basket until the level is won or jammed. */
export function playRandom(level: LevelDef, rng: Rng): Playout {
  const s = createState(level);
  for (;;) {
    const legal: number[] = [];
    for (let i = 0; i < s.head.length; i++) if (canTap(s, i)) legal.push(i);
    if (!legal.length) return { won: false, taps: s.taps, peak: s.peak };
    const st = tap(s, legal[randInt(rng, legal.length)]);
    if (st !== 'playing') return { won: st === 'won', taps: s.taps, peak: s.peak };
  }
}

/**
 * The "careful beginner": looks one tap ahead only. Takes a basket that leaves no extra basket
 * waiting if there is one (ties: most blocks eaten), otherwise a random one. `eps` = share of
 * careless taps.
 */
export function playGreedy(level: LevelDef, rng: Rng, eps = 0.1): Playout {
  let s = createState(level);
  for (;;) {
    const before = waiting(s);
    const kids: { s: State; st: string; dw: number; eaten: number }[] = [];
    for (let i = 0; i < s.head.length; i++) {
      if (!canTap(s, i)) continue;
      const c = clone(s);
      const st = tap(c, i);
      kids.push({ s: c, st, dw: waiting(c) - before, eaten: s.blocks - c.blocks });
    }
    if (!kids.length) return { won: false, taps: s.taps, peak: s.peak };
    let pick: (typeof kids)[number];
    if (rng() < eps) {
      pick = kids[randInt(rng, kids.length)];
    } else {
      const bestDw = Math.min(...kids.map((k) => k.dw));
      let pool = kids.filter((k) => k.dw === bestDw);
      if (bestDw <= 0) {
        const bestEaten = Math.max(...pool.map((k) => k.eaten));
        pool = pool.filter((k) => k.eaten === bestEaten);
      }
      pick = pool[randInt(rng, pool.length)];
    }
    s = pick.s;
    if (pick.st !== 'playing') return { won: pick.st === 'won', taps: s.taps, peak: s.peak };
  }
}

export interface Difficulty {
  baskets: number;
  /** min slots a perfect player needs */
  minSlots: number;
  /** win rate of random tapping, 0..1 */
  pRandom: number;
  /** win rate of the careful beginner, 0..1 */
  pGreedy: number;
  /** how full the tray gets under random tapping: mean of (most baskets waiting / slots), 0..1 */
  pressure: number;
  /** 0 (cannot lose) .. 100 (needs a plan from the first tap) */
  score: number;
  band: Band;
}

export const BANDS = ['breezy', 'easy', 'medium', 'tricky', 'hard'] as const;
export type Band = (typeof BANDS)[number];

export function bandOf(score: number): Band {
  return score < 12 ? 'breezy' : score < 30 ? 'easy' : score < 50 ? 'medium' : score < 70 ? 'tricky' : 'hard';
}

/** Deterministic for a given level and seed. */
export function measure(level: LevelDef, seed = 1, nRandom = 300, nGreedy = 120, nodeBudget = 300_000): Difficulty {
  const rng = mulberry32(seed);
  let wr = 0;
  let peaks = 0;
  for (let i = 0; i < nRandom; i++) {
    const r = playRandom(level, rng);
    if (r.won) wr++;
    peaks += r.peak;
  }
  let wg = 0;
  for (let i = 0; i < nGreedy; i++) if (playGreedy(level, rng).won) wg++;
  const pRandom = wr / nRandom;
  const pGreedy = wg / nGreedy;
  const m = minSlots(level, nodeBudget);
  const baskets = level.lanes.reduce((n, l) => n + l.length, 0);
  // slack: spare slots a perfect player has, as a share of what the level gives
  const tight = m > 0 ? (m - 1) / Math.max(1, level.slots - 1) : 1;
  const score = Math.round(100 * (0.45 * (1 - pGreedy) + 0.35 * (1 - Math.sqrt(pRandom)) + 0.2 * tight));
  const pressure = Math.round((peaks / nRandom / level.slots) * 1000) / 1000;
  return { baskets, minSlots: m, pRandom, pGreedy, pressure, score, band: bandOf(score) };
}
