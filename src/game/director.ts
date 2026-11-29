/**
 * The director turns the bites of each move into timed beats (GDD section 3): which kitten runs where and when, when
 * each block pops, when baskets land, fill, wait and leave. Pure logic with its own clock, no rendering: the stage
 * samples it every frame, the juice table turns its events into effects and sound, the tests check its promises.
 *
 *   - kittens per basket: every kitten it shows (layout.ts pileEaters; owner, 2026-11-28: no limit per bowl); a bite
 *     goes to the kitten whose own bite uncovers its block, else to the basket's kitten that can be there first;
 *   - bite beat: run (distance at a kitten's pace, at least 0.14 s), a butt-wiggle before a kitten's first bite of an
 *     outing, pounce, nibble; the block pops at the end of the nibble;
 *   - no bite starts before the bite that uncovered its block has popped (also across moves);
 *   - nothing is ever sped up: kittens run and walk at most TUNING.runPace / waddlePace kitten heights per second;
 *     a basket whose cushion is needed again hops away, and its kittens still out finish and trot off after it;
 *   - 2x: `speed` scales the clock and nothing else.
 */
import { LAYOUT, basketFit, cellSize, kittenHeight, pileEaters, pileSeat, pileShown } from '../assets/art/layout.ts';
import type { Move } from './controller.ts';
import { PathGrid, alongPath, cutPath, pathLength, restPath } from './paths.ts';
import { TUNING as T } from './tuning.ts';

/** Kittens leave and enter the tray straight up and down to this line, so they never cross a neighbouring basket. */
export const CORRIDOR_Z = LAYOUT.trayZ - 1.25;
/** A kitten's footprint radius, in kitten heights (the head is the widest part). */
export const KITTEN_RADIUS = 0.34;
/** Two kittens standing still keep their centres this far apart, in kitten heights (a body is longer than its head is wide). */
export const KITTEN_SPACING = 0.88;
/** A kitten walled in where it stands waits for food eaten later at most this long (s); longer, it leaps out over the food. */
const LEAP_RATHER = 1.0;
/** The kittens of a bowl that lands set off this far apart (s), the top of the pile first. */
const LEAVE_GAP = 0.16;
/** A kitten that would wait out on the board longer than this (s) walks home to rest, if the trip fits in the wait. */
const HOME_REST = 3;
/** ... and a rest at home may make its next bite at most this much later (s): more costs pace, and buys no room. */
const REST_LATE = 0.3;
/** A basket's wall: outer radius and rim height (the lathe profile in src/assets/art/props.ts, 0.92 and 0.74, at LAYOUT.basketSize). */
export const BASKET_WALL = (0.92 * LAYOUT.basketSize) / 1.84;
export const BASKET_RIM = (0.74 * LAYOUT.basketSize) / 1.84;

/** Kittens jump into and out of a basket from this far outside its wall, in kitten heights (a body length: a low jump). */
export const WALL_FOOT = 2 * KITTEN_RADIUS;

/**
 * Where a kitten of height kh takes off to jump into a basket (owner, 2026-11-27: kittens "don't jump into the bowl
 * when done, they just clip through it"): straight in front of (tx, tz) toward the basket's centre (bx, bz), so the last
 * step home stays a straight line down from the corridor, WALL_FOOT outside the wall, never past (tx, tz). Writes
 * out[0], out[1]; returns the distance from the centre.
 */
export function wallFoot(bx: number, bz: number, tx: number, tz: number, kh: number, out: number[]): number {
  const rE = BASKET_WALL + WALL_FOOT * kh;
  const dx = Math.max(-0.95 * rE, Math.min(0.95 * rE, tx - bx));
  const dz = Math.sqrt(rE * rE - dx * dx);
  out[0] = bx + dx;
  out[1] = tz < bz ? Math.max(tz, bz - dz) : Math.min(tz, bz + dz);
  return Math.hypot(out[0] - bx, out[1] - bz);
}

/**
 * How far from its basket's centre a kitten setting off from a seat seatX across (from the centre) lands after jumping
 * out: WALL_FOOT outside the wall, but no further than the corridor line straight ahead.
 */
export function wallOut(seatX: number, kh: number): number {
  return Math.min(BASKET_WALL + WALL_FOOT * kh, Math.hypot(seatX, LAYOUT.trayZ - CORRIDOR_Z));
}

/** A kitten is over a basket's wall while its centre is within this of the wall, in kitten heights (half its radius). */
export const WALL_BAND = 0.5 * KITTEN_RADIUS;

/**
 * Where a kitten going straight from (fx, fz) to (hx, hz) is r from the centre (cx, cz) of a basket: the first k in 0..1
 * with |F + (H - F) k - C| = r (0.5 when it never is).
 */
export function wallCross(fx: number, fz: number, hx: number, hz: number, cx: number, cz: number, r: number): number {
  const dx = hx - fx;
  const dz = hz - fz;
  const px = fx - cx;
  const pz = fz - cz;
  const dd = dx * dx + dz * dz;
  const pd = px * dx + pz * dz;
  const disc = pd * pd - dd * (px * px + pz * pz - r * r);
  return dd > 1e-9 && disc >= 0 ? (-pd - Math.sqrt(disc)) / dd : 0.5;
}

/** The jump in moves forward slowly, fast, then slowly (smoothstep of its time k), so it rises before it is over the wall. */
export const hopAhead = (k: number): number => k * k * (3 - 2 * k);
/** The time k at which hopAhead(k) = h. */
export const hopAheadAt = (h: number): number => 0.5 - Math.sin(Math.asin(1 - 2 * Math.min(1, Math.max(0, h))) / 3);

/**
 * Feet height of a kitten of height kh jumping over a basket's wall, at k from 0 (on the table outside) to 1 (on its
 * seat, homeY above the basket's foot): a flat-topped arc, homeY k + J sin(pi k)^0.5, with J the least that keeps the
 * feet above the rim (by 0.05 kh) all the way from ka to kb, the stretch where it is over the wall. `clipArc` is how
 * high the clip itself jumps (an arc clipArc sin(pi k) high).
 */
export function wallJump(k: number, ka: number, kb: number, homeY: number, kh: number, clipArc: number): number {
  // the arc is highest in the middle, so clearing both ends clears the whole stretch
  const j = Math.max(0, lift(ka, homeY, kh, clipArc), lift(kb, homeY, kh, clipArc));
  return homeY * k + j * Math.sqrt(Math.max(0, Math.sin(Math.PI * k)));
}

function lift(e: number, homeY: number, kh: number, clipArc: number): number {
  const w = Math.min(0.95, Math.max(0.05, e));
  return (BASKET_RIM + 0.05 * kh - homeY * w - clipArc * Math.sin(Math.PI * w)) / Math.sqrt(Math.sin(Math.PI * w));
}

/**
 * How long the jump into a basket takes, for a jump `dist` long: the hop_in clip's own length, or longer, so it never
 * moves on faster than a kitten runs (hopAhead peaks at 1.5x its average; the clip lands at 80%).
 */
export function hopTime(dist: number, kh: number): number {
  return Math.max(T.hopIn, (1.5 * dist) / (0.8 * T.runPace * kh));
}

export type SegKind = 'tumble' | 'joy' | 'run' | 'wiggle' | 'pounce' | 'nibble' | 'sit' | 'back' | 'hopin' | 'off';
/** The pieces of a kitten's timeline spent out on the board, on its way to food or eating it. */
const OUT_KINDS = new Set<SegKind>(['run', 'wiggle', 'pounce', 'nibble', 'sit']);

/** One piece of a kitten's timeline. Positions are world x, z. A 'back' segment walks to the basket's live seat. */
export interface Seg {
  k: SegKind;
  t0: number;
  t1: number;
  fx: number;
  fz: number;
  tx: number;
  tz: number;
  /** the cell being eaten (eat segments) */
  cx: number;
  cy: number;
  /**
   * run, back and off: the walked route as x, z pairs (around blocks, never through them). A back route ends at the
   * foot of its basket's wall (wallFoot); the hopin segment jumps from there onto its seat. An off route leaves the table.
   */
  path?: number[];
  /** the leg of `path` (from point leap to leap + 1) that is a leap over food (a hole walled in by blocks) */
  leap?: number;
  /** it starts at the old cushion place: the piece before was under way when the cushions spread out (setSlots) */
  kept?: boolean;
}

export interface VKitten {
  segs: Seg[];
  /** bites eaten so far (popped), and bites it will have eaten when the basket is full: belly = eaten / share */
  eaten: number;
  share: number;
  /** last time it is busy (its last nibble ends) */
  free: number;
  /** away from the basket at `free` */
  out: boolean;
  /** where it stands at `free` when out */
  x: number;
  z: number;
}

