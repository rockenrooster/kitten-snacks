/**
 * KITTEN SNACKS rules — the single source of truth (docs/02_GAME_DESIGN.md section 2).
 * Pure and deterministic: no DOM, no three.js, no Math.random, no clocks.
 * The game, the level generator and the solver all run this file.
 *
 * Grid: x grows right, y grows toward the player. Row y = h-1 is the row nearest the tray.
 * A cell holds 0 (empty) or a colour id 1..12.
 */

export const MAX_COLORS = 12;

export interface Basket {
  color: number;
  /** blocks this basket's kittens will eat */
  cap: number;
  /** a sleepy basket (GDD 2.10): it can be tapped only once this many baskets have been tapped in the level */
  nap?: number;
}

export interface LevelDef {
  id: string;
  w: number;
  h: number;
  /** row-major, length w*h */
  cells: ArrayLike<number>;
  /** lanes[i][0] is the front (tappable) basket of lane i */
  lanes: Basket[][];
  slots: number;
}

export interface SlotBasket {
  color: number;
  cap: number;
  left: number;
  /** activation order: lower = tapped earlier = eats first */
  seq: number;
}

export interface Bite {
  slot: number;
  color: number;
  x: number;
  y: number;
  /** index in the same bite list of the bite that uncovered this block; -1 = it was already reachable */
  cause: number;
  /** this bite filled the basket: it leaves its slot */
  last: boolean;
  /** eaten by the Treat Whistle booster (reachability ignored) */
  magic?: true;
}

export type Status = 'playing' | 'won' | 'jammed';

/** Per-level constants shared by every clone of a state. */
export interface Geo {
  w: number;
  h: number;
  /** padded width / height (a ring of always-open outside cells surrounds the grid) */
  pw: number;
  ph: number;
  /** eating order: rankOf[paddedIndex], lower = eaten first */
  rankOf: Uint16Array;
  cellOfRank: Uint16Array;
  lanes: Basket[][];
}

export interface State {
  geo: Geo;
  /** padded (w+2)*(h+2) colour ids */
  cells: Uint8Array;
  /** 1 = outside, or empty and 4-connected to the outside through empty cells */
  open: Uint8Array;
  /** 1 = this block has been queued as reachable */
  reach: Uint8Array;
  /** id of the bite that made the block reachable (-1 = from the start) */
  exposer: Int32Array;
  /** per colour: min-heap of ranks of reachable blocks */
  heaps: number[][];
  /** per lane: index of its front basket */
  head: number[];
  slots: (SlotBasket | null)[];
  seq: number;
  blocks: number;
  bites: number;
  /** most baskets ever left waiting after a settle */
  peak: number;
  taps: number;
}

// ---- tiny binary min-heap on number[] ---------------------------------------------------------

function heapPush(a: number[], v: number): void {
  let i = a.length;
  a.push(v);
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (a[p] <= v) break;
    a[i] = a[p];
    i = p;
  }
  a[i] = v;
}

function heapPop(a: number[]): number {
  const top = a[0];
  const v = a.pop()!;
  const n = a.length;
  if (n > 0) {
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && a[c + 1] < a[c]) c++;
      if (a[c] >= v) break;
      a[i] = a[c];
      i = c;
    }
    a[i] = v;
  }
  return top;
}

// ---- construction -----------------------------------------------------------------------------

/**
 * Eating order (GDD 2.4): the row nearest the tray first; inside a row the cell nearest the
 * middle column first; the left one of a mirrored pair first.
 */
export function eatKey(x: number, y: number, w: number, h: number): number {
  return ((h - 1 - y) * w + Math.abs(2 * x - (w - 1))) * w + x;
}

export function createState(level: LevelDef, slotsOverride?: number): State {
  const { w, h } = level;
  const pw = w + 2;
  const ph = h + 2;
  const n = pw * ph;
  const cells = new Uint8Array(n);
  const open = new Uint8Array(n);
  let blocks = 0;
  const order: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = level.cells[y * w + x];
      const p = (y + 1) * pw + x + 1;
      cells[p] = c;
      if (c) blocks++;
      order.push(p);
    }
  }
  const keyOf = (p: number) => eatKey((p % pw) - 1, ((p / pw) | 0) - 1, w, h);
  order.sort((a, b) => keyOf(a) - keyOf(b));
  const rankOf = new Uint16Array(n).fill(0xffff);
  const cellOfRank = new Uint16Array(order.length);
  order.forEach((p, r) => {
    rankOf[p] = r;
    cellOfRank[r] = p;
  });

  const s: State = {
    geo: { w, h, pw, ph, rankOf, cellOfRank, lanes: level.lanes },
    cells,
    open,
    reach: new Uint8Array(n),
    exposer: new Int32Array(n).fill(-1),
    heaps: Array.from({ length: MAX_COLORS + 1 }, () => []),
    head: level.lanes.map(() => 0),
    slots: Array.from({ length: slotsOverride ?? level.slots }, () => null),
    seq: 0,
    blocks,
    bites: 0,
    peak: 0,
    taps: 0,
  };

  // the outside ring is open; flood inward through empty cells
  const stack: number[] = [];
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      if (x === 0 || y === 0 || x === pw - 1 || y === ph - 1) {
        open[y * pw + x] = 1;
        stack.push(y * pw + x);
      }
    }
  }
  flood(s, stack, -1);
  return s;
}

