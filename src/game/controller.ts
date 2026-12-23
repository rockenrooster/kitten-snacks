/**
 * The controller owns the rules state of one level: taps, boosters, history for Yarn Rewind, peek, stars, hints.
 * It runs the rules at once (the simulation runs ahead, GDD section 3) and hands each move's bites to the director.
 * No rendering, no clock: the tests drive it directly.
 */
import { solve } from '../sim/solver.ts';
import { type Bite, type LevelDef, type State, type Status, addSlot, canTap, clone, createState, frontBasket, napLeft, status, tap, waiting, whistle } from '../sim/rules.ts';
import { type LevelData, toLevelDef } from './levels.ts';
import type { BoosterId } from './tuning.ts';

/** A bite with its place in the whole level: `gid` is the rules' bite counter, `gcause` the bite that uncovered it. */
export interface GBite extends Bite {
  gid: number;
  gcause: number;
}

export interface Move {
  kind: 'tap' | 'whistle';
  lane: number;
  /** a tap: the basket's place in its lane (0 = the first); the stage picks its kittens by it */
  index?: number;
  slot: number;
  color: number;
  cap: number;
  bites: GBite[];
  status: Status;
  /** cushions in use after the move */
  waiting: number;
}

export class Controller {
  readonly level: LevelData;
  readonly def: LevelDef;
  state: State;
  /** states before each move, for Yarn Rewind */
  private history: State[] = [];
  boostersUsed = 0;
  spareUsed = false;
  /** Mama lent a cushion (kindness rule): the win is worth one star */
  readonly lent: boolean;
  /** the booster this level teaches (levels 5, 8, 11): its first use is the lesson and costs no star; null: none, or done */
  private lesson: BoosterId | null;

  constructor(level: LevelData, opts: { lent?: boolean; lesson?: BoosterId | null } = {}) {
    this.level = level;
    this.lent = !!opts.lent;
    this.lesson = opts.lesson ?? null;
    this.def = toLevelDef(level, this.lent ? 1 : 0);
    this.state = createState(this.def);
  }

  get status(): Status {
    return status(this.state);
  }
  get slots(): number {
    return this.state.slots.length;
  }
  get waiting(): number {
    return waiting(this.state);
  }
  get free(): number {
    return this.slots - this.waiting;
  }
  get canRewind(): boolean {
    return this.history.length > 0;
  }
  get taps(): number {
    return this.state.taps;
  }

  canTap(lane: number): boolean {
    return this.status === 'playing' && canTap(this.state, lane);
  }

  /** A sleepy front basket: how many more baskets must go before it wakes (0: awake, or the lane is empty). */
  napLeft(lane: number): number {
    return napLeft(this.state, lane);
  }

  /** A booster was used: it counts against the stars, unless it is the lesson of the level. */
  private used(b: BoosterId): void {
    if (this.lesson === b) this.lesson = null;
    else this.boostersUsed++;
  }

  /** Lane index of the front basket of each lane, or -1 when the lane is empty. */
  front(lane: number) {
    return frontBasket(this.state, lane);
  }

  tap(lane: number): Move | null {
    if (!this.canTap(lane)) return null;
    const before = clone(this.state);
    const b = frontBasket(this.state, lane)!;
    const index = this.state.head[lane];
    const slot = this.state.slots.indexOf(null);
    const out: Bite[] = [];
    const base = this.state.bites;
    const st = tap(this.state, lane, out);
    this.history.push(before);
    return { kind: 'tap', lane, index, slot, color: b.color, cap: b.cap, bites: this.globalize(out, base), status: st, waiting: this.waiting };
  }

  /** Treat Whistle on a waiting basket. */
  whistle(slot: number): Move | null {
    const b = this.state.slots[slot];
    if (!b || this.status !== 'playing' && this.status !== 'jammed') return null;
    const before = clone(this.state);
    const out: Bite[] = [];
    const base = this.state.bites;
    const st = whistle(this.state, slot, out);
    this.history.push(before);
    this.used('whistle');
    return { kind: 'whistle', lane: -1, slot, color: b.color, cap: b.cap, bites: this.globalize(out, base), status: st, waiting: this.waiting };
  }

  /** Spare Cushion: once per level. */
  addSlot(): boolean {
    if (this.spareUsed || this.status === 'won') return false;
    addSlot(this.state);
    // the history keeps the extra cushion too, so a rewind does not take it back
    for (const h of this.history) addSlot(h);
    this.spareUsed = true;
    this.used('cushion');
    return true;
  }