export interface VBasket {
  id: number;
  color: number;
  cap: number;
  lane: number;
  /** its place in its lane (-1: not known, a basket rebuilt on its cushion) */
  qi: number;
  slot: number;
  tapAt: number;
  landAt: number;
  kittens: VKitten[];
  /** bites dealt so far (round robin), bites popped so far */
  dealt: number;
  popped: number;
  /** all bites scheduled: the basket will be full */
  full: boolean;
  /** all kittens back in the basket (Infinity while unknown) */
  homeAt: number;
  leaveAt: number;
  goneAt: number;
  exitX: number;
  /** the time a whistle was blown for it (or -1) */
  whistleAt: number;
  /** its basket left early: the last of its kittens has trotted off the table by then (-Infinity: none did) */
  offAt: number;
}

export type DirEvent =
  | { t: number; type: 'tap' | 'land' | 'tumble' | 'spill' | 'home' | 'full' | 'leave' | 'wait' | 'whistle'; basket: VBasket }
  | { t: number; type: 'pounce'; basket: VBasket; kitten: number; x: number; y: number }
  | { t: number; type: 'bite'; basket: VBasket; kitten: number; gid: number; x: number; y: number; color: number }
  | { t: number; type: 'pop'; basket: VBasket; kitten: number; gid: number; x: number; y: number; color: number; streak: number; last: boolean; magic: boolean; kittenDone: boolean }
  | { t: number; type: 'reveal'; x: number; y: number }
  | { t: number; type: 'clear' | 'jam' };

/** A kitten standing somewhere on the board from t0 to t1 (no other kitten stands within reach then). */
export interface Spot {
  x: number;
  z: number;
  t0: number;
  t1: number;
  k: VKitten;
}

/** Test log: when each bite runs and pops. */
export interface BiteLog {
  gid: number;
  gcause: number;
  /** the kitten sets off */
  run: number;
  /** the bite itself starts (pounce) */
  bite: number;
  pop: number;
  settle: number;
}

export class Director {
  /** view time, seconds */
  now = 0;
  /** 1 or 2 (the 2x toggle) */
  speed = 1;
  w: number;
  h: number;
  slots: number;
  lanes: number;
  cell: number;
  kittenH: number;
  fit: number;
  baskets: VBasket[] = [];
  /** future events, sorted by time */
  private events: DirEvent[] = [];
  private popTime = new Map<number, number>();
  /** the picture as it will be after everything scheduled (1 = block) */
  private grid: Uint8Array;
  /** when the block in each cell pops on screen: -Infinity = already empty, Infinity = not scheduled */
  cellPop: Float64Array;
  /** where kittens may walk */
  readonly pg: PathGrid;
  /**
   * Rules slot -> cushion on screen (unset: the same number). The rules always fill their first free slot; the view
   * puts the new basket on a cushion that is free on screen, so a basket whose kittens are still out is not bumped.
   */
  private cushion: number[] = [];
  /** where kittens stand (eating, sitting, waiting) and when; the newest spot of each kitten */
  spots: Spot[] = [];
  private lastSpot = new Map<VKitten, Spot>();
  /** two kittens' centres stay this far apart while they stand */
  readonly spacing: number;
  /** how far a kitten keeps from blocks when its route is straightened */
  readonly clearance: number;
  private nextId = 1;
  private settleId = 0;
  record = false;
  log: BiteLog[] = [];
  /** blocks still to pop in the view */
  viewBlocks = 0;

  constructor(w: number, h: number, cells: ArrayLike<number>, slots: number, lanes: number) {
    this.w = w;
    this.h = h;
    this.slots = slots;
    this.lanes = lanes;
    this.cell = cellSize(w, h);
    this.kittenH = kittenHeight(this.cell);
    this.fit = basketFit(this.kittenH);
    this.grid = new Uint8Array(w * h);
    this.cellPop = new Float64Array(w * h);
    this.clearance = KITTEN_RADIUS * this.kittenH;
    this.spacing = KITTEN_SPACING * this.kittenH;
    // round the picture, a margin of open cells wide enough for a kitten
    this.pg = new PathGrid(w, h, this.cell, Math.ceil(this.clearance / this.cell + 0.5));
    this.reset(cells, []);
  }

  /** Snap to a rules state: no beats, baskets waiting on their cushions. `waitingBaskets[i]` = basket on slot i. */
  reset(cells: ArrayLike<number>, waitingBaskets: ({ color: number; cap: number; left: number } | null)[]): void {
    this.events.length = 0;
    this.popTime.clear();
    this.spots = [];
    this.lastSpot.clear();
    this.baskets = [];
    this.viewBlocks = 0;
    for (let i = 0; i < this.w * this.h; i++) {
      this.grid[i] = cells[i] ? 1 : 0;
      this.cellPop[i] = cells[i] ? Infinity : -Infinity;
      if (cells[i]) this.viewBlocks++;
    }
    this.slots = Math.max(this.slots, waitingBaskets.length);
    // every basket stays on the cushion it sits on (rules slot -> cushion is kept: the undone tap only swapped two empty
    // slots), so none jumps to another cushion on a rewind
    waitingBaskets.forEach((b, slot) => {
      if (!b) return;
      const vb = this.newBasket(b.color, b.cap, -1, this.cushionOf(slot), -Infinity, -Infinity);
      vb.dealt = b.cap - b.left;
      vb.popped = vb.dealt;
      vb.homeAt = -Infinity;
      vb.kittens.forEach((k) => (k.eaten = Math.round((vb.dealt * k.share) / Math.max(1, b.cap))));
    });
  }

  setSlots(n: number): void {
    // The cushions spread out again (the spare cushion): each basket on one moves sideways, and so does every bit of
    // its kittens' plans still to come in the cushion row (seats, the corridor above them, the foot of the wall), so a
    // kitten sets off from, and comes home to, where its basket is now (it used to set off from the old place: a
    // jump of up to a cushion's width). A piece under way is left as it is, and so is the start of the one after it.
    const was = this.baskets.map((b) => this.cushionX(b));
    this.slots = n;
    const row = (z: number) => z >= CORRIDOR_Z - 1e-6;
    this.baskets.forEach((b, bi) => {
      const dx = this.cushionX(b) - was[bi];
      if (Math.abs(dx) < 1e-9) return;
      for (const k of b.kittens) {
        let moved = true;
        let kept = false;
        for (const g of k.segs) {
          if (g.t1 <= this.now) continue;
          if (g.t0 < this.now) {
            // under way: left as it is, and so is the start of the next piece, unless this one ends on its seat (a
            // tumble, a joy hop, the jump in): the seat moves with the basket
            moved = g.k === 'tumble' || g.k === 'joy' || g.k === 'hopin';
            if (!moved) kept = true;
            continue;
          }
          if (kept) {
            // it sets off from where the piece under way leaves it, at the old place (the stage adds no slide to it)
            g.kept = true;
            kept = false;
          }
          const p = g.path;
          if (moved && row(g.fz)) {
            g.fx += dx;
            if (p) p[0] += dx;
          }
          if (p) for (let j = 2; j < p.length; j += 2) if (row(p[j + 1])) p[j] += dx;
          if (row(g.tz)) g.tx += dx;
          // (a tumble or joy hop is on its seat wherever the basket is: its own x, z are not used)
          moved = g.k === 'tumble' || g.k === 'joy' || (p ? row(p[p.length - 1]) : row(g.tz));
        }
      }
    });
  }

  /** Is anything still to play? */
  get busy(): boolean {
    return this.events.length > 0;
  }

  /** The last time anything scheduled happens. */
  get endTime(): number {
    return this.events.length ? this.events[this.events.length - 1].t : this.now;
  }

  /** Advance the clock by real seconds; returns the events that happened, in order. */
  update(dt: number, out: DirEvent[] = []): DirEvent[] {
    this.now += Math.min(dt, 0.1) * this.speed;
    let n = 0;
    while (n < this.events.length && this.events[n].t <= this.now) n++;
    for (let i = 0; i < n; i++) {
      const e = this.events[i];
      if (e.type === 'pop') {
        e.basket.popped++;
        e.basket.kittens[e.kitten].eaten++;
        this.viewBlocks--;
      }
      out.push(e);
    }
    if (n) this.events.splice(0, n);
    return out;
  }