/** Opens everything reachable from the cells on the stack and queues the blocks they touch. */
function flood(s: State, stack: number[], biteId: number): void {
  const { pw, ph, rankOf } = s.geo;
  const { cells, open, reach, exposer, heaps } = s;
  const n = pw * ph;
  while (stack.length) {
    const p = stack.pop()!;
    for (let k = 0; k < 4; k++) {
      const q = k === 0 ? p - pw : k === 1 ? p + 1 : k === 2 ? p + pw : p - 1;
      if (q < 0 || q >= n) continue; // only the ring's own outward neighbours
      const c = cells[q];
      if (c) {
        if (!reach[q]) {
          reach[q] = 1;
          exposer[q] = biteId;
          heapPush(heaps[c], rankOf[q]);
        }
      } else if (!open[q]) {
        open[q] = 1;
        stack.push(q);
      }
    }
  }
}

export function clone(s: State): State {
  return {
    geo: s.geo,
    cells: s.cells.slice(),
    open: s.open.slice(),
    reach: s.reach.slice(),
    exposer: s.exposer.slice(),
    heaps: s.heaps.map((h) => h.slice()),
    head: s.head.slice(),
    slots: s.slots.map((b) => (b ? { ...b } : null)),
    seq: s.seq,
    blocks: s.blocks,
    bites: s.bites,
    peak: s.peak,
    taps: s.taps,
  };
}

// ---- queries ----------------------------------------------------------------------------------

export function waiting(s: State): number {
  let n = 0;
  for (const b of s.slots) if (b) n++;
  return n;
}

export function frontBasket(s: State, lane: number): Basket | undefined {
  return s.geo.lanes[lane]?.[s.head[lane]];
}

/**
 * Sleepy baskets (GDD 2.10): how many more baskets must be tapped before the front basket of a lane wakes; 0 = awake.
 * There is always something to tap: when every front basket sleeps, the ones with the least left to sleep wake.
 */
export function napLeft(s: State, lane: number): number {
  const b = frontBasket(s, lane);
  if (!b || !b.nap || b.nap <= s.taps) return 0;
  let least = Infinity;
  for (let i = 0; i < s.head.length; i++) {
    const f = frontBasket(s, i);
    if (f) least = Math.min(least, Math.max(0, (f.nap ?? 0) - s.taps));
  }
  const left = b.nap - s.taps;
  return left === least ? 0 : left;
}

export function canTap(s: State, lane: number): boolean {
  return s.blocks > 0 && frontBasket(s, lane) !== undefined && s.slots.includes(null) && napLeft(s, lane) === 0;
}

export function status(s: State): Status {
  if (s.blocks === 0) return 'won';
  if (!s.slots.includes(null)) return 'jammed';
  for (let i = 0; i < s.head.length; i++) if (frontBasket(s, i)) return 'playing';
  return 'jammed'; // only reachable with an invalid level (validateLevel rejects those)
}

/** Rank of the next reachable block of a colour, or -1. Drops entries the whistle already ate. */
function topValid(s: State, color: number): number {
  const heap = s.heaps[color];
  while (heap.length && s.cells[s.geo.cellOfRank[heap[0]]] === 0) heapPop(heap);
  return heap.length ? heap[0] : -1;
}

/** True if a block of this colour could be eaten right now by a hungry basket. */
export function hasReachable(s: State, color: number): boolean {
  return topValid(s, color) >= 0;
}

// ---- the settle loop (GDD 2.5) ----------------------------------------------------------------

function eatCell(s: State, p: number, biteId: number): void {
  const { pw } = s.geo;
  s.cells[p] = 0;
  s.blocks--;
  if (s.open[p - pw] || s.open[p + 1] || s.open[p + pw] || s.open[p - 1]) {
    s.open[p] = 1;
    flood(s, [p], biteId);
  }
}

function settle(s: State, out: Bite[] | undefined, base: number): void {
  const { pw, cellOfRank } = s.geo;
  for (;;) {
    // the oldest hungry basket that can reach a block of its colour takes exactly one bite
    let pick = -1;
    let best = Infinity;
    for (let i = 0; i < s.slots.length; i++) {
      const b = s.slots[i];
      if (b && b.seq < best && topValid(s, b.color) >= 0) {
        pick = i;
        best = b.seq;
      }
    }
    if (pick < 0) return;
    const b = s.slots[pick]!;
    const p = cellOfRank[heapPop(s.heaps[b.color])];
    const cause = s.exposer[p] >= base ? s.exposer[p] - base : -1;
    eatCell(s, p, s.bites++);
    b.left--;
    if (out) {
      out.push({ slot: pick, color: b.color, x: (p % pw) - 1, y: ((p / pw) | 0) - 1, cause, last: b.left === 0 });
    }
    if (b.left === 0) s.slots[pick] = null;
  }
}