  /** Yarn Rewind: back to the state before the last move. */
  rewind(): boolean {
    const prev = this.history.pop();
    if (!prev) return false;
    this.state = prev;
    this.used('rewind');
    return true;
  }

  /** Back to the start (retry). Keeps a spare cushion if one was used? No: a retry is a fresh try. */
  restart(): void {
    this.state = createState(this.def);
    this.history = [];
    this.boostersUsed = 0;
    this.hintsUsed = 0;
    this.spareUsed = false;
  }

  /** What a tap on this lane would eat right now (GDD 3, peek; a sleepy basket too, as if it woke). Runs the real rules on a copy. */
  peek(lane: number): { bites: Bite[]; slot: number; wouldWait: boolean } | null {
    if (this.status !== 'playing' || !frontBasket(this.state, lane) || this.free === 0) return null;
    const c = clone(this.state);
    const slot = c.slots.indexOf(null);
    const out: Bite[] = [];
    tap(c, lane, out);
    return { bites: out, slot, wouldWait: c.slots[slot] !== null };
  }

  /** Can the current state still be won? (Mama's hints; at most `nodes` search nodes; true when unsure.) */
  winnable(nodes: number): boolean {
    const st = this.status;
    if (st === 'won') return true;
    if (st === 'jammed') return false;
    const r = solve(this.def, { from: this.state, nodeBudget: nodes, slots: this.slots });
    return r.solvable || !r.proven;
  }

  /** Mama's hints used this try: a win with one is worth two stars at most. */
  hintsUsed = 0;

  /**
   * Mama's hint: a lane whose tap is the first of a win from here (the solver, at most `nodes` steps); when the search
   * runs out, the tap that keeps the most cushions free and eats the most (as the solver would try first); -1 when
   * nothing can be won from here (a rewind is the way).
   */
  hint(nodes: number): number {
    if (this.status !== 'playing') return -1;
    const r = solve(this.def, { from: this.state, nodeBudget: nodes, slots: this.slots });
    if (r.solvable && r.solution.length) return r.solution[0];
    if (r.proven) return -1;
    let best = -1, bw = Infinity, be = -1;
    const before = waiting(this.state);
    for (let lane = 0; lane < this.state.head.length; lane++) {
      if (!this.canTap(lane)) continue;
      const c = clone(this.state);
      if (tap(c, lane) === 'jammed') continue;
      const dw = waiting(c) - before, eaten = this.state.blocks - c.blocks;
      if (dw < bw || (dw === bw && eaten > be)) {
        best = lane;
        bw = dw;
        be = eaten;
      }
    }
    return best;
  }

  /**
   * Stars for a win (GDD section 6; owner, 2026-11-29: "sometimes a perfect quick run only results in one star"): a win
   * without help is worth 2 at least, 3 when calm (never fewer than 2 cushions free, or within one basket of the
   * calmest the level allows); one of Mama's hints keeps it to 2; a booster or Mama's spare cushion makes it 1.
   */
  stars(): number {
    if (this.status !== 'won') return 0;
    if (this.lent || this.boostersUsed > 0) return 1;
    return this.calm() && this.hintsUsed === 0 ? 3 : 2;
  }

  /** Why a win is worth fewer than 3 stars (the win card says it), or '' when it is not. */
  starsWhy(): '' | 'lent' | 'booster' | 'cushions' | 'hint' {
    if (this.status !== 'won') return '';
    if (this.lent) return 'lent';
    if (this.boostersUsed > 0) return 'booster';
    if (!this.calm()) return 'cushions';
    return this.hintsUsed > 0 ? 'hint' : '';
  }

  /** The cushions never came down to fewer than 2 free, or the waiting baskets stayed within one of the level's best. */
  private calm(): boolean {
    return this.state.peak <= Math.max(this.level.par + 1, this.level.slots - 2);
  }

  /** The waiting baskets, by slot. */
  waitingSlots(): number[] {
    const out: number[] = [];
    this.state.slots.forEach((b, i) => b && out.push(i));
    return out;
  }

  private globalize(out: Bite[], base: number): GBite[] {
    const { pw } = this.state.geo;
    return out.map((b, i) => ({ ...b, gid: base + i, gcause: b.cause >= 0 ? base + b.cause : this.state.exposer[(b.y + 1) * pw + b.x + 1] }));
  }
}