  /** Play everything that is scheduled at once (tests, "skip"). */
  drain(out: DirEvent[] = []): DirEvent[] {
    const s = this.speed;
    this.speed = 1;
    while (this.events.length) {
      const dt = Math.max(0.0001, this.events[0].t - this.now);
      this.now += dt;
      this.update(0, out);
    }
    this.speed = s;
    return out;
  }

  /** The cushion on screen of a rules slot. */
  cushionOf(slot: number): number {
    return this.cushion[slot] ?? slot;
  }

  /** The rules slot shown on a cushion. */
  rulesSlot(cushion: number): number {
    for (let s = 0; s < this.slots; s++) if (this.cushionOf(s) === cushion) return s;
    return cushion;
  }

  /** The basket on a cushion now (the newest one that is not gone). */
  basketOn(slot: number): VBasket | undefined {
    for (let i = this.baskets.length - 1; i >= 0; i--) {
      const b = this.baskets[i];
      if (b.slot === slot && b.goneAt > this.now) return b;
    }
    return undefined;
  }

  /**
   * Cushions that are empty on screen (a basket that has started to leave no longer counts). The rules free a cushion
   * the moment a basket will finish, long before its kittens have eaten: a tap is only accepted when one of these is
   * free, so the player can never send out more baskets than there are cushions to see them on.
   */
  freeCushions(): number {
    let n = 0;
    for (let c = 0; c < this.slots; c++) {
      const b = this.basketOn(c);
      if (!b || b.leaveAt <= this.now) n++;
    }
    return n;
  }

  /** Drop baskets that left long ago. */
  prune(): void {
    if (this.baskets.length > 24) this.baskets = this.baskets.filter((b) => b.goneAt > this.now - 1 || b.offAt > this.now - 1);
  }

  // ---- scheduling ---------------------------------------------------------------------------------

  /** A move was applied to the rules: schedule its playback. */
  play(move: Move): void {
    const now = this.now;
    this.settleId++;

    let tapped: VBasket | null = null;
    if (move.kind === 'tap') {
      // the rules already freed this cushion: whatever still sits there hops away now, and its kittens still out
      // finish their bites and trot off the table after it (at their own pace: nothing waits for them)
      const c = this.pickCushion(move.slot, move.lane);
      for (const b of this.baskets) if (b.slot === c && b.goneAt > now) this.forceLeave(b, now);
      const land = now + T.hop;
      tapped = this.newBasket(move.color, move.cap, move.lane, c, now, land, move.index ?? -1);
      // every kitten of the bowl goes out now (no limit per bowl): one after another, a beat apart, not in a clump that
      // runs over itself on the way to the food
      tapped.kittens.forEach((k, i) => {
        k.free = land + T.tumble + i * LEAVE_GAP;
        k.segs.push(this.seg('tumble', land, land + T.tumble, 0, 0, 0, 0));
      });
      this.push({ t: now, type: 'tap', basket: tapped });
      this.push({ t: land, type: 'land', basket: tapped });
      this.push({ t: land, type: 'tumble', basket: tapped });
    } else {
      const b = this.basketOn(this.cushionOf(move.slot));
      if (b) {
        b.whistleAt = now;
        this.push({ t: now, type: 'whistle', basket: b });
      }
    }

    // nothing is ever sped up (owner, 2026-11-27: kittens never move too fast for a kitten; queuing up is fine)
    this.plan(move, tapped);

    // the outcome
    if (move.status === 'won') {
      let last = now;
      for (const e of this.events) if (e.type === 'pop' && e.t > last) last = e.t;
      this.push({ t: last + T.clearPause, type: 'clear' });
    } else if (move.status === 'jammed') {
      let last = now;
      for (const b of this.baskets) if (b.goneAt > now && b.homeAt > last && b.homeAt < Infinity) last = b.homeAt;
      this.push({ t: last + T.jamPause, type: 'jam' });
    }
    this.events.sort((a, b) => a.t - b.t);
  }