function finish(s: State): Status {
  const st = status(s);
  if (st !== 'won') {
    const w = waiting(s);
    if (w > s.peak) s.peak = w;
  }
  return st;
}

// ---- moves ------------------------------------------------------------------------------------

/** Puts a basket into the lowest free slot and settles. Returns the slot index. */
export function place(s: State, basket: Basket, out?: Bite[]): number {
  const slot = s.slots.indexOf(null);
  if (slot < 0) throw new Error('place: no free slot');
  s.slots[slot] = { color: basket.color, cap: basket.cap, left: basket.cap, seq: s.seq++ };
  settle(s, out, s.bites);
  return slot;
}

/** The player taps the front basket of a lane. Caller checks canTap first. */
export function tap(s: State, lane: number, out?: Bite[]): Status {
  const b = frontBasket(s, lane);
  if (!b || !s.slots.includes(null)) throw new Error('tap: illegal move');
  s.head[lane]++;
  s.taps++;
  place(s, b, out);
  return finish(s);
}

/** Booster "Spare Cushion": one more holding slot for the rest of the level. */
export function addSlot(s: State): void {
  s.slots.push(null);
}

/**
 * Booster "Treat Whistle": the waiting basket in `slot` eats its remaining blocks anywhere on the
 * picture, buried or not, in eating order. It then leaves and the others settle.
 */
export function whistle(s: State, slot: number, out?: Bite[]): Status {
  const b = s.slots[slot];
  if (!b) throw new Error('whistle: empty slot');
  const { pw, cellOfRank } = s.geo;
  const base = s.bites;
  for (let r = 0; r < cellOfRank.length && b.left > 0; r++) {
    const p = cellOfRank[r];
    if (s.cells[p] !== b.color) continue;
    const cause = s.exposer[p] >= base ? s.exposer[p] - base : -1;
    eatCell(s, p, s.bites++);
    b.left--;
    if (out) {
      out.push({ slot, color: b.color, x: (p % pw) - 1, y: ((p / pw) | 0) - 1, cause, last: b.left === 0, magic: true });
    }
  }
  s.slots[slot] = null;
  settle(s, out, base);
  return finish(s);
}

// ---- identity ---------------------------------------------------------------------------------

/**
 * 53-bit hash of everything that decides the future: blocks, lane fronts, waiting baskets in order. (How many baskets
 * have been tapped, which the sleepy ones wait for, is the sum of the lane fronts.)
 */
export function hashState(s: State): number {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const mix = (v: number) => {
    h1 = Math.imul(h1 ^ v, 0x01000193);
    h2 = Math.imul(h2 + v + 0x7f4a7c15, 0x85ebca6b);
    h2 ^= h2 >>> 13;
  };
  const c = s.cells;
  for (let i = 0; i < c.length; i++) mix(c[i]);
  for (const v of s.head) mix(v + 31);
  const bs = s.slots.filter((b): b is SlotBasket => b !== null).sort((a, b) => a.seq - b.seq);
  for (const b of bs) {
    mix(b.color + 101);
    mix(b.left + 1009);
  }
  mix(s.slots.length + 7);
  return (h1 >>> 0) * 0x200000 + ((h2 >>> 0) & 0x1fffff);
}

// ---- level checks -----------------------------------------------------------------------------

/** A level may ship only if this returns an empty list AND the solver finds a win. */
export function validateLevel(level: LevelDef): string[] {
  const errs: string[] = [];
  const { w, h } = level;
  if (level.cells.length !== w * h) errs.push(`cells length ${level.cells.length} != ${w}x${h}`);
  if (level.slots < 1) errs.push('slots < 1');
  const blocks = new Array(MAX_COLORS + 1).fill(0);
  const caps = new Array(MAX_COLORS + 1).fill(0);
  for (let i = 0; i < level.cells.length; i++) {
    const c = level.cells[i];
    if (c < 0 || c > MAX_COLORS || !Number.isInteger(c)) errs.push(`bad colour ${c} at cell ${i}`);
    else blocks[c]++;
  }
  for (const lane of level.lanes) {
    if (!lane.length) errs.push('empty lane');
    for (const b of lane) {
      if (!(b.color >= 1 && b.color <= MAX_COLORS)) errs.push(`bad basket colour ${b.color}`);
      else if (!(b.cap >= 1) || !Number.isInteger(b.cap)) errs.push(`bad basket cap ${b.cap}`);
      else caps[b.color] += b.cap;
      if (b.nap !== undefined && !(Number.isInteger(b.nap) && b.nap >= 1)) errs.push(`bad nap ${b.nap}`);
    }
  }
  for (let c = 1; c <= MAX_COLORS; c++) {
    if (blocks[c] !== caps[c]) errs.push(`colour ${c}: ${blocks[c]} blocks but baskets eat ${caps[c]}`);
  }
  return errs;
}
