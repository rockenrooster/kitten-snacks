/**
 * Level generator (docs/06_LEVEL_PIPELINE.md section 3): picture in, basket lanes out.
 *
 * Step 1, generate(): play the picture forwards with baskets invented on the way, never letting
 * the slots jam. The order of invention is a winning tap order; dealing the baskets into lanes
 * without changing their relative order keeps that order playable.
 * Step 2, tune(): shuffle baskets inside and between lanes, keeping only arrangements the solver
 * can still win, until the measured difficulty reaches the target.
 * Both are deterministic for a given seed.
 */
import { type Basket, type LevelDef, MAX_COLORS, clone, createState, hasReachable, place, waiting } from './rules.ts';
import { type Rng, mulberry32, randInt } from './rng.ts';
import { type Difficulty, countWins, measure, solve } from './solver.ts';

export interface Picture {
  w: number;
  h: number;
  cells: ArrayLike<number>;
}

export interface GenParams {
  lanes: number;
  slots: number;
  /** how many baskets to aim for (the result is usually within a few of it) */
  baskets: number;
  /** 0..1: share of baskets sized without looking at what is reachable (they may have to wait) */
  hold: number;
  seed: number;
}

export interface Generated {
  lanes: Basket[][];
  /** the intended winning order, as a lane index per tap */
  solution: number[];
}

export function generate(pic: Picture, p: GenParams): Generated {
  const rng: Rng = mulberry32(p.seed);
  const s = createState({ id: 'gen', w: pic.w, h: pic.h, cells: pic.cells, lanes: [], slots: p.slots });
  const unassigned = new Array<number>(MAX_COLORS + 1).fill(0);
  for (let i = 0; i < pic.cells.length; i++) unassigned[pic.cells[i]]++;
  unassigned[0] = 0;
  const avg = Math.max(1, s.blocks / p.baskets);
  const dust = Math.max(1, Math.round(avg * 0.25));
  const draw = () => Math.max(1, Math.round(avg * (0.5 + rng())));
  const maxWait = p.slots - 1;
  const order: Basket[] = [];

  while (unassigned.some((n) => n > 0)) {
    // how many blocks would a brand-new basket of each colour eat at once?
    const avail = new Array<number>(MAX_COLORS + 1).fill(0);
    const comps: number[] = [];
    let open = 0;
    for (let c = 1; c <= MAX_COLORS; c++) {
      if (!unassigned[c]) continue;
      open += unassigned[c];
      if (hasReachable(s, c)) {
        const t = clone(s);
        const slot = place(t, { color: c, cap: unassigned[c] });
        avail[c] = unassigned[c] - (t.slots[slot]?.left ?? 0);
      }
      if (avail[c] > 0) comps.push(c);
    }

    let color = 0;
    let cap: number;
    if (waiting(s) < maxWait && rng() < p.hold) {
      // a free basket: any colour that still needs eaters, sized without looking at what is
      // reachable. It finishes at once or sits in a slot until its food is uncovered.
      let r = rng() * open;
      for (let c = 1; c <= MAX_COLORS && !color; c++) {
        r -= unassigned[c];
        if (unassigned[c] && r < 0) color = c;
      }
      if (!color) color = unassigned.findIndex((n) => n > 0);
      cap = Math.min(unassigned[color], draw());
      if (unassigned[color] - cap <= dust) cap = unassigned[color];
    } else {
      // a finisher: eats its fill at once. Colours with more food in reach are picked more often.
      // (A settled picture always has one: GDD 2.7.)
      let sum = 0;
      for (const c of comps) sum += avail[c];
      let r = rng() * sum;
      color = comps[comps.length - 1];
      for (const c of comps) {
        r -= avail[c];
        if (r < 0) {
          color = c;
          break;
        }
      }
      cap = Math.min(avail[color], draw());
      if (unassigned[color] - cap <= dust && avail[color] >= unassigned[color]) cap = unassigned[color];
    }
    unassigned[color] -= cap;
    order.push({ color, cap });
    place(s, { color, cap });
  }
  if (s.blocks !== 0) throw new Error('generator: picture not cleared (bug)');

  // deal into lanes, keeping the relative order; lane lengths stay within one of each other
  const lanes: Basket[][] = Array.from({ length: Math.min(p.lanes, order.length) }, () => []);
  const solution: number[] = [];
  const room = Math.ceil(order.length / lanes.length);
  for (let i = 0; i < order.length; i++) {
    const left = order.length - i;
    const empty = lanes.filter((l) => !l.length).length;
    const weights = lanes.map((l) => (empty >= left && l.length ? 0 : Math.max(0, room - l.length)));
    let r = rng() * weights.reduce((a, v) => a + v, 0);
    let lane = weights.findIndex((v) => v > 0);
    for (let k = 0; k < weights.length; k++) {
      r -= weights[k];
      if (r < 0) {
        lane = k;
        break;
      }
    }
    lanes[lane].push(order[i]);
    solution.push(lane);
  }
  return { lanes, solution };
}