  /** Lays out the bites of a move: writes segments, events and pop times. */
  private plan(move: Move, tapped: VBasket | null): void {
    const now = this.now;
    type K = { k: VKitten; free: number; out: boolean; x: number; z: number; touched: boolean };
    const ks = new Map<VKitten, K>();
    const kOf = (k: VKitten): K => {
      let v = ks.get(k);
      if (!v) {
        v = { k, free: k.free, out: k.out, x: k.x, z: k.z, touched: false };
        ks.set(k, v);
      }
      return v;
    };
    const pops = this.popTime;
    const grid = this.grid;
    const cp = this.cellPop;
    const W = this.w;
    if (this.spots.length > 64) this.spots = this.spots.filter((p) => p.t1 > now - 1 || this.lastSpot.get(p.k) === p);
    const touched = new Set<VBasket>();
    if (tapped) touched.add(tapped);
    let streak = 0;
    const seat = { x: 0, z: 0 };
    const foot = [0, 0];
    const revealOf = new Map<number, number[]>();
    for (const b of move.bites) if (b.gcause >= 0) revealOf.set(b.gcause, [...(revealOf.get(b.gcause) ?? []), b.x, b.y]);

    const dealt = new Map<VBasket, number>();
    /** which kitten took each bite of this move: a block one of its basket's bites uncovers goes to that kitten */
    const tookBy = new Map<number, { basket: VBasket; ki: number }>();
    // slots whose basket fills in this move: its kittens sit back after their last bite, so they hold the spot longer
    const filling = new Set<number>();
    for (const b of move.bites) if (b.last) filling.add(b.slot);
    for (const b of move.bites) {
      const basket = (tapped && b.slot === move.slot && move.kind === 'tap') ? tapped : this.basketOn(this.cushionOf(b.slot));
      if (!basket) continue; // cannot happen with a consistent view
      if (!touched.has(basket)) {
        touched.add(basket);
        if (basket !== tapped) {
          this.events = this.events.filter((e) => !('basket' in e && e.basket === basket && (e.type === 'wait' || e.type === 'home')));
          this.push({ t: now, type: 'spill', basket });
          basket.homeAt = Infinity;
        }
      }
      const d = dealt.get(basket) ?? basket.dealt;
      dealt.set(basket, d + 1);
      // who eats it (owner, 2026-11-28: "If an available snack of a color is eatable then there shouldn't be a limit per
      // bowl"): a block uncovered by one of this basket's own bites goes to the kitten that ate the cover (it stands
      // there already); any other to the kitten of the basket that can be there first (free soonest, then its run), so
      // every open block has a kitten going
      let ki = 0;
      const by = b.gcause >= 0 ? tookBy.get(b.gcause) : undefined;
      if (by && by.basket === basket) ki = by.ki;
      else {
        const [bx, bz] = this.pg.centre(...this.pg.pad(b.x, b.y));
        const pace = T.runPace * this.kittenH;
        let soonest = Infinity;
        for (let i = 0; i < basket.kittens.length; i++) {
          const kk = kOf(basket.kittens[i]);
          const at = Math.max(now, kk.free) + Math.hypot(bx - (kk.out ? kk.x : this.cushionX(basket)), bz - (kk.out ? kk.z : LAYOUT.trayZ)) / pace;
          if (at < soonest - 1e-6) {
            soonest = at;
            ki = i;
          }
        }
      }
      tookBy.set(b.gid, { basket, ki });
      basket.dealt = d + 1;
      const kitten = kOf(basket.kittens[ki]);
      // a kitten at home (or walking home) sets off from where it is; one that is out finishes its bite first
      let start0 = kitten.out ? Math.max(now, kitten.free) : basket === tapped ? Math.max(now, kitten.free) : now + T.react;
      // still busy: finishing earlier bites out on the board (its walk home was to come after them), tumbling out, or
      // jumping into its basket. It finishes, then sets off from where it is, never from its seat (it used to jump
      // home in a blink)
      const idle = kitten.out || this.busyUntil(kitten.k, now) <= now;
      if (!kitten.out) start0 = Math.max(start0, this.busyUntil(kitten.k, start0));
      let start = start0;
      // the run may set off early, but the pounce waits until the block that hid this one has popped
      const cause = (b.gcause >= 0 ? pops.get(b.gcause) : undefined) ?? -Infinity;
      let fx = kitten.x;
      let fz = kitten.z;
      const pre: number[] = [];
      if (!kitten.out) {
        this.seatOf(basket, ki, seat);
        const p = this.cutHome(kitten.k, start, seat);
        fx = p[0];
        fz = p[1];
        // a waiting basket gets food: its kittens hop for joy before they spill out (juice 25). Only those already in
        // it: one still walking home (or jumping in) has no seat to hop on yet, and was drawn there in a blink
        const inBasket = !kitten.k.segs.some((s) => s.t1 > now);
        if (basket !== tapped && idle && inBasket && p[0] === seat.x && p[1] === seat.z && start > now) kitten.k.segs.push(this.seg('joy', now, Math.min(start, now + T.react), seat.x, seat.z, seat.x, seat.z));
        // out of the tray straight up first, between the baskets
        if (fz > CORRIDOR_Z) {
          pre.push(fx, fz);
          fz = CORRIDOR_Z;
        }
      }
      grid[b.y * this.w + b.x] = 0;
      let first = !kitten.out;
      // where it stands: the first open side no other kitten holds then; all held, it queues (waits where it is)
      // until the spot clears. Kittens never stand in one another.
      let side = 0;
      let notBefore = -Infinity;
      /** sides it cannot walk to (a hole the food still closes in), as bits */
      let shut = 0;
      let leap = -1;
      let hold = 0;
      let st = this.standPoint(grid, b.x, b.y, 0)!;
      // a Treat Whistle bite: its kitten leaps over the food in the way, never waits for it (owner, 2026-11-28)
      const magic = !!b.magic;
      const sp = (n: number) => this.standPoint(grid, b.x, b.y, n, magic ? start0 : undefined);
      let pts: number[] = [];
      let run = 0;
      let arrive = 0;
      let pounce = 0;
      let pop = 0;
      const place = (): void => {
      side = 0;
      notBefore = -Infinity;
      shut = 0;
      for (let tries = 0; ; tries++) {
        st = sp(side) ?? sp(0)!;
        start = Math.max(start0, notBefore);
        // the way to the block: around food, never through it; the stand cell itself may still be the block that
        // hides this one (the pounce waits for it)
        const way = this.routeAt(fx, fz, st.cell, st.x, st.z, start, st.inner >= 0 ? st.inner : -1, magic);
        if ((!way.ok || (way.leap >= 0 && !magic)) && tries < 6) {
          shut |= 1 << side;
          let n = 0;
          while (n < 4 && ((shut & (1 << n)) || !sp(n))) n++;
          if (n < 4) {
            side = n;
            continue;
          }
        }
        leap = way.leap >= 0 ? way.leap + pre.length / 2 : -1;
        if (way.t > start) start = way.t;
        pts = pre.length ? [...pre, ...way.pts] : way.pts;
        const dist = pathLength(pts);
        // never faster than a kitten runs: far blocks take longer, they are not rushed
        run = Math.max(T.runMin, dist / (T.runPace * this.kittenH));
        if (cause - run > start) start = cause - run;
        if (notBefore - run > start) start = notBefore - run;
        // it stands in the cell of a block still being eaten: it steps over that cell's edge only once the block is gone
        const standPop = st.inner >= 0 ? cp[st.inner] : -Infinity;
        if (standPop > -Infinity && standPop < Infinity) {
          const edge = run * (1 - Math.min(1, (0.75 * this.cell) / Math.max(1e-6, dist))); // a diagonal entry is up to 0.71 cell from the centre
          if (standPop - edge > start) start = standPop - edge;
        }
        arrive = start + run;
        // a leap onto the snack is the pounce itself (no wiggle first)
        pounce = Math.max(arrive + (first && !st.dive ? T.wiggle : 0), cause);
        pop = pounce + T.pounce + T.nibble;
        if (tries >= 6) break;
        // a kitten's last bite of a basket that fills: it sits back on its spot afterwards, so it keeps the spot that long
        hold = filling.has(b.slot) && d >= basket.cap - basket.kittens.length ? pop + T.fullSit : pop;
        const clash = this.clash(st.x, st.z, arrive, hold, kitten.k);
        if (clash === -Infinity) break;
        let alt = -1;
        for (let n = side + 1; n < 4; n++) {
          if (shut & (1 << n)) continue;
          const o = sp(n);
          if (!o) break;
          if (this.clash(o.x, o.z, arrive, hold, kitten.k) === -Infinity) {
            alt = n;
            break;
          }
        }
        if (alt >= 0) side = alt;
        else notBefore = clash;
      }
      };
      place();
      // A long wait out on the board (its next block still hidden, or its turn for a spot far off): rather than loiter
      // at the food (owner, 2026-11-27: kittens standing on top of each other), it walks home, rests in its basket and
      // comes out again in time for the same bite. Planned as a trial first: kept only when that bite is at most
      // REST_LATE later.
      if (kitten.out && start - start0 > HOME_REST) {
        this.seatOf(basket, ki, seat);
        const trip = this.tripHome(basket, fx, fz, start0, seat, foot);
        if (trip && trip.home + T.react < start) {
          const keep = { start, st, pts, run, arrive, pounce, pop, hold, leap, fx, fz, start0, first };
          fx = seat.x;
          fz = CORRIDOR_Z;
          pre.push(seat.x, seat.z);
          start0 = trip.home + T.react;
          first = true;
          place();
          if (pop <= keep.pop + REST_LATE + 1e-6) {
            this.leaveSpot(kitten.k, keep.start0);
            this.lastSpot.delete(kitten.k);
            kitten.k.segs.push(...trip.segs);
            kitten.out = false;
            kitten.free = trip.home;
            kitten.x = seat.x;
            kitten.z = seat.z;
          } else {
            ({ start, st, pts, run, arrive, pounce, pop, hold, leap, fx, fz, start0, first } = keep);
            pre.length = 0;
          }
        }
      }
      // Out on the board, it waits where it stands until it sets off (owner, 2026-11-27: kittens on top of each other).
      // Another kitten may have been sent within reach of that place for the same time, planned before this wait was
      // known: then it first steps aside to a free place nearby and waits there. Either way the wait is reserved.
      const onBoard = pre.length === 0 && !(!kitten.out && fx === seat.x && fz === seat.z);
      if (onBoard && start > start0 + 0.05) {
        const q = this.stepAside(kitten.k, fx, fz, start0, start);
        if (q) {
          fx = q[0];
          fz = q[1];
          start0 = q[2];
          place();
        }
      }
      if (onBoard) this.waitAt(kitten.k, fx, fz, start0);
      const tx = st.x;
      const tz = st.z;
      const bite = pounce + T.pounce;
      // leapt onto (Treat Whistle): the snack bursts as the kitten lands, then it nibbles the crumbs
      const gone = st.dive ? pounce : pop;
      this.standAt(kitten.k, tx, tz, start, arrive, hold);
      pops.set(b.gid, gone);
      cp[b.y * W + b.x] = gone;
      kitten.free = pop;
      kitten.out = true;
      kitten.x = tx;
      kitten.z = tz;
      kitten.touched = true;
      {
        const k = kitten.k;
        const runSeg = this.seg('run', start, arrive, pts[0], pts[1], tx, tz, b.x, b.y);
        runSeg.path = pts;
        if (leap >= 0) runSeg.leap = leap;
        k.segs.push(runSeg);
        if (pounce > arrive) k.segs.push(this.seg('wiggle', arrive, pounce, tx, tz, tx, tz, b.x, b.y));
        k.segs.push(this.seg('pounce', pounce, bite, tx, tz, tx, tz, b.x, b.y));
        k.segs.push(this.seg('nibble', bite, pop, tx, tz, tx, tz, b.x, b.y));
        if (first) this.push({ t: pounce, type: 'pounce', basket, kitten: ki, x: b.x, y: b.y });
        this.push({ t: st.dive ? gone : bite, type: 'bite', basket, kitten: ki, gid: b.gid, x: b.x, y: b.y, color: b.color });
        this.push({ t: gone, type: 'pop', basket, kitten: ki, gid: b.gid, x: b.x, y: b.y, color: b.color, streak: streak++, last: b.last, magic: !!b.magic, kittenDone: false });
        for (let i = 0, r = revealOf.get(b.gid) ?? []; i < r.length; i += 2) this.push({ t: gone, type: 'reveal', x: r[i], y: r[i + 1] });
        if (this.record) this.log.push({ gid: b.gid, gcause: b.gcause, run: start, bite: pounce, pop: gone, settle: this.settleId });
        if (b.last) basket.full = true;
      }
    }

    // everyone who went out comes home; full baskets hop and leave, the others wait
    for (const basket of touched) {
      let home = basket === tapped ? basket.landAt + T.tumble : now;
      basket.kittens.forEach((k, i) => {
        const v = ks.get(k);
        if (v) {
          k.free = v.free;
          k.out = v.out;
          k.x = v.x;
          k.z = v.z;
        }
        if (k.out) {
          this.seatOf(basket, i, seat);
          // a full kitten sits back for a moment before it waddles home (juice 20)
          if (basket.full) {
            k.segs.push(this.seg('sit', k.free, k.free + T.fullSit, k.x, k.z, k.x, k.z));
            k.free += T.fullSit;
          }
          // home round the food: to the corridor above its seat, down to the foot of the basket's wall, then a jump in
          const goal = this.pg.nearest(seat.x, CORRIDOR_Z);
          const [gx, gz] = this.pg.centre(goal[0], goal[1]);
          let way = this.routeAt(k.x, k.z, goal, gx, gz, k.free, -1, basket.whistleAt >= 0);
          if (way.t > k.free + 0.05) {
            // it waits until the way is clear: off to one side if another kitten was sent to this place meanwhile
            const q = this.stepAside(k, k.x, k.z, k.free, way.t);
            if (q) {
              k.x = q[0];
              k.z = q[1];
              k.free = q[2];
              way = this.routeAt(k.x, k.z, goal, gx, gz, k.free, -1, basket.whistleAt >= 0);
            }
          }
          if (way.t > k.free) k.free = way.t; // waits where it is until the way is clear
          this.leaveSpot(k, k.free);
          this.lastSpot.delete(k); // home: its spot on the board is free once it has gone
          const pts = [...way.pts, seat.x, CORRIDOR_Z];
          wallFoot(this.cushionX(basket), LAYOUT.trayZ, seat.x, CORRIDOR_Z, this.kittenH, foot);
          pts.push(foot[0], foot[1]);
          const walk = Math.max(T.waddleMin, pathLength(pts) / (T.waddlePace * this.kittenH));
          const backSeg = this.seg('back', k.free, k.free + walk, k.x, k.z, 0, 0);
          backSeg.path = pts;
          if (way.leap >= 0) backSeg.leap = way.leap;
          k.segs.push(backSeg);
          const hop = hopTime(Math.hypot(seat.x - foot[0], seat.z - foot[1]), this.kittenH);
          k.segs.push(this.seg('hopin', k.free + walk, k.free + walk + hop, foot[0], foot[1], seat.x, seat.z));
          k.free += walk + hop;
          k.out = false;
        }
        home = Math.max(home, k.free);
      });
      // which pop was each kitten's last of the basket (for the "kitten is full" moment)
      if (basket.full) {
        for (let i = this.events.length - 1, seen = new Set<number>(); i >= 0; i--) {
          const e = this.events[i];
          if (e.type === 'pop' && e.basket === basket && !seen.has(e.kitten)) {
            seen.add(e.kitten);
            e.kittenDone = true;
          }
        }
      }
      basket.homeAt = home;
      this.push({ t: home, type: 'home', basket });
      if (basket.full) {
        basket.leaveAt = Math.min(basket.leaveAt, home + T.happyHop);
        basket.goneAt = Math.min(basket.goneAt, basket.leaveAt + T.leave);
        this.push({ t: home, type: 'full', basket });
        this.push({ t: basket.leaveAt, type: 'leave', basket });
      } else {
        this.push({ t: home, type: 'wait', basket });
      }
    }
  }

  /** The latest end of another kitten's stay within reach of (x, z) during t0..t1, or -Infinity: free. */
  private clash(x: number, z: number, t0: number, t1: number, k: VKitten): number {
    const d2 = this.spacing * this.spacing;
    let end = -Infinity;
    for (const p of this.spots) {
      if (p.k === k || p.t1 <= t0 || p.t0 >= t1) continue;
      const dx = p.x - x;
      const dz = p.z - z;
      if (dx * dx + dz * dz < d2 && p.t1 > end) end = p.t1;
    }
    return end;
  }

  /** A kitten leaves its last spot at `at` and stands at (x, z) from `arrive` until at least `until`. */
  private standAt(k: VKitten, x: number, z: number, at: number, arrive: number, until: number): void {
    this.leaveSpot(k, at);
    const p: Spot = { x, z, t0: arrive, t1: until, k };
    this.spots.push(p);
    this.lastSpot.set(k, p);
  }

  /** The kitten stays on its last spot until `at` (it waited there, or sat), then walks away. */
  private leaveSpot(k: VKitten, at: number): void {
    const p = this.lastSpot.get(k);
    if (p && at > p.t1) p.t1 = at;
  }

  /**
   * Kitten k stands at (x, z) from `from` until it sets off at `until` (owner, 2026-11-27: kittens on top of each
   * other). If another kitten holds a place within reach for some of that time (planned before this wait was known),
   * k first steps aside to a free place nearby, a short straight walk at a kitten's walking pace, and waits there.
   * Returns where it then waits and when it gets there, or null when it stays (nothing in the way, or nowhere free).
   */
  private stepAside(k: VKitten, x: number, z: number, from: number, until: number): [number, number, number] | null {
    if (this.clash(x, z, from, until, k) === -Infinity) return null;
    const q = this.waitPoint(x, z, from, until + 1, k);
    // nowhere free a step away (food all round): it backs off the way it came, which no food can block, or walks round
    // the food to the nearest free floor
    const path = q ? [x, z, q[0], q[1]] : this.backOff(k, x, z, from, until + 1) ?? this.waitRoute(k, x, z, from, until + 1);
    if (!path) return null;
    const n = path.length;
    const step = Math.max(T.waddleMin, pathLength(path) / (T.waddlePace * this.kittenH));
    this.waitAt(k, x, z, from);
    const g = this.seg('run', from, from + step, x, z, path[n - 2], path[n - 1]);
    g.path = path;
    k.segs.push(g);
    this.standAt(k, path[n - 2], path[n - 1], from, from + step, from + step);
    return [path[n - 2], path[n - 1], from + step];
  }

  /**
   * Back along the runs that brought kitten k to (x, z), to the first place 1 to 8 spacings back that no other kitten
   * holds from t0 to t1 (never back over a leap: that way crosses food; food never comes back, so the rest of its trail
   * is clear). Returns that stretch of the way as points from (x, z), or null.
   */
  private backOff(k: VKitten, x: number, z: number, t0: number, t1: number): number[] | null {
    // its trail back, run by run, from (x, z), as far as a leap or the tray
    const back: number[] = [x, z];
    let ex = x;
    let ez = z;
    for (let i = k.segs.length - 1; i >= 0 && pathLength(back) < this.spacing * 8; i--) {
      const g = k.segs[i];
      if (g.t1 > t0 + 1e-6 || g.k === 'tumble' || g.k === 'joy' || g.k === 'hopin' || g.k === 'back' || g.k === 'off') {
        if (g.t1 > t0 + 1e-6) continue;
        break;
      }
      if (g.k !== 'run') continue;
      const pts = g.path ?? [g.fx, g.fz, g.tx, g.tz];
      if (pts.length < 4 || Math.hypot(pts[pts.length - 2] - ex, pts[pts.length - 1] - ez) > 1e-3) break;
      const stop = g.leap !== undefined ? (g.leap + 1) * 2 : 0;
      for (let j = pts.length - 4; j >= stop; j -= 2) back.push(pts[j], pts[j + 1]);
      if (g.leap !== undefined) break;
      ex = pts[0];
      ez = pts[1];
    }
    if (back.length < 4) return null;
    const len = pathLength(back);
    const pt = [0, 0, 0, 0];
    for (const m of [1.05, 1.6, 2.2, 3, 4, 5, 6, 8]) {
      const d = this.spacing * m;
      if (d > len) break;
      alongPath(back, d / len, pt);
      if (pt[1] > CORRIDOR_Z - 0.3 || this.clash(pt[0], pt[1], t0, t1, k) > -Infinity) continue;
      return cutPath(back, d / len);
    }
    return null;
  }