export function toLevel(id: string, pic: Picture, lanes: Basket[][], slots: number): LevelDef {
  return { id, w: pic.w, h: pic.h, cells: Array.from(pic.cells), lanes, slots };
}

// ---- sleepy baskets ---------------------------------------------------------------------------

/**
 * Makes `count` baskets of a level sleepy (GDD 2.10) so that the given winning order still plays. Each is one the order
 * taps after it could first be reached, and it wakes one tap before that turn at the latest: it really holds its lane
 * back for a while, and the player sees its number go down. Never the first basket of a lane, never two in one lane
 * next to each other. Fewer when the level has no room for them.
 */
export function addNaps(level: LevelDef, solution: number[], count: number, rng: Rng): LevelDef {
  const turn = level.lanes.map((l) => l.map(() => 0));
  const head = level.lanes.map(() => 0);
  solution.forEach((lane, t) => (turn[lane][head[lane]++] = t));
  const lanes: Basket[][] = level.lanes.map((l) => l.map((b) => ({ color: b.color, cap: b.cap })));
  const spots: { lane: number; i: number }[] = [];
  // it can be at the front from tap i on (the ones before it gone); sleepy only pays when its turn comes later
  lanes.forEach((l, lane) => l.forEach((_, i) => { if (i > 0 && turn[lane][i] >= i + 2) spots.push({ lane, i }); }));
  let left = count;
  while (left > 0 && spots.length) {
    const [s] = spots.splice(randInt(rng, spots.length), 1);
    const l = lanes[s.lane];
    if (l[s.i - 1]?.nap || l[s.i + 1]?.nap) continue;
    const t = turn[s.lane][s.i];
    // wakes at its turn or the tap before, and always later than it could come to the front
    l[s.i].nap = Math.max(s.i + 1, t - randInt(rng, 2));
    left--;
  }
  return { ...level, lanes };
}

/** Does every sleepy basket really sleep for a while at the front, and wake with a few baskets still to come? */
export function napsMatter(level: LevelDef): boolean {
  const total = level.lanes.reduce((n, l) => n + l.length, 0);
  return level.lanes.every((l) => l.every((b, i) => !b.nap || (i > 0 && b.nap > i && b.nap <= total - 3 && !l[i - 1].nap)));
}

// ---- tuning -----------------------------------------------------------------------------------

function mutate(lanes: Basket[][], rng: Rng): Basket[][] {
  const out = lanes.map((l) => l.slice());
  const op = rng();
  const a = randInt(rng, out.length);
  if (op < 0.4) {
    // swap two neighbours in a lane
    if (out[a].length < 2) return out;
    const i = randInt(rng, out[a].length - 1);
    [out[a][i], out[a][i + 1]] = [out[a][i + 1], out[a][i]];
  } else if (op < 0.8) {
    // move one basket anywhere
    const b = randInt(rng, out.length);
    const [x] = out[a].splice(randInt(rng, out[a].length), 1);
    out[b].splice(randInt(rng, out[b].length + 1), 0, x);
  } else {
    // reverse a run of 2-4 in a lane
    if (out[a].length < 3) return out;
    const i = randInt(rng, out[a].length - 2);
    const n = 2 + randInt(rng, Math.min(3, out[a].length - i - 1));
    out[a].splice(i, 0, ...out[a].splice(i, n).reverse());
  }
  return out;
}

export interface TuneOptions {
  /** target difficulty score 0..100 (solver.ts measure) */
  target: number;
  seed: number;
  iterations?: number;
  /** stop when |score - target| <= tolerance */
  tolerance?: number;
  /** extra condition a candidate must meet to be kept (it is already known to be winnable) */
  accept?: (level: LevelDef) => boolean;
  /** how far a lane may differ from the average length (default 2) */
  laneSlack?: number;
}

export interface Tuned {
  level: LevelDef;
  difficulty: Difficulty;
  iterations: number;
}