  /**
   * A way round the food from (x, z) to the nearest free floor cell 2 to 7 cells off that no other kitten holds from t0
   * to t1 (the way clear at t0). Returns the way as points, or null.
   */
  private waitRoute(k: VKitten, x: number, z: number, t0: number, t1: number): number[] | null {
    const [sx, sy] = this.pg.cellAt(x, z);
    const r0 = KITTEN_RADIUS * this.kittenH;
    let tries = 0;
    for (let r = 2; r <= 7; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !this.pg.inside(sx + dx, sy + dy)) continue;
          const [cx, cz] = this.pg.centre(sx + dx, sy + dy);
          if (cz > CORRIDOR_Z - 0.3 || this.foodNear(cx, cz, t0, r0) || this.clash(cx, cz, t0, t1, k) > -Infinity) continue;
          if (++tries > 16) return null;
          const way = this.pg.route(x, z, [sx + dx, sy + dy], cx, cz, this.cellPop, t0, this.clearance);
          if (way && way.pts.length >= 4) return way.pts;
        }
      }
    }
    return null;
  }

  /** The kitten stands at (x, z) from `from` on, waiting: its last spot when it is there, otherwise a new one. */
  private waitAt(k: VKitten, x: number, z: number, from: number): void {
    const p = this.lastSpot.get(k);
    if (p && Math.abs(p.x - x) < 1e-6 && Math.abs(p.z - z) < 1e-6) return;
    const s: Spot = { x, z, t0: from, t1: from, k };
    this.spots.push(s);
    this.lastSpot.set(k, s);
  }

  /**
   * A free place for kitten k to wait near (x, z) from t0 to t1: 1, 1.6 or 2.2 spacings away, on open floor (no food
   * within a kitten's radius), a straight step that touches no food, on the board's side of the corridor, and no other
   * kitten holds it then; of those, the one furthest from the other kittens standing about. Null: none.
   */
  private waitPoint(x: number, z: number, t0: number, t1: number, k: VKitten): [number, number] | null {
    const r = KITTEN_RADIUS * this.kittenH;
    let best: [number, number] | null = null;
    let bestRoom = -Infinity;
    for (const m of [1.05, 1.6, 2.2]) {
      for (let a = 0; a < 12; a++) {
        const qx = x + Math.cos((a * Math.PI) / 6) * this.spacing * m;
        const qz = z + Math.sin((a * Math.PI) / 6) * this.spacing * m;
        if (qz > CORRIDOR_Z - 0.3 || Math.abs(qx) > LAYOUT.boardW / 2 + 1) continue;
        if (this.foodNear(qx, qz, t0, r)) continue;
        let clear = true;
        for (let s = 1; s < 6 && clear; s++) if (this.foodNear(x + ((qx - x) * s) / 6, z + ((qz - z) * s) / 6, t0, r * 0.5)) clear = false;
        if (!clear || this.clash(qx, qz, t0, t1, k) > -Infinity) continue;
        let room = Infinity;
        for (const p of this.spots) if (p.k !== k && p.t1 > t0 && p.t0 < t1) room = Math.min(room, Math.hypot(p.x - qx, p.z - qz));
        if (room > bestRoom) {
          bestRoom = room;
          best = [qx, qz];
        }
      }
      if (best) return best;
    }
    return null;
  }

  /** Is there food within r of (x, z) at time t (a block not yet popped by then)? */
  private foodNear(x: number, z: number, t: number, r: number): boolean {
    const c = this.cell;
    const gx = x / c + (this.w - 1) / 2;
    const gy = (z - LAYOUT.pictureZ) / c + (this.h - 1) / 2;
    const n = Math.ceil(r / c) + 1;
    const cx = Math.round(gx);
    const cy = Math.round(gy);
    for (let dy = -n; dy <= n; dy++) {
      for (let dx = -n; dx <= n; dx++) {
        const X = cx + dx;
        const Y = cy + dy;
        if (X < 0 || Y < 0 || X >= this.w || Y >= this.h || !(this.cellPop[Y * this.w + X] > t)) continue;
        const ex = Math.max(0, Math.abs(gx - X) - 0.5) * c;
        const ez = Math.max(0, Math.abs(gy - Y) - 0.5) * c;
        if (Math.hypot(ex, ez) < r) return true;
      }
    }
    return false;
  }

  /**
   * The cushion for a basket the rules put in `slot`: of the rules' free slots, the one whose cushion is empty on
   * screen and nearest the basket's lane (the two rules slots swap cushions). None empty: the rules' own cushion, and
   * the basket there leaves early.
   */
  private pickCushion(slot: number, lane: number): number {
    const pitch = this.slots <= 5 ? LAYOUT.cushionPitch5 : LAYOUT.cushionPitch6;
    const lx = (lane - (this.lanes - 1) / 2) * LAYOUT.lanePitch;
    let best = -1;
    let bestD = Infinity;
    for (let s = 0; s < this.slots; s++) {
      const c = this.cushionOf(s);
      // any basket there (a waiting one holds its rules slot; a full one, kittens still out, holds the cushion), unless
      // it has started to slide off: the same test as freeCushions, so a tap it allowed never hurries a basket away
      const on = this.basketOn(c);
      if (on && on.leaveAt > this.now) continue;
      const d = Math.abs((c - (this.slots - 1) / 2) * pitch - lx);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best < 0 || best === slot) return this.cushionOf(slot);
    const c = this.cushionOf(best);
    this.cushion[best] = this.cushionOf(slot);
    this.cushion[slot] = c;
    return c;
  }

  /**
   * A route through cells already empty at time t; failing that, through cells that will be empty, and then the
   * kitten waits until the last of them has popped. Returns the route and the time it may set off. `magic` (Treat
   * Whistle): it never waits, it leaps (leapRoute).
   */
  private routeAt(fx: number, fz: number, goal: [number, number], ex: number, ez: number, t: number, skip: number, magic = false): { pts: number[]; t: number; ok: boolean; leap: number } {
    if (magic) return this.leapRoute(fx, fz, goal, ex, ez, t);
    const cp = this.cellPop;
    const now1 = this.pg.route(fx, fz, goal, ex, ez, cp, t, this.clearance);
    if (now1) return { pts: now1.pts, t, ok: true, leap: -1 };
    const M = Number.MAX_VALUE;
    const later = this.pg.route(fx, fz, goal, ex, ez, cp, M, this.clearance);
    const wait = later ? this.waitFor(later.cells, t, skip) : Infinity;
    if (later && wait <= t + LEAP_RATHER) return { pts: later.pts, t: wait, ok: true, leap: -1 };
    const [gx, gy] = goal;
    const [sx, sy] = this.pg.cellAt(fx, fz);
    // walled in where it stands by food nobody eats soon (a hole in the picture): rather than wait there (owner,
    // 2026-11-27: kittens waiting on top of each other) it leaps out over the food now, onto a way that is clear
    if (later) {
      for (let r = 1; r <= 4; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !this.pg.inside(sx + dx, sy + dy)) continue;
            const [cx, cz] = this.pg.centre(sx + dx, sy + dy);
            const out = this.pg.route(cx, cz, goal, ex, ez, cp, t, this.clearance);
            if (out) return { pts: [fx, fz, ...out.pts], t, ok: true, leap: 0 };
          }
        }
      }
      return { pts: later.pts, t: wait, ok: true, leap: -1 };
    }
    // walled in by food nobody eats at all yet: it walks as near as it can and leaps over the food into the hole;
    // starting in such a hole, it leaps out first
    for (let r = 1; r <= 4; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (this.pg.inside(gx + dx, gy + dy)) {
            const [cx, cz] = this.pg.centre(gx + dx, gy + dy);
            const near = this.pg.route(fx, fz, [gx + dx, gy + dy], cx, cz, cp, M, this.clearance);
            if (near) return { pts: [...near.pts, ex, ez], t: this.waitFor(near.cells, t, skip), ok: true, leap: near.pts.length / 2 - 1 };
          }
          if (this.pg.inside(sx + dx, sy + dy)) {
            const [cx, cz] = this.pg.centre(sx + dx, sy + dy);
            const out = this.pg.route(cx, cz, goal, ex, ez, cp, M, this.clearance);
            if (out) return { pts: [fx, fz, ...out.pts], t: this.waitFor(out.cells, t, skip), ok: true, leap: 0 };
          }
        }
      }
    }
    return { pts: [fx, fz, ex, ez], t, ok: false, leap: -1 };
  }

  /**
   * The Treat Whistle's way (owner, 2026-11-28: kittens "jump over wrong color snacks to get the ones they want"): to
   * (ex, ez) in padded cell `goal` through cells empty at t; with food in the way, a walk to the place nearest the goal
   * it can reach, one leap over the food to the nearest place on the goal's side (the goal itself when it is the snack),
   * and on from there. It never waits for food to be eaten.
   */
  private leapRoute(fx: number, fz: number, goal: [number, number], ex: number, ez: number, t: number): { pts: number[]; t: number; ok: boolean; leap: number } {
    const cp = this.cellPop;
    const pg = this.pg;
    const direct = pg.route(fx, fz, goal, ex, ez, cp, t, this.clearance);
    if (direct) return { pts: direct.pts, t, ok: true, leap: -1 };
    const nearest = (cells: number[], x: number, z: number): [number, number] => {
      let best = cells[0];
      let bestD = Infinity;
      for (const i of cells) {
        const [px, py] = pg.cellOf(i);
        const [cx, cz] = pg.centre(px, py);
        const d = (cx - x) * (cx - x) + (cz - z) * (cz - z);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return pg.cellOf(best);
    };
    const k = nearest(pg.region(fx, fz, cp, t, true), ex, ez);
    const [kx, kz] = pg.centre(k[0], k[1]);
    const g = nearest(pg.region(ex, ez, cp, t, false), kx, kz);
    const onGoal = g[0] === goal[0] && g[1] === goal[1];
    const [gx, gz] = onGoal ? [ex, ez] : pg.centre(g[0], g[1]);
    const walk = pg.route(fx, fz, k, kx, kz, cp, t, this.clearance);
    const pts = walk ? walk.pts.slice() : [fx, fz, kx, kz];
    const leap = pts.length / 2 - 1;
    pts.push(gx, gz);
    if (!onGoal) {
      const on = pg.route(gx, gz, goal, ex, ez, cp, t, this.clearance);
      if (on) for (let j = 2; j < on.pts.length; j++) pts.push(on.pts[j]);
      else pts.push(ex, ez);
    }
    return { pts, t, ok: true, leap };
  }

  /** When a route through cells that are still food may set off: once the last of them has popped. */
  private waitFor(cells: number[], t: number, skip: number): number {
    const cp = this.cellPop;
    let wait = t;
    // blocks that stay (a 1-cell gap) are squeezed past, not waited for
    for (const c of cells) if (c !== skip && cp[c] > wait && cp[c] < Infinity) wait = cp[c];
    return wait;
  }

  /**
   * A full basket whose cushion is needed: it hops away now. Kittens in it ride along; kittens still out finish their
   * bites and then trot off the table after it, round the food and along the corridor line (nothing waits for them).
   */
  private forceLeave(b: VBasket, now: number): void {
    if (b.leaveAt <= now) return;
    b.leaveAt = now;
    b.goneAt = now + T.forcedLeave;
    // it never sits full on its cushion now: no "home" moment; "full" plays when it leaves (its last bite is dealt)
    this.events = this.events.filter((e) => !('basket' in e && e.basket === b && (e.type === 'leave' || e.type === 'home' || e.type === 'full' || e.type === 'wait')));
    this.push({ t: now, type: 'leave', basket: b });
    b.homeAt = Math.min(b.homeAt, now);
    const seat = { x: 0, z: 0 };
    const side = Math.sign(b.exitX) || 1;
    const goal = this.pg.nearest(side * LAYOUT.boardW, CORRIDOR_Z);
    const [gx] = this.pg.centre(goal[0], goal[1]);
    b.kittens.forEach((k, i) => {
      this.seatOf(b, i, seat);
      // what was planned after its last bite goes: the walk home and the hop in
      while (k.segs.length) {
        const g = k.segs[k.segs.length - 1];
        if ((g.k !== 'back' && g.k !== 'hopin') || g.t0 < now) break;
        k.segs.pop();
      }
      const last = k.segs[k.segs.length - 1];
      // in the basket (or hopping in, or at its seat): it rides away with it
      if (!last || last.k === 'hopin' || last.k === 'tumble' || last.k === 'joy' || (last.k === 'back' && last.t1 <= now)) {
        k.out = false;
        return;
      }
      let fx = last.tx;
      let fz = last.tz;
      let t = Math.max(now, last.t1);
      if (last.k === 'back') {
        // on its way home: it turns off toward the edge from where it is
        const u = (now - last.t0) / (last.t1 - last.t0);
        const full = this.fullPath(last);
        const p = alongPath(full, u, [0, 0, 0, 0]);
        last.k = 'run';
        last.path = cutPath(full, u);
        last.tx = fx = p[0];
        last.tz = fz = p[1];
        last.t1 = t = now;
      }
      const way = this.routeAt(fx, fz, goal, gx, CORRIDOR_Z, t, -1, b.whistleAt >= 0);
      this.leaveSpot(k, way.t);
      this.lastSpot.delete(k);
      const pts = [...way.pts, b.exitX, CORRIDOR_Z];
      const walk = Math.max(T.waddleMin, pathLength(pts) / (T.waddlePace * this.kittenH));
      const off = this.seg('off', way.t, way.t + walk, fx, fz, b.exitX, CORRIDOR_Z);
      off.path = pts;
      if (way.leap >= 0) off.leap = way.leap;
      k.segs.push(off);
      k.free = way.t + walk;
      k.out = false;
      b.offAt = Math.max(b.offAt, k.free);
    });
  }

  /**
   * A kitten that gets food again while it is walking home (or hopping in) turns round where it is.
   * Returns where it is at `at` and cuts its timeline there.
   */
  private cutHome(k: VKitten, at: number, seat: { x: number; z: number }): [number, number] {
    for (let i = k.segs.length - 1; i >= 0; i--) {
      const s = k.segs[i];
      if (s.k !== 'back' && s.k !== 'hopin') {
        // out there at `at` (just finishing a bite): it sets off from that spot
        if (OUT_KINDS.has(s.k) && s.t1 >= at - 1e-9) return [s.tx, s.tz];
        break;
      }
      if (s.t1 <= at) break;
      if (s.t0 >= at) {
        k.segs.pop();
        continue;
      }
      if (s.k === 'hopin') {
        s.t1 = at;
        return [seat.x, seat.z];
      }
      const u = (at - s.t0) / (s.t1 - s.t0);
      const full = this.fullPath(s);
      const p = alongPath(full, u, [0, 0, 0, 0]);
      {
        s.k = 'run';
        s.path = cutPath(full, u);
        s.tx = p[0];
        s.tz = p[1];
        s.t1 = at;
      }
      return [p[0], p[1]];
    }
    return [seat.x, seat.z];
  }

  /**
   * The walk home for a kitten of basket b from (x, z) at `from` (its seat in `seat`): round the food to the corridor
   * above its seat, to the foot of the basket's wall, and the jump in. Returns those pieces of its timeline and when it
   * is home, or null when the way is not clear then.
   */
  private tripHome(b: VBasket, x: number, z: number, from: number, seat: { x: number; z: number }, foot: number[]): { segs: Seg[]; home: number } | null {
    const goal = this.pg.nearest(seat.x, CORRIDOR_Z);
    const [gx, gz] = this.pg.centre(goal[0], goal[1]);
    const way = this.routeAt(x, z, goal, gx, gz, from, -1, b.whistleAt >= 0);
    if (!way.ok || way.t > from + 0.05) return null;
    const pts = [...way.pts, seat.x, CORRIDOR_Z];
    wallFoot(this.cushionX(b), LAYOUT.trayZ, seat.x, CORRIDOR_Z, this.kittenH, foot);
    pts.push(foot[0], foot[1]);
    const walk = Math.max(T.waddleMin, pathLength(pts) / (T.waddlePace * this.kittenH));
    const back = this.seg('back', from, from + walk, x, z, 0, 0);
    back.path = pts;
    if (way.leap >= 0) back.leap = way.leap;
    const hop = hopTime(Math.hypot(seat.x - foot[0], seat.z - foot[1]), this.kittenH);
    const hopin = this.seg('hopin', from + walk, from + walk + hop, foot[0], foot[1], seat.x, seat.z);
    return { segs: [back, hopin], home: from + walk + hop };
  }

  /**
   * When kitten k can set off again, seen from `at`: the end of its last piece out on the board (running to food,
   * eating, sitting back), of a tumble or a hop for joy, or of a jump into its basket already under way at `at` (it
   * lands first). A walk home is not waited for: it is cut where the kitten is (cutHome). -Infinity: free.
   */
  private busyUntil(k: VKitten, at: number): number {
    let t = -Infinity;
    for (const s of k.segs) {
      if (s.k === 'back' || (s.k === 'hopin' && s.t0 >= at)) continue;
      if (s.t1 > t) t = s.t1;
    }
    return t;
  }

  /** The whole route of a run or back segment as points (a back route ends at the foot of the basket's wall). */
  fullPath(s: Seg): number[] {
    return s.path ?? [s.fx, s.fz, s.tx, s.tz];
  }

  /**
   * A head bonk (owner, 2026-11-27: "They should do it sometimes"; "they should get bonked, dazed and then recover and
   * start walking/running again"): kitten i of basket b stops where it is from `at` for `dur`, then walks or runs on at
   * its own pace; nothing catches up. Two kinds of kitten can stop:
   *   - one running to its food that would wait there at least `dur` before its next beat anyway (its turn for a spot,
   *     the block that hides its food): it arrives `dur` later and nothing else moves;
   *   - one walking home or trotting off the table: everything after it in its timeline moves later by `dur`, unless a
   *     basket waits for it (a full basket hops away after its last kitten) or the level has jammed.
   * Never one in the air over food. Returns whether it holds.
   */
  canHold(b: VBasket, i: number, at: number, dur: number): boolean {
    return this.holdable(b, i, at, dur) >= 0;
  }

  /** The index of the segment hold() would stop, or -1 when it cannot. */
  private holdable(b: VBasket, i: number, at: number, dur: number): number {
    const k = b.kittens[i];
    if (!k) return -1;
    const n = k.segs.length;
    let j = n - 1;
    while (j >= 0 && k.segs[j].t0 > at) j--;
    const g = k.segs[j];
    if (!g || at <= g.t0 + 0.02 || at >= g.t1 - 0.05) return -1;
    if (g.k === 'run') {
      // running to food: only with time to spare before its next beat
      const nx = k.segs[j + 1];
      if (nx && nx.t0 < g.t1 + dur + 0.02) return -1;
    } else if (g.k === 'off') {
      if (j !== n - 1) return -1;
    } else if (g.k === 'back') {
      if (j !== n - 2 || k.segs[n - 1].k !== 'hopin') return -1;
      if (k.free + dur > b.homeAt) {
        if (!Number.isFinite(b.homeAt)) return -1;
        // the last one home of a full basket: it hops away after it, a little later then, so only when no other basket
        // is to land on its cushion
        if (b.full && this.baskets.some((o) => o !== b && o.slot === b.slot && o.landAt > b.landAt)) return -1;
      }
    } else return -1;
    for (const e of this.events) if (e.type === 'jam') return -1;
    // not in the air over food
    if (g.leap !== undefined && alongPath(this.fullPath(g), (at - g.t0) / (g.t1 - g.t0), this.probe)[3] === g.leap) return -1;
    return j;
  }

  private probe = [0, 0, 0, 0];

  /** hold(), as documented above. */
  hold(b: VBasket, i: number, at: number, dur: number): boolean {
    const j = this.holdable(b, i, at, dur);
    if (j < 0) return false;
    const k = b.kittens[i];
    const g = k.segs[j];
    const last = g.k === 'back' && k.free + dur > b.homeAt;
    const full = this.fullPath(g);
    const u = (at - g.t0) / (g.t1 - g.t0);
    const p = alongPath(full, u, [0, 0, 0, 0]);
    const leg = p[3];
    const rest = this.seg(g.k, at + dur, g.t1 + dur, p[0], p[1], g.tx, g.tz);
    rest.path = restPath(full, u);
    if (g.leap !== undefined && g.leap > leg) rest.leap = g.leap - leg;
    const still = this.seg(g.k, at, at + dur, p[0], p[1], p[0], p[1]);
    still.path = [p[0], p[1], p[0], p[1]];
    g.path = cutPath(full, u);
    if (g.leap !== undefined && g.leap > leg) delete g.leap;
    g.t1 = at;
    k.segs.splice(j + 1, 0, still, rest);
    // a run spends time it would have waited anyway: nothing after it moves
    if (g.k === 'run') return true;
    for (let s = j + 3; s < k.segs.length; s++) {
      k.segs[s].t0 += dur;
      k.segs[s].t1 += dur;
    }
    k.free += dur;
    if (g.k === 'off') b.offAt = Math.max(b.offAt, k.free);
    if (last) {
      // the last one home: the basket's "home" and "wait" moments come with it, and a full one's happy hop and leaving
      const shift = k.free - b.homeAt;
      b.homeAt = k.free;
      if (b.full) {
        b.leaveAt += shift;
        b.goneAt += shift;
      }
      for (const e of this.events) {
        if (!('basket' in e) || e.basket !== b) continue;
        if (e.type === 'home' || e.type === 'wait' || e.type === 'full') e.t = k.free;
        else if (e.type === 'leave' && b.full) e.t += shift;
      }
      this.events.sort((x, y) => x.t - y.t);
    }
    return true;
  }

  private newBasket(color: number, cap: number, lane: number, slot: number, tapAt: number, landAt: number, qi = -1): VBasket {
    // the kittens that go out to eat (Fable: the same as before); the rest of the pile dozes at home (stage only)
    const n = Math.max(1, pileEaters(cap, this.kittenH));
    const kittens: VKitten[] = [];
    for (let i = 0; i < n; i++) {
      const share = Math.floor(cap / n) + (i < cap % n ? 1 : 0);
      kittens.push({ segs: [], eaten: 0, share: Math.max(1, share), free: landAt, out: false, x: 0, z: 0 });
    }
    const b: VBasket = {
      id: this.nextId++, color, cap, lane, qi, slot, tapAt, landAt, kittens, dealt: 0, popped: 0, full: false,
      homeAt: Infinity, leaveAt: Infinity, goneAt: Infinity, exitX: 0, whistleAt: -1, offAt: -Infinity,
    };
    b.exitX = slot < (this.slots - 1) / 2 ? -(LAYOUT.boardW / 2 + 4) : LAYOUT.boardW / 2 + 4;
    this.baskets.push(b);
    return b;
  }

  /** World x of a basket's cushion (its centre; z is LAYOUT.trayZ). */
  cushionX(b: VBasket): number {
    return (b.slot - (this.slots - 1) / 2) * (this.slots <= 5 ? LAYOUT.cushionPitch5 : LAYOUT.cushionPitch6);
  }

  /** World position of seat i of a basket on its cushion. */
  seatOf(b: VBasket, i: number, out: { x: number; z: number }): { x: number; z: number } {
    // eaters sit on top of the pile: seats shown - eaters .. shown - 1 (Fable, layout.ts pileSeat)
    const e = b.kittens.length;
    const n = Math.max(e, pileShown(b.cap, this.kittenH));
    const seat = pileSeat(n - e + i, n, this.kittenH);
    out.x = this.cushionX(b) + seat.x;
    out.z = LAYOUT.trayZ + seat.z;
    return out;
  }

  /**
   * Where a kitten stands to eat cell (x, y): in an open neighbouring cell, the player's side first (`nth` picks a
   * later open side; null when there is none). Inside the picture it stands in the middle of that cell; outside, far
   * enough out that it does not touch the block. A buried block (Treat Whistle) is eaten from the nearest open cell.
   * With `t` (a Treat Whistle bite): a side is open only when it is empty by then, and with no side open the kitten
   * leaps onto the block itself (`dive`). `cell` is the padded cell, `inner` its index or -1 outside.
   */
  private standPoint(grid: Uint8Array, x: number, y: number, nth: number, t?: number): { x: number; z: number; cell: [number, number]; inner: number; dive?: boolean } | null {
    const { w, h, cell } = this;
    const outside = (cx: number, cy: number) => cx < 0 || cy < 0 || cx >= w || cy >= h;
    const open = (cx: number, cy: number) => outside(cx, cy) || (t === undefined ? !grid[cy * w + cx] : this.cellPop[cy * w + cx] <= t);
    const sides: [number, number][] = x * 2 < w - 1 ? [[0, 1], [-1, 0], [1, 0], [0, -1]] : [[0, 1], [1, 0], [-1, 0], [0, -1]];
    const side = sides.filter(([sx, sy]) => open(x + sx, y + sy))[nth];
    if (!side && nth > 0) return null;
    const [px, py] = this.pg.pad(x, y);
    const [wx, wz] = this.pg.centre(px, py);
    if (side) {
      const nx = x + side[0];
      const ny = y + side[1];
      const d = outside(nx, ny) ? Math.max(cell, cell * 0.5 + this.clearance + 0.02) : cell;
      const sx = wx + side[0] * d;
      const sz = wz + side[1] * d;
      return { x: sx, z: sz, cell: this.pg.nearest(sx, sz), inner: outside(nx, ny) ? -1 : ny * w + nx };
    }
    if (t !== undefined) return { x: wx, z: wz, cell: [px, py], inner: y * w + x, dive: true };
    for (let r = 1; r < w + h; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !open(x + dx, y + dy)) continue;
          const c = this.pg.pad(x + dx, y + dy);
          const [cx, cz] = this.pg.centre(c[0], c[1]);
          return { x: cx, z: cz, cell: c, inner: outside(x + dx, y + dy) ? -1 : (y + dy) * w + x + dx };
        }
      }
    }
    return { x: wx, z: wz + cell, cell: [px, py + 1], inner: -1 };
  }

  private seg(k: SegKind, t0: number, t1: number, fx: number, fz: number, tx: number, tz: number, cx = -1, cy = -1): Seg {
    return { k, t0, t1, fx, fz, tx, tz, cx, cy };
  }

  private push(e: DirEvent): void {
    this.events.push(e);
  }
}