export function tune(start: LevelDef, o: TuneOptions): Tuned {
  const rng = mulberry32(o.seed ^ 0x5bd1e995);
  const iters = o.iterations ?? 600;
  const tol = o.tolerance ?? 4;
  const count = start.lanes.reduce((n, l) => n + l.length, 0);
  const per = count / start.lanes.length;
  const slack = o.laneSlack ?? 2;
  const lo = Math.max(1, Math.min(2, count), Math.floor(per) - slack);
  const hi = Math.ceil(per) + slack;
  const quick = (lv: LevelDef) => measure(lv, 1, 80, 40, 30_000);

  let best = start;
  let bd = quick(best);
  let it = 0;
  for (; it < iters && Math.abs(bd.score - o.target) > tol; it++) {
    const lanes = mutate(best.lanes, rng);
    if (lanes.some((l) => l.length < lo || l.length > hi)) continue;
    const cand: LevelDef = { ...best, lanes };
    if (!solve(cand, { nodeBudget: 30_000 }).solvable) continue;
    if (o.accept && !o.accept(cand)) continue;
    const d = quick(cand);
    // closer to the target wins; at the same distance the tray pressure breaks the tie, so the
    // search still has a slope to follow while random play never jams yet
    const da = Math.abs(d.score - o.target);
    const db = Math.abs(bd.score - o.target);
    const up = bd.score < o.target ? d.pressure >= bd.pressure : d.pressure <= bd.pressure;
    if (da < db || (da === db && up)) {
      best = cand;
      bd = d;
    }
  }
  return { level: best, difficulty: bd, iterations: it };
}

/**
 * Rearranges the lanes until exactly one tap order wins (the last five levels).
 * 1. Random changes while the number of winning orders is still large: the count is exact when it
 *    fits the node budget, otherwise the difficulty score is pushed up instead.
 * 2. Once it is small, every single move of one basket is tried and the best is taken, until the
 *    count is 1 or no move helps (then random changes again).
 * Lanes may become uneven (a forced ending needs it) but never shorter than `minLane`.
 */
export function tuneUnique(
  start: LevelDef,
  o: { seed: number; iterations?: number; nodeBudget?: number; minLane?: number },
): { level: LevelDef; wins: number; iterations: number } {
  const rng = mulberry32(o.seed ^ 0x2545f491);
  const iters = o.iterations ?? 3000;
  const budget = o.nodeBudget ?? 120_000;
  const minLane = o.minLane ?? 3;
  // counting stops at `cap`: a candidate that is no better than the best is dropped early
  const wins = (lv: LevelDef, cap = Infinity) => {
    const r = countWins(lv, cap, budget);
    return r.proven ? r.count : Infinity;
  };
  const score = (lv: LevelDef) => measure(lv, 1, 60, 30, 20_000).score;
  const ok = (lanes: Basket[][]) => lanes.every((l) => l.length >= minLane);
  let best = start;
  let bw = wins(best);
  let bs = bw === Infinity ? score(best) : 100;
  let it = 0;

  const sweep = (): boolean => {
    // every move of one basket to every other place
    let pick: Basket[][] | null = null;
    let pw = bw;
    const L = best.lanes;
    for (let a = 0; a < L.length; a++) {
      for (let i = 0; i < L[a].length; i++) {
        for (let b = 0; b < L.length; b++) {
          for (let j = 0; j <= L[b].length - (a === b ? 1 : 0); j++) {
            if (a === b && j === i) continue;
            const lanes = L.map((l) => l.slice());
            const [x] = lanes[a].splice(i, 1);
            lanes[b].splice(j, 0, x);
            if (!ok(lanes)) continue;
            const w = wins({ ...best, lanes }, pw);
            if (w >= 1 && w < pw) {
              pw = w;
              pick = lanes;
              if (w === 1) break;
            }
          }
          if (pw === 1) break;
        }
        if (pw === 1) break;
      }
      if (pw === 1) break;
    }
    if (!pick) return false;
    best = { ...best, lanes: pick };
    bw = pw;
    return true;
  };

  while (it < iters && bw !== 1) {
    if (bw <= 400 && sweep()) continue;
    // random step
    for (let k = 0; k < 60 && it < iters; k++, it++) {
      const lanes = mutate(best.lanes, rng);
      if (!ok(lanes)) continue;
      const cand: LevelDef = { ...best, lanes };
      if (!solve(cand, { nodeBudget: 20_000 }).solvable) continue;
      const w = wins(cand, bw === Infinity ? Infinity : Math.ceil(bw * 1.5) + 1);
      if (w < 1) continue;
      if (w === Infinity && bw === Infinity) {
        const sc = score(cand);
        if (sc >= bs) {
          best = cand;
          bs = sc;
        }
      } else if (w <= bw * 1.5) {
        // small steps uphill are allowed: they get the sweep out of a dead end
        const improved = w < bw;
        best = cand;
        bw = w;
        if (improved && bw <= 400) break;
      }
    }
  }
  return { level: best, wins: bw, iterations: it };
}
