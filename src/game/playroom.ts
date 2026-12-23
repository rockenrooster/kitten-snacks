/**
 * The Playroom (docs/12_PLAYROOM.md; owner, 2026-11-28: "play with as many kittens as we want and feed them snacks and
 * other cute and adorable things ... over the top cutesy"). A sandbox of kittens on the table, as a pure simulation: no
 * three.js, no clock, no Math.random (a seeded generator), stepped once a frame by main.ts.
 *
 * The stage draws `kittens` (position, heading, clip and when it began, the distance walked for the scamper and waddle
 * cycles), the snacks from `rows()` through the game's block field, and the yarn ball. main.ts passes the touches in and
 * turns `events` into sounds, effects and buzzes.
 *
 * Coordinates are the table's: x across, z toward the player, the room's 40 x 40 cell grid centred on (0, cz).
 */
import { FRIEND_COLOR, FRIENDS, type Mood } from '../assets/friends.ts';
import { LOOPS, type Posed, clipLength, poseStep, poseTo } from './pose.ts';

export const ROOM_W = 40;
/** the Playroom's kittens all come from one pool this big, each always the same kitten (colour, dress, name) */
export const POOL = 300;
/** the pool, then the friends (friend k is always kitten POOL + k: docs/02_GAME_DESIGN.md section 16) */
export const SLOTS = POOL + FRIENDS.length;
/** the pool's colours: kitten slot s has colour ROOM_COLOURS[s % 12] (the levels pick their kittens by it too) */
export const ROOM_COLOURS = [1, 8, 3, 5, 9, 2, 6, 10, 4, 7, 11, 12];
export const ROOM_H = 40;
/** blocks a kitten eats to be full (its belly is round at 8) */
export const TUMMY = 8;

export type Act =
  | 'enter' | 'wander' | 'rest' | 'sleep' | 'notice' | 'seek' | 'eat' | 'queue' | 'full' | 'pet' | 'want' | 'hop'
  | 'zoom' | 'held' | 'drop' | 'bonk' | 'cuddle' | 'chase' | 'flee' | 'bat' | 'wand' | 'puzzled' | 'napgo' | 'nap'
  | 'wake' | 'leave' | 'bubble' | 'tobasket' | 'hopin' | 'inbasket' | 'hopout' | 'tomilk' | 'drink' | 'naphop' | 'hopoff'
  | 'listen';

/** A kitten of the room (its clips and how it goes from one to the next: pose.ts). */
export interface Pet extends Posed {
  id: number;
  color: number;
  x: number;
  z: number;
  y: number;
  yaw: number;
  act: Act;
  /** when the act began, and when it ends (or the next decision) */
  at: number;
  until: number;
  /** where it is going */
  tx: number;
  tz: number;
  /** its pace while moving, kitten heights a second */
  speed: number;
  /** the distance it has walked (the stage plays the scamper and waddle by it, so feet never slide) */
  dist: number;

  /** eye override (EYES ids: 1 happy, 2 sleepy, 4 wide), or -1 to follow the clip */
  eyes: number;
  /** blocks eaten lately (the belly's roundness, up to TUMMY; it digests one every 20 s) */
  tummy: number;
  /** blocks since its last sit-back, and when its break after that is over (hungry again) */
  bites: number;
  fedUntil: number;
  /** the cell of the block it is eating or going for, -1 */
  block: number;
  /** the other kitten of a bonk, a cuddle or a chase, -1 */
  partner: number;
  /** where it looks while sitting (a point), and the sub-step of a bite */
  lookX: number;
  lookZ: number;
  step: number;
  /** last time a heart came off it (petting is rate-limited) */
  heartAt: number;
  /** the bubble it is after, -1 */
  bubble: number;
  /** its way round the food to the block it goes for: cells in order, the next one at `leg` (empty: straight) */
  route: number[];
  leg: number;
  /** seconds it has gone for its block without getting anywhere; when it began waiting its turn */
  stall: number;
  /** where it was a step ago (its legs go by the ground covered), and where and since when it has hardly moved */
  lastX: number;
  lastZ: number;
  stillX: number;
  stillZ: number;
  stillAt: number;
  waitAt: number;
  /** in a box: when it next looks for someone going by to pounce at */
  peekAt: number;
  /** its favourite: the snack it last danced for (its id, -1) and when (the stage spins it) */
  favSnack: number;
  favAt: number;
  /** the pace it still slides at as it skids out of a run */
  slide: number;
  /** where it stood before the crowd pushed at it this step (separate()) */
  preX: number;
  preZ: number;
  /** a friend's ways ('' for everyone else) */
  mood: Mood | '';

  /** a heading to turn to while it sits (a greeting: toward the camera; a head bonk: toward the other), NaN none */
  face: number;
  /** when what it wears last changed and what it wore before (the stage grows the new one in, shrinks the old away) */
  dressAt: number;
  dressWas: number;
  /** which kitten of the pool it is (its colour, what it wears and its name stay with it: Room.pool) */
  slot: number;
  /** dress-up: what it wears (0 nothing, 1..DRESS_COUNT: dress.ts DRESS) and the cloth's tint 0..5 */
  dress: number;
  /** its name ('' none) */
  name: string;
  tint: number;
  /** its spot in the nap pile (-1: none yet), the nearest it has come to it, and where its hop over the others lands */
  spot: number;
  napBest: number;
  hopX: number;
  hopZ: number;
  /** how high its jump into or out of a basket arcs (over a box's wall it goes higher) */
  arc: number;
  /** the milk bowl it drinks from or goes to (its id, -1; its place there is `seat`) */
  bowl: number;
  /** the basket it is in or going to (its id, -1) and its seat there; where a hop began */
  basket: number;
  seat: number;
  fromX: number;
  fromZ: number;
  fromY: number;
  gone: boolean;
}

/**
 * A basket on the table (the game's own): up to five kittens hop in for a snooze. Seats hold kitten ids, -1 free. Or
 * a cardboard box (`box`): four sit low inside, only their heads over the walls, peeking, and pounce out at a kitten
 * going by.
 */
export interface RoomBasket {
  id: number;
  box: boolean;
  x: number;
  z: number;
  /** a FLAVOURS colour id */
  color: number;
  /** when it landed, and when a kitten last landed in it (the stage bounces it) */
  at: number;
  bumpAt: number;
  seats: number[];
  cells: number[];
}
/** a basket's radius on the table and the height of its inner floor (layout.ts: basketSize 1.8, BASKET_FLOOR) */
export const BASKET_R = 0.9;
const BASKET_FLOOR = 0.3;
const BASKET_SEATS = 5;
/** the cardboard box: its floor (kittens sit on it, their heads over its 0.4 walls; toys.ts draws it 1.6 across), seats */
export const BOX_FLOOR = 0.04;
const BOX_SEATS = 4;
/** a jump into or out of the box arcs at least this high: over its 0.4 wall at a corner */
const BOX_ARC = 0.55;
/** the music box: how long one winding plays (the lullaby, sfx.musicbox), its radius on the table, how far it is heard */
export const LULLABY = 15;
export const MUSIC_R = 0.75;
const MUSIC_HEARD = 4.2;

/** The music box on the table (one): where, when it landed, when its lullaby began (-Infinity: silent). */
export interface RoomMusic {
  x: number;
  z: number;
  at: number;
  playAt: number;
  cells: number[];
}
const BASKET_COLOURS = [8, 5, 3, 6, 7, 10];

/** A bowl of milk on the table: up to five kittens lap round it; milk 1 full .. 0 empty. Seats hold kitten ids. */
export interface RoomBowl {
  id: number;
  x: number;
  z: number;
  /** a pastel colour index for the stage (0..3) */
  color: number;
  milk: number;
  /** when it landed or was filled again (the stage splashes) */
  at: number;
  seats: number[];
  cells: number[];
}
/** a bowl's radius on the table */
export const BOWL_R = 0.42;
const BOWL_SEATS = 5;

/** Someone at the door: a parcel on the table that wobbles until it is tapped; then friend k leaps out of it. */
export interface RoomDoor {
  k: number;
  x: number;
  z: number;
  /** when it was put down, and when it was opened (Infinity: not yet) */
  at: number;
  openAt: number;
  /** the friend is out (the empty parcel shrinks away) */
  out: boolean;
  cells: number[];
}
/** the parcel's half width on the table; seconds from the tap to the leap, and to the parcel gone */
export const DOOR_R = 0.62;
export const DOOR_LEAP = 0.32;
const DOOR_GONE = 1.1;

export interface Snack {
  id: number;
  /** its picture's middle, and a radius round all its blocks */
  x: number;
  z: number;
  r: number;
  blocks: number;
  /** a handful of treats (a small celebration when they are gone) */
  treat?: boolean;
  born: number;
  /** which of the snacks kittens can love it is (-1: none of them) */
  kind: number;
}

/** A soap bubble: where it floats, its drift, its size; it pops by `until` at the latest. */
export interface Bubble {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  until: number;
  /** when it was blown (the stage grows it from small) */
  at: number;
}

export interface Ball {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** turned so far (the stage rolls the yarn by it; the mouse's key turns by it) */
  spin: number;
  /** BALL_YARN or BALL_MOUSE */
  kind: number;
  /** the mouse: seconds of run left in its spring, the way it faces, when it next turns, when it was last batted */
  wind: number;
  head: number;
  turnAt: number;
  batAt: number;
  /** when it appeared (the stage grows it in) */
  at: number;
}
/** the bell collar (dress.ts DRESS.bell): it jingles when its kitten hops, pounces or zooms */
const DRESS_BELL = 10;
/** how many things to wear there are (dress.ts DRESS_KINDS; the sim does not draw, so it keeps its own count) */
export const DRESS_COUNT = 12;
export const BALL_YARN = 0;
export const BALL_MOUSE = 1;
/** the wind-up mouse: seconds a winding lasts, its top speed (a kitten's run is 6.5) */
const MOUSE_WIND = 9;
const MOUSE_SPEED = 3.2;

/** What happened this step, for sounds and effects (main.ts). */
export type RoomEvent =
  | { type: 'pop'; cx: number; cy: number; letter: string }
  | { type: 'land'; x: number; z: number; cells: number[] }
  | { type: 'crumble'; cells: number[] }
  | { type: 'heart'; x: number; z: number; big: boolean }
  | { type: 'zzz'; x: number; z: number }
  | { type: 'sound'; id: string; delay?: number }
  | { type: 'bonk'; x: number; z: number }
  | { type: 'bat'; x: number; z: number }
  /** the wind-up mouse is wound (a ratchet) */
  | { type: 'wind'; x: number; z: number }
  | { type: 'sparkle'; x: number; z: number }
  | { type: 'buzz'; ms: number }
  /** a snack is finished: a little party where it lay */
  | { type: 'finished'; x: number; z: number; small: boolean }
  /** a basket landed (on) or was taken away */
  | { type: 'basket'; x: number; z: number; on: boolean }
  /** a bowl of milk landed or was filled again (on), or was taken away */
  | { type: 'bowl'; x: number; z: number; on: boolean; refill: boolean }
  | { type: 'fx'; fx: string; x: number; z: number }
  /** a bubble popped (by a kitten: `batted`) */
  | { type: 'bubble'; x: number; y: number; z: number; batted: boolean }
  /** a kitten put something on (kind 0: took it off) */
  | { type: 'dress'; x: number; z: number; kind: number }
  /** a kitten reached its favourite snack: a happy dance */
  | { type: 'fav'; x: number; z: number }
  /** someone at the door: the parcel is there (knock), it opens (open), friend k is out and has landed (out) */
  | { type: 'door'; x: number; z: number; what: 'knock' | 'open' | 'out'; k: number }
  /** the music box: put down (placed), wound and playing (on), stopped (off: a tap, or it ran down) */
  | { type: 'music'; x: number; z: number; what: 'placed' | 'on' | 'off' | 'removed' };

/** A seeded generator (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
/** the order kittens belong to the room in: the friends, then the pool */
const rank = (p: Pet): number => (p.slot >= POOL ? p.slot - 2 * SLOTS : p.slot);
/** Pet.step of a friend just out of its parcel */
const NEWCOMER = 9;
/** shortest signed turn from heading a to b */
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Run, trot and walk paces, kitten heights a second (the run pace is the game's: 6.5). */
const RUN = 6.5;
/** acts that begin at once: in the hand, in the air, at the food (nothing in between) */
const AT_ONCE: ReadonlySet<Act> = new Set<Act>(['held', 'drop', 'hopin', 'hopout', 'naphop', 'hopoff', 'eat', 'queue']);
/** the braking part of a skid, seconds: it slides on, slower and slower */
const SKID = 0.17;
/** the fastest a kitten turns, radians a second (a half turn in about a quarter of a second) */
const TURN_MAX = 12;
const TROT = 2.6;
const WALK = 1.6;
const ZOOM = 9;
/**
 * The big bean head (critters.ts): its middle this far in front of the kitten and about 0.34 round, so two kittens
 * facing each other meet nose to nose at 0.96 apart, long before their bodies do (0.8). Kitten heights.
 */
const HEAD_AHEAD = 0.14;
/** how near two heads' middles may come (they touch at 0.68 face to face, 0.73 side by side) */
const HEAD_GAP = 0.7;
/** two cuddling kittens side by side, middle to middle: leaning in, their cheeks just press together */
const CUDDLE_GAP = 0.8;
/** a head bonk's touch, middle to middle: the foreheads meet (then each is knocked back 0.3, as in the levels) */
const BONK_GAP = 0.94;

export interface RoomOptions {
  /** the middle of the room on the table (z) */
  cz: number;
  /** cell size and kitten height, world units */
  cell: number;
  kh: number;
  /** the most kittens (300; 120 on LOW) */
  cap: number;
  seed?: number;
  /** colours the new kittens take in turn (1..12) */
  colours?: number[];
  /** how many snacks kittens can love (main.ts FAVS); each kitten of the pool loves one */
  favourites?: number;
  /** a world's set of pictures complete (docs/13 phase 5): its basket colour and bowl glaze join the rotation */
  basketColours?: number[];
  bowlColours?: number[];
}

export class Room {
  readonly w = ROOM_W;
  readonly h = ROOM_H;
  readonly cell: number;
  readonly kh: number;
  readonly cz: number;
  /** most kittens (fewer on low-end graphics; the tier can change while the room is open) */
  cap: number;
  /** the room's own clock, seconds */
  time = 0;
  kittens: Pet[] = [];
  /** the snack blocks: a letter per cell ('' empty), the snack each belongs to, the kitten that claimed it (0 none) */
  readonly grid: string[];
  readonly owner: Int32Array;
  readonly claim: Int32Array;
  readonly snacks = new Map<number, Snack>();
  /** materials by letter, for the block field (the last snack's win) */
  readonly materials: Record<string, string> = {};
  /** grows whenever blocks are added or cleared at once: the stage then lays the picture out again */
  gridVersion = 0;
  ball: Ball | null = null;
  bubbles: Bubble[] = [];
  private nextBubble = 1;
  baskets: RoomBasket[] = [];
  private nextBasket = 1;
  bowls: RoomBowl[] = [];
  private nextBowl = 1;
  /** reduced motion: no stampede (they come at a trot), no zoomies (a hop instead) */
  calm = false;
  wand: { x: number; z: number } | null = null;
  music: RoomMusic | null = null;
  private musicAt = 0;
  napping = false;
  /** where the nap pile lies and when nap time began (the camera eases in on it) */
  napX = 0;
  napZ = 0;
  napAt = -10;
  /** the nap pile's spots (inner ones first), which are taken, and the first free one */
  private napSx = new Float64Array(0);
  private napSz = new Float64Array(0);
  private napTaken = new Uint8Array(0);
  private napFirst = 0;
  events: RoomEvent[] = [];
  private nextId = 1;
  private nextSnack = 1;
  private random: () => number;
  private colours: number[];
  private favCount: number;
  private basketColours: number[];
  private bowlColours: number[];
  /** the pool: each kitten's colour, what it wears (kind * 8 + tint) and name, and whether it is in the room now */
  private poolDress = new Uint8Array(SLOTS);
  private poolName: string[] = [...new Array<string>(POOL).fill(''), ...FRIENDS.map((f) => f.name)];
  private inRoom = new Uint8Array(SLOTS);
  /** the friends who live here (places in FRIENDS): the first in, the last out */
  private friends: number[] = [];
  /** someone at the door (null: nobody) */
  door: RoomDoor | null = null;
  private bonkAt = -10;
  /** a block of every kitten's tummy is digested every 20 s */
  private digest = 0;
  /** kittens at the food (noticed, on their way, eating, waiting): counted each step, and as more join */
  private diners = 0;

  /** Room at the food for one more: about one and a half kittens a block left, and six more. */
  private roomAtFood(): boolean {
    let left = 0;
    for (const s of this.snacks.values()) left += s.blocks;
    return this.diners < left * 1.5 + 6;
  }

  private countDiners(): void {
    let n = 0;
    let c = 0;
    for (const p of this.kittens) {
      if (p.act === 'notice' || p.act === 'seek' || p.act === 'eat' || p.act === 'queue') n++;
      else if (p.act === 'chase' || p.act === 'bat') c++;
    }
    this.diners = n;
    this.chasers = c;
  }
  /** kittens after the ball now, and how many may be at once (more would pile through each other on it) */
  private chasers = 0;
  private chaseRoom(): boolean {
    return this.chasers < Math.min(7, 3 + Math.floor(this.count / 12));
  }
  private bucket = new Map<number, number[]>();
  /** the cloth's edges, where kittens and toys can be */
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;

  constructor(o: RoomOptions) {
    this.cell = o.cell;
    this.kh = o.kh;
    this.cz = o.cz;
    this.cap = o.cap;
    this.random = rng(o.seed ?? 7);
    this.colours = o.colours ?? ROOM_COLOURS;
    this.favCount = o.favourites ?? 0;
    this.basketColours = [...BASKET_COLOURS, ...(o.basketColours ?? [])];
    this.bowlColours = [0, 1, 2, 3, ...(o.bowlColours ?? [])];
    this.grid = new Array<string>(this.w * this.h).fill('');
    this.owner = new Int32Array(this.w * this.h);
    this.claim = new Int32Array(this.w * this.h);
    const m = 0.35 * o.kh;
    this.minX = -(this.w / 2) * o.cell + m;
    this.maxX = (this.w / 2) * o.cell - m;
    this.minZ = o.cz - (this.h / 2) * o.cell + m;
    this.maxZ = o.cz + (this.h / 2) * o.cell - m;
  }

  // ---- the grid --------------------------------------------------------------------------------------

  /** World position of cell (cx, cy). */
  cellX(cx: number): number {
    return (cx - (this.w - 1) / 2) * this.cell;
  }
  cellZ(cy: number): number {
    return this.cz + (cy - (this.h - 1) / 2) * this.cell;
  }
  /** The cell under (x, z), or -1 off the grid. */
  cellAt(x: number, z: number): number {
    const cx = Math.round(x / this.cell + (this.w - 1) / 2);
    const cy = Math.round((z - this.cz) / this.cell + (this.h - 1) / 2);
    return cx < 0 || cy < 0 || cx >= this.w || cy >= this.h ? -1 : cy * this.w + cx;
  }
  private solid(x: number, z: number): boolean {
    const c = this.cellAt(x, z);
    return c >= 0 && this.grid[c] !== '';
  }

  /** The room's snacks as a picture for the block field. */
  rows(): string[] {
    const out: string[] = [];
    for (let y = 0; y < this.h; y++) {
      let r = '';
      for (let x = 0; x < this.w; x++) {
        const g = this.grid[y * this.w + x];
        r += g && g !== '#' ? g : '.';
      }
      out.push(r);
    }
    return out;
  }

  /**
   * A snack (a picture's rows, '.' empty) lands with its middle at (x, z). At most six on the table: the oldest crumbles
   * away. Returns false when nothing of it fits (it fell on other snacks or off the table).
   */
  dropSnack(rows: string[], materials: Record<string, string>, x: number, z: number, kind = -1): boolean {
    const ph = rows.length;
    const pw = rows[0].length;
    const c = this.cellAt(Math.max(this.minX, Math.min(this.maxX, x)), Math.max(this.minZ, Math.min(this.maxZ, z)));
    if (c < 0) return false;
    const x0 = (c % this.w) - (pw >> 1);
    const y0 = Math.floor(c / this.w) - (ph >> 1);
    const id = this.nextSnack++;
    const cells: number[] = [];
    let sx = 0;
    let sz = 0;
    for (let y = 0; y < ph; y++) {
      for (let xx = 0; xx < pw; xx++) {
        const ch = rows[y][xx];
        if (ch === '.') continue;
        const gx = x0 + xx;
        const gy = y0 + y;
        if (gx < 0 || gy < 0 || gx >= this.w || gy >= this.h) continue;
        const i = gy * this.w + gx;
        if (this.grid[i]) continue;
        this.grid[i] = ch;
        this.owner[i] = id;
        this.claim[i] = 0;
        cells.push(i);
        sx += this.cellX(gx);
        sz += this.cellZ(gy);
      }
    }
    if (!cells.length) return false;
    Object.assign(this.materials, materials);
    const mx = sx / cells.length;
    const mz = sz / cells.length;
    let r = 0;
    for (const i of cells) r = Math.max(r, Math.hypot(this.cellX(i % this.w) - mx, this.cellZ(Math.floor(i / this.w)) - mz));
    this.snacks.set(id, { id, x: mx, z: mz, r: r + this.cell * 0.75, blocks: cells.length, born: this.time, kind });
    this.gridVersion++;
    this.outsideStale = true;
    this.events.push({ type: 'land', x: mx, z: mz, cells });
    // kittens it landed on hop off; the oldest snack crumbles if there are too many
    for (const p of this.kittens) if (this.underfoot(p)) this.hopOff(p);
    if (this.snacks.size > 6) {
      let oldest: Snack | null = null;
      for (const s of this.snacks.values()) if (!oldest || s.born < oldest.born) oldest = s;
      if (oldest) this.removeSnack(oldest.id);
    }
    // the hungry notice, the nearest first, as many as there is room for; the room stampedes
    this.countDiners();
    const order = this.kittens.slice().sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz));
    for (const p of order) {
      if (p.gone || p.act === 'held' || p.act === 'drop' || p.act === 'leave' || p.act === 'enter' || p.act === 'hopoff' || this.napping || this.inBasket(p)) continue;
      if (this.time < p.fedUntil || p.act === 'notice' || p.act === 'seek' || p.act === 'eat' || p.act === 'queue') continue;
      if (!this.roomAtFood()) break;
      this.diners++;
      this.leaveSeat(p);
      const d = Math.hypot(p.x - mx, p.z - mz);
      const asleep = p.act === 'sleep';
      const delay = 0.08 + d * 0.05 + this.random() * 0.25 + (asleep ? this.random() : 0);
      if (asleep && p.mood !== 'hungry' && this.random() < 0.5) continue;
      // right beside it when it lands: a start, straight up on four stiff legs
      this.setAct(p, 'notice', !asleep && !this.calm && d < r + this.kh && this.random() < 0.4 ? 'startle' : 'look_up', delay + 0.3);
      p.eyes = 4;
      p.lookX = mx;
      p.lookZ = mz;
    }
    return true;
  }

  /** A snack crumbles away (too many on the table). */
  private removeSnack(id: number): void {
    const cells: number[] = [];
    for (let i = 0; i < this.grid.length; i++) {
      if (this.owner[i] !== id || !this.grid[i]) continue;
      this.grid[i] = '';
      this.owner[i] = 0;
      this.claim[i] = 0;
      cells.push(i);
    }
    this.snacks.delete(id);
    if (cells.length) this.events.push({ type: 'crumble', cells });
    this.gridVersion++;
    this.outsideStale = true;
    for (const p of this.kittens) if (p.block >= 0 && !this.grid[p.block]) this.decide(p);
  }

  /** Everything off the table (the room closes or the player clears it). */
  clearSnacks(): void {
    for (const id of [...this.snacks.keys()]) this.removeSnack(id);
  }

  /** cells of open table connected to the room's edge (not a hole inside a snack); remade when blocks change */
  private outside = new Uint8Array(ROOM_W * ROOM_H);
  private outsideStale = true;
  private queueFill = new Int32Array(ROOM_W * ROOM_H);

  private flood(): void {
    this.outsideStale = false;
    const out = this.outside;
    out.fill(0);
    const q = this.queueFill;
    let head = 0;
    let tail = 0;
    const push = (i: number) => {
      if (out[i] || this.grid[i]) return;
      out[i] = 1;
      q[tail++] = i;
    };
    for (let x = 0; x < this.w; x++) {
      push(x);
      push((this.h - 1) * this.w + x);
    }
    for (let y = 0; y < this.h; y++) {
      push(y * this.w);
      push(y * this.w + this.w - 1);
    }
    while (head < tail) {
      const i = q[head++];
      const x = i % this.w;
      const y = (i - x) / this.w;
      if (x > 0) push(i - 1);
      if (x < this.w - 1) push(i + 1);
      if (y > 0) push(i - this.w);
      if (y < this.h - 1) push(i + this.w);
    }
  }

  /** The sides of block i a kitten can eat it from (empty, on the open table): a mask of directions 0..3. */
  private openSides(i: number): number {
    if (this.outsideStale) this.flood();
    const x = i % this.w;
    const y = Math.floor(i / this.w);
    const out = this.outside;
    let m = 0;
    if (y > 0 && out[i - this.w]) m |= 1;
    if (x < this.w - 1 && out[i + 1]) m |= 2;
    if (y < this.h - 1 && out[i + this.w]) m |= 4;
    if (x > 0 && out[i - 1]) m |= 8;
    return m;
  }

  /** Where a kitten stands to eat block i from its open side. */
  private standPoint(i: number, side: number, out: number[]): void {
    const x = this.cellX(i % this.w);
    const z = this.cellZ(Math.floor(i / this.w));
    const d = this.cell * 0.5 + 0.3 * this.kh;
    out[0] = x + (side === 1 ? d : side === 3 ? -d : 0);
    out[1] = z + (side === 2 ? d : side === 0 ? -d : 0);
  }

  /** The nearest free block a kitten at (x, z) can eat, of any snack; -1 none. Claims it. */
  private claimBlock(p: Pet): boolean {
    let best = -1;
    let bestD = Infinity;
    let bestSide = -1;
    const sp = this.pt;
    // look at the snacks nearest first: their blocks only
    for (const s of this.snacks.values()) {
      const ds = Math.hypot(p.x - s.x, p.z - s.z) - s.r;
      if (ds > bestD) continue;
      const cx0 = Math.max(0, Math.floor((s.x - s.r) / this.cell + (this.w - 1) / 2));
      const cx1 = Math.min(this.w - 1, Math.ceil((s.x + s.r) / this.cell + (this.w - 1) / 2));
      const cy0 = Math.max(0, Math.floor((s.z - s.r - this.cz) / this.cell + (this.h - 1) / 2));
      const cy1 = Math.min(this.h - 1, Math.ceil((s.z + s.r - this.cz) / this.cell + (this.h - 1) / 2));
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const i = cy * this.w + cx;
          if (!this.grid[i] || this.owner[i] !== s.id || (this.claim[i] && this.claim[i] !== p.id)) continue;
          const sides = this.openSides(i);
          if (!sides) continue;
          // the side nearest to it (the one toward the player a little before the others: faces are seen)
          for (let side = 0; side < 4; side++) {
            if (!(sides & (1 << side))) continue;
            this.standPoint(i, side, sp);
            const d = Math.hypot(sp[0] - p.x, sp[1] - p.z) + (side === 2 ? 0 : 0.1 * this.kh);
            if (d >= bestD || this.crowded(sp[0], sp[1], p.id)) continue;
            bestD = d;
            best = i;
            bestSide = side;
          }
        }
      }
    }
    if (best < 0) return false;
    if (p.block >= 0 && this.claim[p.block] === p.id) this.claim[p.block] = 0;
    this.claim[best] = p.id;
    p.block = best;
    this.standPoint(best, bestSide, sp);
    p.tx = sp[0];
    p.tz = sp[1];
    p.lookX = this.cellX(best % this.w);
    p.lookZ = this.cellZ(Math.floor(best / this.w));
    this.route(p);
    return true;
  }

  /** Nothing solid on the straight way from (x0, z0) to (x1, z1) (looked at every 0.4 cells). */
  private clear(x0: number, z0: number, x1: number, z1: number): boolean {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (this.cell * 0.4));
    for (let k = 1; k <= n; k++) if (this.solid(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n)) return false;
    return true;
  }

  private seen = new Int32Array(ROOM_W * ROOM_H);
  private seenMark = 0;
  private prevCell = new Int32Array(ROOM_W * ROOM_H);
  private bfsQueue = new Int32Array(ROOM_W * ROOM_H);

  /** p's way to its target round the food, along free cells (left empty when it can go straight, or there is none). */
  private route(p: Pet): void {
    p.route.length = 0;
    p.leg = 0;
    p.stall = 0;
    if (this.clear(p.x, p.z, p.tx, p.tz)) return;
    const W = this.w;
    const goal = this.cellAt(p.tx, p.tz);
    const from = this.cellAt(Math.max(this.minX, Math.min(this.maxX, p.x)), Math.max(this.minZ, Math.min(this.maxZ, p.z)));
    if (goal < 0 || from < 0 || goal === from) return;
    // breadth first from the goal, until it reaches the kitten; then the kitten follows the trail back
    const mark = ++this.seenMark;
    const q = this.bfsQueue;
    let head = 0;
    let tail = 0;
    this.seen[goal] = mark;
    this.prevCell[goal] = -1;
    q[tail++] = goal;
    while (head < tail && this.seen[from] !== mark) {
      const i = q[head++];
      const x = i % W;
      for (let k = 0; k < 4; k++) {
        const j = k === 0 ? (x > 0 ? i - 1 : -1) : k === 1 ? (x < W - 1 ? i + 1 : -1) : k === 2 ? i - W : i + W;
        if (j < 0 || j >= q.length || this.seen[j] === mark || (this.grid[j] !== '' && j !== from)) continue;
        this.seen[j] = mark;
        this.prevCell[j] = i;
        q[tail++] = j;
      }
    }
    if (this.seen[from] !== mark) return;
    for (let i = this.prevCell[from]; i >= 0 && i !== goal; i = this.prevCell[i]) p.route.push(i);
  }

  /** Another kitten eats from (x, z) already (two would stand in one another). */
  private crowded(x: number, z: number, self: number): boolean {
    // eaters and kittens on their way to eat, by where they stand to eat (not where they are now)
    const r = 0.82 * this.kh;
    for (const o of this.kittens) {
      if (o.id === self || (o.act !== 'eat' && o.act !== 'seek') || o.block < 0) continue;
      const dx = o.tx - x;
      const dz = o.tz - z;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  private pt = [0, 0];

  // ---- the crowd -------------------------------------------------------------------------------------

  /** How many kittens there are (not counting ones leaving). */
  get count(): number {
    let n = 0;
    for (const p of this.kittens) if (!p.gone && p.act !== 'leave') n++;
    return n;
  }

  /**
   * Brings the room to n kittens: new ones tumble in from the sides (`here`: they are in the room already, spread
   * out, as when it opens), the newest ones wave and trot off.
   */
  setCount(n: number, here = false): void {
    n = Math.max(1, Math.min(this.cap, Math.round(n)));
    let have = this.count;
    // the same kittens come back: one still trotting off turns round first (the lowest of the pool first)
    if (have < n) {
      const back = this.kittens.filter((p) => !p.gone && p.act === 'leave').sort((a, b) => rank(a) - rank(b));
      for (const p of back) {
        if (have >= n) break;
        // it turns round and runs back in, as a new one would
        this.setAct(p, 'enter', 'scamper', 6);
        p.speed = 4;
        this.freePoint(this.minX + 0.6 + this.random() * (this.maxX - this.minX - 1.2), this.minZ + 0.6 + this.random() * (this.maxZ - this.minZ - 1.2), p);
        have++;
      }
    }
    while (have < n) {
      const p = this.spawn();
      if (!p) break;
      if (here) this.placeInside(p);
      have++;
    }
    // the highest of the pool go, the friends last (one in a basket or in mid-hop only if there is no one else)
    if (have > n) {
      const by = this.kittens.filter((p) => !p.gone && p.act !== 'leave').sort((a, b) => rank(b) - rank(a));
      for (const any of [false, true]) {
        for (const p of by) {
          if (have <= n) break;
          if (p.act === 'leave' || (!any && this.aloft(p))) continue;
          this.leave(p);
          have--;
        }
      }
    }
  }

  /** In a basket, or in the air on a hop of its own (it is not to be dropped to the table at once). */
  private aloft(p: Pet): boolean {
    return this.inBasket(p) || p.act === 'naphop' || p.act === 'hopoff';
  }

  /** Who lives here of the friends (places in FRIENDS): they are always among the room's kittens, before the pool's. */
  setFriends(list: readonly number[]): void {
    this.friends = list.filter((k) => Number.isInteger(k) && k >= 0 && k < FRIENDS.length);
  }

  private spawn(): Pet | null {
    let slot = 0;
    const friend = this.friends.find((k) => !this.inRoom[POOL + k]);
    if (friend !== undefined) slot = POOL + friend;
    else {
      while (slot < POOL && this.inRoom[slot]) slot++;
      if (slot >= POOL) return null;
    }
    return this.make(slot);
  }

  private make(slot: number): Pet {
    this.inRoom[slot] = 1;
    const v = this.poolDress[slot];
    const f = slot >= POOL ? FRIENDS[slot - POOL] : null;
    const side = this.random() < 0.5 ? -1 : 1;
    const z = this.minZ + this.random() * (this.maxZ - this.minZ);
    const x = side * (this.maxX + 0.9);
    const p: Pet = {
      id: this.nextId++, slot, color: f ? FRIEND_COLOR + slot - POOL : this.colours[slot % this.colours.length], mood: f ? f.mood : '', x, z, y: 0, yaw: -side * Math.PI / 2,
      via: '', viaAt: 0, slide: 0, preX: x, preZ: z,
      act: 'enter', at: this.time, until: this.time + 6, tx: 0, tz: 0, speed: 4, dist: 0, clip: 'scamper', clipAt: this.time,
      eyes: -1, tummy: 0, bites: 0, fedUntil: 0, block: -1, partner: -1, lookX: 0, lookZ: 0, step: 0, heartAt: -10, bubble: -1, route: [], leg: 0, stall: 0, lastX: x, lastZ: z, stillX: x, stillZ: z, stillAt: 0, waitAt: 0, peekAt: 0, favSnack: -1, favAt: -10, fromClip: '', fromAt: 0, fadeAt: -10, fade: 0, face: NaN, dressAt: -10, dressWas: 0, dress: Math.min(DRESS_COUNT, v >> 3), tint: v & 7, name: this.poolName[slot], spot: -1, napBest: 0, hopX: 0, hopZ: 0, arc: 0, bowl: -1, basket: -1, seat: -1, fromX: 0, fromZ: 0, fromY: 0, gone: false,
    };
    this.freePoint(this.minX + 0.6 + this.random() * (this.maxX - this.minX - 1.2), this.minZ + 0.6 + this.random() * (this.maxZ - this.minZ - 1.2), p);
    this.kittens.push(p);
    if (this.kittens.length % 4 === 1) this.events.push({ type: 'sound', id: this.random() < 0.5 ? 'vox.chirp' : 'vox.mew.short' });
    return p;
  }

  /** Somewhere free on the table, a kitten's width from the others (as far as it goes), sitting or wandering. */
  private placeInside(p: Pet): void {
    const S = 0.85 * this.kh;
    let bx = 0;
    let bz = this.cz;
    let bd = -1;
    for (let k = 0; k < 24; k++) {
      const x = this.minX + 0.3 + this.random() * (this.maxX - this.minX - 0.6);
      const z = this.minZ + 0.3 + this.random() * (this.maxZ - this.minZ - 0.6);
      if (this.solid(x, z)) continue;
      let near = Infinity;
      for (const o of this.kittens) if (o !== p && !o.gone) near = Math.min(near, Math.hypot(o.x - x, o.z - z));
      if (near > bd) {
        bd = near;
        bx = x;
        bz = z;
      }
      if (near >= S * 1.6) break;
    }
    p.x = bx;
    p.z = bz;
    p.yaw = this.random() * TAU;
    p.until = this.time + this.random() * 2;
    this.setAct(p, 'rest', this.random() < 0.3 ? 'curl_sleep' : 'idle', this.random() * 2.5);
    // it was here already: lying or sitting there as the room opens
    if (p.via) p.until -= p.clipAt - this.time;
    p.via = '';
    p.clipAt = this.time;
    p.fade = 0;
  }

  // ---- someone at the door --------------------------------------------------------------------------------

  /** Friend k is at the door: a parcel stands at the front of the table, wobbling. False: no free spot, or one is there. */
  knock(k: number): boolean {
    if (this.door || !FRIENDS[k] || this.inRoom[POOL + k]) return false;
    const R = DOOR_R + this.cell * 0.3;
    for (let row = 0; row < 8; row++) {
      for (const side of [0, 1, -1, 2, -2, 3, -3]) {
        const x = side * 1.25;
        const z = this.maxZ - 1.5 - row * 0.9;
        if (Math.abs(x) + R > this.maxX || z - R < this.minZ) continue;
        const cells: number[] = [];
        let free = !this.walled(x, z);
        for (let i = 0; i < this.grid.length && free; i++) {
          if (Math.abs(this.cellX(i % this.w) - x) > R || Math.abs(this.cellZ(Math.floor(i / this.w)) - z) > R) continue;
          if (this.grid[i]) free = false;
          cells.push(i);
        }
        if (!free) continue;
        for (const i of cells) this.grid[i] = '#';
        this.door = { k, x, z, at: this.time, openAt: Infinity, out: false, cells };
        this.gridVersion++;
        this.outsideStale = true;
        for (const p of this.kittens) if (this.underfoot(p)) this.hopOff(p);
        this.events.push({ type: 'door', x, z, what: 'knock', k });
        return true;
      }
    }
    return false;
  }

  /** The parcel is tapped (or opens by itself): the lid goes, and out it leaps. False: nobody there, or open already. */
  openDoor(): boolean {
    const d = this.door;
    if (!d || d.openAt < Infinity) return false;
    d.openAt = this.time;
    this.events.push({ type: 'door', x: d.x, z: d.z, what: 'open', k: d.k });
    return true;
  }

  private stepDoor(): void {
    const d = this.door;
    if (!d) return;
    const u = this.time - d.openAt;
    if (!d.out && u >= DOOR_LEAP) {
      d.out = true;
      if (!this.friends.includes(d.k)) this.friends.push(d.k);
      const p = this.make(POOL + d.k);
      p.x = p.lastX = p.stillX = p.fromX = d.x;
      p.z = p.lastZ = p.stillZ = p.fromZ = d.z;
      p.y = p.fromY = 0.15;
      p.yaw = 0;
      p.arc = 1.5 * this.kh;
      // a leap to the side with more room, toward the player
      this.freePoint(d.x + (d.x > 0.4 ? -1 : 1) * (DOOR_R + 0.75 * this.kh), d.z + 0.5 * this.kh, p);
      this.setAct(p, 'hopout', 'hop_in', 0.5);
      p.via = '';
      p.clipAt = this.time;
      p.eyes = 1;
      p.step = NEWCOMER;
    }
    if (u >= DOOR_GONE) this.clearDoor();
  }

  /** The parcel is gone (empty, or the player leaves the room: whoever is still in it knocks again next time). */
  clearDoor(): void {
    const d = this.door;
    if (!d) return;
    for (const i of d.cells) if (this.grid[i] === '#') this.grid[i] = '';
    this.door = null;
    this.gridVersion++;
    this.outsideStale = true;
  }

  private leave(p: Pet): void {
    const y0 = p.y;
    this.release(p);
    p.y = y0;
    this.setAct(p, 'leave', 'hop_joy', 20);
    p.tx = p.x < 0 ? this.minX - 1.5 : this.maxX + 1.5;
    p.tz = p.z;
    p.speed = 4;
  }

  // ---- touch -----------------------------------------------------------------------------------------

  /** The kitten nearest (x, z) within reach r, or null. */
  pick(x: number, z: number, r = 0.5): Pet | null {
    let best: Pet | null = null;
    let bd = r;
    for (const p of this.kittens) {
      if (p.gone || p.act === 'leave') continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  /**
   * Dress-up: p puts on kind (1..4, tint 0..5); the same kind again takes it off (unless `on`: a drag over many only
   * puts on). It is delighted: a hop and a heart (asleep, eating or carried: it just wears it).
   */
  dress(p: Pet, kind: number, tint: number, on = false): boolean {
    if (p.gone || p.act === 'leave' || p.act === 'enter') return false;
    if (p.dress === kind && (on || kind === 0)) return false;
    p.dressWas = p.dress;
    p.dressAt = this.time;
    p.dress = p.dress === kind ? 0 : kind;
    if (p.dress) p.tint = tint; // one taken off shrinks away in its own colour
    this.poolDress[p.slot] = p.dress * 8 + p.tint;
    this.events.push({ type: 'dress', x: p.x, z: p.z, kind: p.dress });
    if (p.act === 'nap' || p.act === 'napgo' || p.act === 'sleep' || p.act === 'held' || p.act === 'drop' || p.act === 'eat' || p.act === 'drink' || this.aloft(p)) return true;
    this.release(p);
    this.setAct(p, 'hop', 'hop_joy', 0.9);
    p.eyes = 1;
    if (p.dress) this.heart(p, false);
    return true;
  }

  /** A name for p ('' takes it away): it looks up, happy, and a heart floats up. */
  rename(p: Pet, name: string): void {
    p.name = name.slice(0, 12);
    this.poolName[p.slot] = p.name;
    if (!name || p.act === 'nap' || p.act === 'napgo' || p.act === 'sleep' || p.act === 'held' || p.act === 'drop' || p.act === 'eat' || p.act === 'drink' || this.inBasket(p)) return;
    this.release(p);
    this.setAct(p, 'hop', 'hop_joy', 0.9);
    p.eyes = 1;
    this.heart(p, true);
    this.events.push({ type: 'sound', id: 'vox.trill' });
  }

  /**
   * The pool's names (kitten k of the pool at k, in the room or not; up to the last one named), for the save; and back
   * (the kittens in the room take theirs at once). An older save listed the kittens in the room in order: the same.
   */
  naming(): string[] {
    // (a friend under its own name needs no saying)
    const out = this.poolName.map((n, k) => (k >= POOL && n === FRIENDS[k - POOL].name ? '' : n));
    let last = SLOTS - 1;
    while (last >= 0 && !out[last]) last--;
    return out.slice(0, last + 1);
  }
  namesFrom(list: readonly string[]): void {
    for (let k = 0; k < SLOTS && k < list.length; k++) {
      const n = typeof list[k] === 'string' ? list[k].slice(0, 12) : '';
      this.poolName[k] = n || (k >= POOL ? FRIENDS[k - POOL].name : '');
    }
    for (const p of this.kittens) p.name = this.poolName[p.slot];
  }

  /** What each kitten of the pool wears (kind * 8 + tint; up to the last one dressed), for the save; and back. */
  wardrobe(): number[] {
    let last = SLOTS - 1;
    while (last >= 0 && !this.poolDress[last]) last--;
    return Array.from(this.poolDress.subarray(0, last + 1));
  }
  dressFrom(list: readonly number[]): void {
    for (let k = 0; k < SLOTS && k < list.length; k++) {
      const v = list[k] | 0;
      this.poolDress[k] = Math.max(0, Math.min(DRESS_COUNT, v >> 3)) * 8 + (v & 7);
    }
    for (const p of this.kittens) {
      p.dress = this.poolDress[p.slot] >> 3;
      p.tint = this.poolDress[p.slot] & 7;
    }
  }

  /** The baskets and bowls, for the save (x, z and id each, so each keeps its colour); and back, quietly, bowls full. */
  things(): { baskets: number[]; boxes: number[]; bowls: number[]; music: number[] } {
    const r = (v: number) => Math.round(v * 100) / 100;
    return {
      baskets: this.baskets.filter((b) => !b.box).flatMap((b) => [r(b.x), r(b.z), b.id]),
      boxes: this.baskets.filter((b) => b.box).flatMap((b) => [r(b.x), r(b.z), b.id]),
      bowls: this.bowls.flatMap((w) => [r(w.x), r(w.z), w.id]),
      music: this.music ? [r(this.music.x), r(this.music.z)] : [],
    };
  }
  thingsFrom(saved: unknown): void {
    if (!saved || typeof saved !== 'object') return;
    const s = saved as { baskets?: unknown; boxes?: unknown; bowls?: unknown; music?: unknown };
    const ok = (a: unknown): number[] => (Array.isArray(a) && a.every((v) => Number.isFinite(v)) ? a.slice(0, 9) : []);
    const b = ok(s.baskets);
    const x = ok(s.boxes);
    const w = ok(s.bowls);
    const m = ok(s.music);
    const quiet = this.events.length;
    for (const [list, box] of [[b, false], [x, true]] as const) {
      for (let i = 0; i + 2 < list.length; i += 3) {
        this.nextBasket = Math.max(1, list[i + 2] | 0);
        if (this.toggleBasket(list[i], list[i + 1], box) === 'placed') this.baskets[this.baskets.length - 1].at = -10;
      }
    }
    if (m.length >= 2 && this.toggleMusic(m[0], m[1], false) === 'placed' && this.music) this.music.at = -10;
    for (let i = 0; i + 2 < w.length; i += 3) {
      this.nextBowl = Math.max(1, w[i + 2] | 0);
      if (this.toggleBowl(w[i], w[i + 1]) === 'placed') this.bowls[this.bowls.length - 1].at = -10;
    }
    this.nextBasket = Math.max(1, ...this.baskets.map((x) => x.id + 1));
    this.nextBowl = Math.max(1, ...this.bowls.map((x) => x.id + 1));
    this.events.length = quiet; // they were there already: no landing
  }

  /** The worlds' sets complete: their basket colours and bowl glazes join the rotation (for the next ones put down). */
  setColours(baskets: number[], bowls: number[]): void {
    this.basketColours = [...BASKET_COLOURS, ...baskets];
    this.bowlColours = [0, 1, 2, 3, ...bowls];
  }

  /** The snack p loves (an index into main.ts FAVS; -1: none), fixed by its place in the pool. */
  favourite(p: Pet): number {
    return this.favCount ? (p.slot * 7 + 3) % this.favCount : -1;
  }

  /** A handful of treats scattered round (x, z): single nibbles in caramel and pink, kittens dash for them. */
  scatterTreats(x: number, z: number): boolean {
    const n = 11;
    const rows: string[][] = Array.from({ length: n }, () => new Array<string>(n).fill('.'));
    let put = 0;
    for (let k = 0; k < 60 && put < 12; k++) {
      const cx = Math.floor(this.random() * n);
      const cy = Math.floor(this.random() * n);
      // two cells apart at least: every treat is a nibble of its own
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (rows[cy + dy]?.[cx + dx] && rows[cy + dy][cx + dx] !== '.') near = true;
      if (near) continue;
      rows[cy][cx] = 'CCPO'[Math.floor(this.random() * 4)];
      put++;
    }
    if (!this.dropSnack(rows.map((r) => r.join('')), { C: 'crust', P: 'candy', O: 'candy' }, x, z)) return false;
    const s = this.snacks.get(this.nextSnack - 1);
    if (s) s.treat = true;
    return true;
  }

  // ---- the music box ---------------------------------------------------------------------------------------

  /** Is the lullaby playing? */
  get musicOn(): boolean {
    return !!this.music && this.time - this.music.playAt < LULLABY;
  }

  /**
   * The music box: put down where tapped, it plays (one box: tapped elsewhere, it moves there); a tap on it while it
   * plays puts it away (owner, 2026-11-29: "I can't seem to get rid of the music box"); a tap on it once it has run
   * down winds it again. Off food and baskets. `wind` false: put down quietly (a saved room coming back).
   */
  toggleMusic(x: number, z: number, wind = true): 'placed' | 'on' | 'removed' | false {
    const m = this.music;
    if (m && Math.hypot(m.x - x, m.z - z) < MUSIC_R + 0.25) {
      if (this.musicOn) {
        // put away: its cells are floor again, and its listeners wander off one by one
        for (const i of m.cells) if (this.grid[i] === '#') this.grid[i] = '';
        this.music = null;
        this.gridVersion++;
        this.outsideStale = true;
        for (const p of this.kittens) if (p.act === 'listen') p.until = Math.min(p.until, this.time + 0.3 + this.random() * 0.9);
        this.events.push({ type: 'music', x: m.x, z: m.z, what: 'removed' });
        return 'removed';
      }
      m.playAt = this.time;
      this.musicAt = this.time;
      this.events.push({ type: 'music', x: m.x, z: m.z, what: 'on' });
      return 'on';
    }
    x = Math.max(this.minX + MUSIC_R, Math.min(this.maxX - MUSIC_R, x));
    z = Math.max(this.minZ + MUSIC_R, Math.min(this.maxZ - MUSIC_R, z));
    const cells: number[] = [];
    const R = MUSIC_R - this.cell * 0.2;
    for (let i = 0; i < this.grid.length; i++) {
      const cx = this.cellX(i % this.w);
      const cz = this.cellZ(Math.floor(i / this.w));
      if (Math.abs(cx - x) > R || Math.abs(cz - z) > R || Math.hypot(cx - x, cz - z) > R) continue;
      if (this.grid[i] && !(m && m.cells.includes(i))) return false; // on food or a basket
      cells.push(i);
    }
    if (m) {
      for (const i of m.cells) if (this.grid[i] === '#') this.grid[i] = '';
      if (this.musicOn) this.events.push({ type: 'music', x: m.x, z: m.z, what: 'off' });
    }
    for (const i of cells) this.grid[i] = '#';
    this.music = { x, z, at: this.time, playAt: -Infinity, cells };
    this.gridVersion++;
    this.outsideStale = true;
    for (const p of this.kittens) if (this.underfoot(p)) this.hopOff(p);
    this.events.push({ type: 'music', x, z, what: 'placed' });
    if (wind) {
      this.music.playAt = this.time;
      this.musicAt = this.time;
      this.events.push({ type: 'music', x, z, what: 'on' });
    }
    return 'placed';
  }

  /**
   * While the lullaby plays, every half second one idle kitten near by comes over to listen: it faces the music box
   * and sways (the stage), kneads, or dozes off. It ran down: a click.
   */
  private stepMusic(): void {
    const m = this.music;
    if (!m || m.playAt === -Infinity) return;
    if (!this.musicOn) {
      m.playAt = -Infinity;
      this.events.push({ type: 'music', x: m.x, z: m.z, what: 'off' });
      return;
    }
    if (this.time - this.musicAt < 0.5) return;
    this.musicAt = this.time;
    for (const p of this.kittens) {
      if (p.gone || !this.idle(p) || p.act === 'listen') continue;
      const d = Math.hypot(p.x - m.x, p.z - m.z);
      if (d > MUSIC_HEARD || d < MUSIC_R + 0.2) continue;
      const k = this.random();
      const clip = k < 0.45 ? 'idle' : k < 0.75 ? 'peek_knead' : 'doze';
      this.setAct(p, 'listen', clip, 4 + this.random() * 5);
      p.face = Math.atan2(m.x - p.x, m.z - p.z);
      p.eyes = clip === 'doze' ? 2 : 1;
      if (clip !== 'doze' && this.random() < 0.3) this.heart(p, false);
      return;
    }
  }

  // ---- baskets -----------------------------------------------------------------------------------------

  /**
   * A basket (or a cardboard box) where tapped (at most three of them: the oldest goes); a tap on one takes it away.
   * Off food only.
   */
  toggleBasket(x: number, z: number, box = false): 'placed' | 'removed' | false {
    for (const b of this.baskets) {
      if (Math.hypot(b.x - x, b.z - z) < BASKET_R) {
        this.removeBasket(b);
        return 'removed';
      }
    }
    x = Math.max(this.minX + BASKET_R * 0.7, Math.min(this.maxX - BASKET_R * 0.7, x));
    z = Math.max(this.minZ + BASKET_R * 0.7, Math.min(this.maxZ - BASKET_R * 0.7, z));
    const cells: number[] = [];
    const R = BASKET_R - this.cell * 0.25;
    for (let i = 0; i < this.grid.length; i++) {
      const cx = this.cellX(i % this.w);
      const cz = this.cellZ(Math.floor(i / this.w));
      // a basket is round; a box is square (its corners are table it stands on too)
      if (Math.abs(cx - x) > R || Math.abs(cz - z) > R || (!box && Math.hypot(cx - x, cz - z) > R)) continue;
      if (this.grid[i] && this.grid[i] !== '#') return false; // on food
      cells.push(i);
    }
    // never over a milk bowl or the music box (their cells are '#' too: taking the basket away would clear them)
    for (const w of this.bowls) if (Math.hypot(w.x - x, w.z - z) < BASKET_R + BOWL_R) return false;
    if (this.door && Math.hypot(this.door.x - x, this.door.z - z) < BASKET_R + DOOR_R * Math.SQRT2 + this.cell) return false;
    if (this.music && Math.hypot(this.music.x - x, this.music.z - z) < BASKET_R + MUSIC_R) return false;
    // on another basket: that one goes first (a basket moved by tapping beside it)
    for (const o of this.baskets.slice()) if (Math.hypot(o.x - x, o.z - z) < BASKET_R * 2) this.removeBasket(o);
    if (this.baskets.length >= 3) this.removeBasket(this.baskets[0]);
    for (const i of cells) this.grid[i] = '#';
    const id = this.nextBasket++;
    this.baskets.push({ id, box, x, z, color: this.basketColours[id % this.basketColours.length], at: this.time, bumpAt: -10, seats: new Array<number>(box ? BOX_SEATS : BASKET_SEATS).fill(-1), cells });
    this.gridVersion++;
    this.outsideStale = true;
    for (const p of this.kittens) if (this.underfoot(p)) this.hopOff(p);
    this.events.push({ type: 'basket', x, z, on: true });
    return 'placed';
  }

  private removeBasket(b: RoomBasket): void {
    for (const id of b.seats) {
      const p = id >= 0 ? this.byId(id) : null;
      if (!p) continue;
      if (p.act === 'tobasket') {
        this.leaveSeat(p);
        this.decide(p);
      } else this.hopOut(p);
    }
    for (const i of b.cells) if (this.grid[i] === '#') this.grid[i] = '';
    this.baskets.splice(this.baskets.indexOf(b), 1);
    this.gridVersion++;
    this.outsideStale = true;
    this.events.push({ type: 'basket', x: b.x, z: b.z, on: false });
  }

  /** A bowl of milk where tapped (at most three: the oldest goes); on an empty bowl a refill, on a full one it goes. */
  toggleBowl(x: number, z: number): 'placed' | 'removed' | 'refilled' | false {
    for (const b of this.bowls) {
      if (Math.hypot(b.x - x, b.z - z) >= BOWL_R + 0.12) continue;
      if (b.milk < 0.05) {
        b.milk = 1;
        b.at = this.time;
        this.events.push({ type: 'bowl', x: b.x, z: b.z, on: true, refill: true });
        return 'refilled';
      }
      this.removeBowl(b);
      return 'removed';
    }
    x = Math.max(this.minX + BOWL_R, Math.min(this.maxX - BOWL_R, x));
    z = Math.max(this.minZ + BOWL_R, Math.min(this.maxZ - BOWL_R, z));
    const cells: number[] = [];
    const R = BOWL_R - this.cell * 0.2;
    for (let i = 0; i < this.grid.length; i++) {
      const cx = this.cellX(i % this.w);
      const cz = this.cellZ(Math.floor(i / this.w));
      if (Math.abs(cx - x) > R || Math.abs(cz - z) > R || Math.hypot(cx - x, cz - z) > R) continue;
      if (this.grid[i]) return false; // on food or a basket
      cells.push(i);
    }
    if (this.bowls.length >= 3) this.removeBowl(this.bowls[0]);
    for (const i of cells) this.grid[i] = '#';
    const id = this.nextBowl++;
    this.bowls.push({ id, x, z, color: this.bowlColours[id % this.bowlColours.length], milk: 1, at: this.time, seats: new Array<number>(BOWL_SEATS).fill(-1), cells });
    this.gridVersion++;
    this.outsideStale = true;
    for (const p of this.kittens) if (this.underfoot(p)) this.hopOff(p);
    this.events.push({ type: 'bowl', x, z, on: true, refill: false });
    return 'placed';
  }

  private removeBowl(b: RoomBowl): void {
    for (const id of b.seats) {
      const p = id >= 0 ? this.byId(id) : null;
      if (!p) continue;
      this.leaveSeat(p);
      this.decide(p);
    }
    for (const i of b.cells) if (this.grid[i] === '#') this.grid[i] = '';
    this.bowls.splice(this.bowls.indexOf(b), 1);
    this.gridVersion++;
    this.outsideStale = true;
    this.events.push({ type: 'bowl', x: b.x, z: b.z, on: false, refill: false });
  }

  private bowlById(id: number): RoomBowl | null {
    for (const b of this.bowls) if (b.id === id) return b;
    return null;
  }

  /** Where a kitten stands to drink at place i of a bowl: round its rim, facing the milk. */
  private bowlSeat(b: RoomBowl, i: number, out: number[]): void {
    const a = (i / BOWL_SEATS) * TAU + Math.PI / 2;
    const d = BOWL_R + 0.34 * this.kh;
    out[0] = b.x + Math.cos(a) * d;
    out[1] = b.z + Math.sin(a) * d;
  }

  /** The nearest bowl within r with milk in it and a free place. */
  private nearBowl(p: Pet, r: number): RoomBowl | null {
    let best: RoomBowl | null = null;
    let bd = r;
    for (const b of this.bowls) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < bd && b.milk > 0.05 && b.seats.includes(-1)) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  private basketById(id: number): RoomBasket | null {
    for (const b of this.baskets) if (b.id === id) return b;
    return null;
  }

  /** In a basket, or hopping in or out of one. */
  private inBasket(p: Pet): boolean {
    return p.act === 'inbasket' || p.act === 'hopin' || p.act === 'hopout';
  }

  /** Seat i of a basket: a ring round the middle, as in a level's basket (layout.ts basketSeat); in a box, two by two. */
  private seatAt(b: RoomBasket, i: number, out: number[]): void {
    if (b.box) {
      out[0] = b.x + (i % 2 ? 0.36 : -0.36);
      out[1] = b.z + (i < 2 ? -0.34 : 0.34);
      return;
    }
    const a = (i / BASKET_SEATS) * TAU + Math.PI / 2 + Math.PI / BASKET_SEATS;
    out[0] = b.x + Math.cos(a) * 0.42;
    out[1] = b.z + Math.sin(a) * 0.42 * 0.8;
  }

  /**
   * Where a kitten jumps into box b's seat s from, and out to: just off the corner of that seat's quarter, outside the
   * box's square (its flaps lean out over the sides, not the corners).
   */
  private boxCorner(b: RoomBasket, s: number, out: number[]): void {
    this.seatAt(b, s, out);
    const c = BASKET_R + this.cell * 0.25 + 0.3 * this.kh;
    out[0] = b.x + Math.sign(out[0] - b.x) * c;
    out[1] = b.z + Math.sign(out[1] - b.z) * c;
  }

  private leaveSeat(p: Pet): void {
    if (p.bowl >= 0) {
      const w = this.bowlById(p.bowl);
      if (w && p.seat >= 0 && w.seats[p.seat] === p.id) w.seats[p.seat] = -1;
      p.bowl = -1;
      p.seat = -1;
    }
    if (p.basket < 0) return;
    const b = this.basketById(p.basket);
    if (b && p.seat >= 0 && b.seats[p.seat] === p.id) b.seats[p.seat] = -1;
    p.basket = -1;
    p.seat = -1;
  }

  /** Into seat s of basket b with a hop (from the table, or from the hand). */
  private hopIn(p: Pet, b: RoomBasket, s: number): void {
    this.leaveSeat(p);
    b.seats[s] = p.id;
    p.basket = b.id;
    p.seat = s;
    this.seatAt(b, s, this.pt);
    p.fromX = p.x;
    p.fromZ = p.z;
    p.fromY = p.y;
    p.tx = this.pt[0];
    p.tz = this.pt[1];
    p.arc = b.box ? Math.max(0.55 * this.kh, BOX_ARC) : 0.55 * this.kh;
    this.setAct(p, 'hopin', 'hop_in', 0.5);
    this.events.push({ type: 'sound', id: 'sfx.pounce' });
  }

  /** Out over the rim, away from the basket's middle. */
  private hopOut(p: Pet): void {
    const b = this.basketById(p.basket);
    const a = b ? Math.atan2(p.z - b.z, p.x - b.x) : this.random() * TAU;
    const r = BASKET_R + 0.35 * this.kh;
    let ox = (b ? b.x : p.x) + Math.cos(a) * r;
    let oz = (b ? b.z : p.z) + Math.sin(a) * r;
    // out of a box over its seat's corner, as it went in
    if (b?.box && p.seat >= 0) {
      this.boxCorner(b, p.seat, this.pt);
      ox = this.pt[0];
      oz = this.pt[1];
    }
    p.arc = b?.box ? Math.max(0.55 * this.kh, BOX_ARC) : 0.55 * this.kh;
    this.leaveSeat(p);
    p.fromX = p.x;
    p.fromZ = p.z;
    p.fromY = p.y;
    this.freePoint(ox, oz, p);
    this.setAct(p, 'hopout', 'hop_in', 0.5);
    p.eyes = -1;
    this.events.push({ type: 'sound', id: 'sfx.basket.leave' });
  }

  /** A kitten on its way past box b (within 2.2, on the move, not boxed): someone to pounce at. */
  private goingBy(b: RoomBasket): Pet | null {
    for (const q of this.kittens) {
      if (q.gone || (q.act !== 'wander' && q.act !== 'enter' && q.act !== 'seek' && q.act !== 'chase')) continue;
      const d = Math.hypot(q.x - b.x, q.z - b.z);
      if (d > BASKET_R + 0.25 && d < 2.2) return q;
    }
    return null;
  }

  /** Out of the box in one pounce at q (a little short of it); q jumps, wide-eyed, and a heart. */
  private pounceOut(p: Pet, q: Pet): void {
    const b = this.basketById(p.basket);
    this.leaveSeat(p);
    p.fromX = p.x;
    p.fromZ = p.z;
    p.fromY = p.y;
    const a = Math.atan2(q.z - p.z, q.x - p.x);
    const d = Math.max(BASKET_R + 0.3 * this.kh - (b ? Math.hypot(p.x - b.x, p.z - b.z) : 0), Math.hypot(q.x - p.x, q.z - p.z) - 0.55 * this.kh);
    this.freePoint(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, p);
    this.setAct(p, 'hopout', 'pounce', 0.5);
    p.eyes = 4;
    this.release(q);
    this.setAct(q, 'hop', 'startle', 1.3);
    q.eyes = 4;
    this.heart(q, false);
    this.events.push({ type: 'sound', id: 'sfx.pounce' }, { type: 'sound', id: 'vox.chirp', delay: 0.15 });
  }

  /** The nearest basket within r with a free seat. */
  private nearBasket(p: Pet, r: number): RoomBasket | null {
    let best: RoomBasket | null = null;
    let bd = r;
    for (const b of this.baskets) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < bd && b.seats.includes(-1)) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  /** A pet: it purrs; the kittens near by come for theirs. */
  pet(p: Pet): void {
    if (p.act === 'held' || p.act === 'drop' || p.act === 'hopin' || p.act === 'hopout' || p.act === 'naphop' || p.act === 'hopoff') return;
    if (p.act === 'inbasket') {
      // a pet in the basket: a sleepy purr where it lies
      this.heart(p, false);
      p.eyes = 1;
      this.events.push({ type: 'sound', id: 'vox.purr' });
      return;
    }
    const was = p.act;
    this.release(p);
    if (this.napping && was === 'nap') {
      // a sleepy purr where it lies
      this.heart(p, false);
      p.until = this.time + 3;
      return;
    }
    this.setAct(p, 'pet', 'pet', p.mood === 'cuddly' ? 3.2 : 1.6);
    p.eyes = 1;
    this.heart(p, true);
    this.events.push({ type: 'sound', id: 'vox.purr' }, { type: 'buzz', ms: 12 });
    let n = 0;
    for (const q of this.near(p.x, p.z, 2.6)) {
      const o = this.kittens[q];
      if (o === p || n >= 6 || !this.idle(o)) continue;
      n++;
      const a = Math.atan2(o.z - p.z, o.x - p.x);
      this.freePoint(p.x + Math.cos(a) * 0.75 * this.kh, p.z + Math.sin(a) * 0.75 * this.kh, o);
      this.setAct(o, 'want', 'scamper', 4 + this.random() * 2);
      o.speed = TROT;
      o.lookX = p.x;
      o.lookZ = p.z;
    }
  }

  /** The finger strokes over (x, z): kittens under it purr, hearts trail. */
  stroke(x: number, z: number): void {
    for (const q of this.near(x, z, 0.45)) {
      const p = this.kittens[q];
      if (p.act === 'held' || p.act === 'drop' || p.act === 'leave' || p.act === 'enter') continue;
      if (p.act !== 'pet' && p.act !== 'nap') {
        this.release(p);
        this.setAct(p, 'pet', 'pet', 1.0);
        p.eyes = 1;
      } else p.until = Math.max(p.until, this.time + 0.8);
      if (this.time - p.heartAt > 0.35) {
        this.heart(p, false);
        this.events.push({ type: 'buzz', ms: 6 });
        if (this.random() < 0.25) this.events.push({ type: 'sound', id: 'vox.purr' });
      }
    }
  }

  /** Tap on the floor with the hand: "here, kitty kitty". The kittens near by trot over and sit looking up. */
  call(x: number, z: number): void {
    let n = 0;
    const list = this.near(x, z, 4).map((q) => this.kittens[q]).filter((o) => this.idle(o) || o.act === 'sleep');
    list.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    for (const o of list) {
      if (n >= 16) break;
      if (o.act === 'sleep' && this.random() < 0.6) continue;
      n++;
      const a = this.random() * TAU;
      const r = (0.6 + Math.sqrt(n) * 0.32) * this.kh;
      this.freePoint(x + Math.cos(a) * r, z + Math.sin(a) * r, o);
      this.setAct(o, 'want', 'scamper', 4 + this.random() * 3);
      o.speed = TROT + 1;
      o.lookX = x;
      o.lookZ = z;
    }
    if (n) this.events.push({ type: 'sound', id: 'vox.chirp' });
  }

  /** A double tap: a happy hop; a third: zoomies round the table. */
  hop(p: Pet, zoomies: boolean): void {
    if (p.act === 'held' || p.act === 'drop' || p.act === 'hopin' || p.act === 'hopout' || p.act === 'naphop' || p.act === 'hopoff') return;
    if (p.act === 'inbasket') {
      // up and out it hops
      this.hopOut(p);
      return;
    }
    this.release(p);
    if (zoomies && !this.calm) {
      this.setAct(p, 'zoom', 'zoomies', 2.6);
      p.speed = ZOOM;
      this.zoomTarget(p);
      this.events.push({ type: 'sound', id: 'vox.trill' });
    } else {
      this.setAct(p, 'hop', 'hop_joy', 1.0);
      p.eyes = 1;
      this.events.push({ type: 'sound', id: 'vox.chirp' }, { type: 'buzz', ms: 10 });
    }
  }

  /** Picked up (a long press): it dangles from the finger. */
  lift(p: Pet): void {
    if (p.act === 'hopin' || p.act === 'hopout') return;
    this.release(p);
    this.setAct(p, 'held', 'dangle', 1e9);
    p.eyes = 4;
    this.events.push({ type: 'sound', id: 'vox.squeak' }, { type: 'buzz', ms: 18 });
  }

  /** The finger carries the held kitten to (x, z). */
  carry(p: Pet, x: number, z: number): void {
    if (p.act !== 'held') return;
    const nx = Math.max(this.minX, Math.min(this.maxX, x));
    const nz = Math.max(this.minZ, Math.min(this.maxZ, z));
    const dx = nx - p.x;
    if (Math.abs(dx) > 1e-4) p.yaw = this.turnTo(p.yaw, dx > 0 ? Math.PI / 2 : -Math.PI / 2, 6, 1 / 60);
    p.x = nx;
    p.z = nz;
  }

  /** Let go: it drops, tumbles and shakes itself off. */
  letGo(p: Pet): void {
    if (p.act !== 'held') return;
    // over a basket with room: in it goes
    for (const b of this.baskets) {
      if (Math.hypot(b.x - p.x, b.z - p.z) > BASKET_R) continue;
      const s = b.seats.indexOf(-1);
      if (s >= 0) {
        this.hopIn(p, b, s);
        return;
      }
    }
    this.setAct(p, 'drop', 'dangle', 0.25);
    if (this.solid(p.x, p.z)) this.hopOff(p);
  }

  /** A few bubbles float up from (x, z) (at most 30 in the air). */
  blowBubbles(x: number, z: number): void {
    const n = 3 + Math.floor(this.random() * 3);
    let made = 0;
    for (let i = 0; i < n && this.bubbles.length < 30; i++) {
      const a = this.random() * TAU;
      const sp = 0.12 + this.random() * 0.3;
      this.bubbles.push({
        id: this.nextBubble++,
        x: Math.max(this.minX, Math.min(this.maxX, x + Math.cos(a) * 0.15)),
        z: Math.max(this.minZ, Math.min(this.maxZ, z + Math.sin(a) * 0.15)),
        // sized by the kittens: some float just out of reach for a while, then sink to them
        y: this.kh * 0.5,
        vx: Math.cos(a) * sp,
        vz: Math.sin(a) * sp,
        vy: (0.5 + this.random() * 0.45) * this.kh,
        r: (0.2 + this.random() * 0.16) * this.kh,
        until: this.time + 7 + this.random() * 4,
        at: this.time,
      });
      made++;
    }
    if (made) this.events.push({ type: 'sparkle', x, z });
  }

  private bubbleById(id: number): Bubble | null {
    for (const b of this.bubbles) if (b.id === id) return b;
    return null;
  }

  private popBubble(b: Bubble, batted: boolean): void {
    const i = this.bubbles.indexOf(b);
    if (i < 0) return;
    this.bubbles.splice(i, 1);
    this.events.push({ type: 'bubble', x: b.x, y: b.y, z: b.z, batted });
  }

  /** Bubbles rise, drift, wobble and slowly sink; one that touches the table or runs out of time pops. */
  private stepBubbles(dt: number): void {
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.vy = Math.max(-0.16, b.vy - 0.16 * dt);
      const f = Math.exp(-0.35 * dt);
      b.vx *= f;
      b.vz *= f;
      b.x += (b.vx + Math.sin(this.time * 1.7 + b.id) * 0.05) * dt;
      b.z += (b.vz + Math.cos(this.time * 1.3 + b.id * 2) * 0.05) * dt;
      b.y += b.vy * dt;
      if (b.x < this.minX || b.x > this.maxX) b.vx = -b.vx;
      if (b.z < this.minZ || b.z > this.maxZ) b.vz = -b.vz;
      b.x = Math.max(this.minX, Math.min(this.maxX, b.x));
      b.z = Math.max(this.minZ, Math.min(this.maxZ, b.z));
      if (b.y <= b.r * 0.6 || this.time >= b.until) this.popBubble(b, false);
    }
  }

  /**
   * The yarn ball rolls toward (x, z) (it appears there first, if there is none). The wind-up mouse (kind BALL_MOUSE)
   * appears and is wound, or is wound again and runs off toward the tap. One toy ball at a time: the other kind goes.
   */
  rollBall(x: number, z: number, kind = BALL_YARN): void {
    let b = this.ball;
    if (b && b.kind !== kind) {
      this.events.push({ type: 'sparkle', x: b.x, z: b.z });
      b = this.ball = null;
    }
    if (!b) {
      x = Math.max(this.minX, Math.min(this.maxX, x));
      z = Math.max(this.minZ, Math.min(this.maxZ, z));
      b = this.ball = { x, z, vx: 0, vz: 0, spin: 0, kind, wind: 0, head: this.random() * Math.PI * 2, turnAt: 0, batAt: -10, at: this.time };
      this.events.push({ type: 'sparkle', x, z }, { type: 'sound', id: 'sfx.treat' });
      if (kind === BALL_YARN) return;
    }
    if (kind === BALL_MOUSE) {
      if (Math.hypot(x - b.x, z - b.z) > 0.4) b.head = Math.atan2(z - b.z, x - b.x);
      b.wind = MOUSE_WIND;
      b.turnAt = this.time + 0.7;
      this.events.push({ type: 'wind', x: b.x, z: b.z });
      return;
    }
    const dx = x - b.x;
    const dz = z - b.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) return;
    const v = Math.min(7, 1.6 + d * 1.5);
    b.vx = (dx / d) * v;
    b.vz = (dz / d) * v;
    this.events.push({ type: 'sound', id: 'sfx.peek' });
  }

  /** The sparkle wand: a dot at (x, z) while the finger is down; null when it lifts. */
  setWand(x: number, z: number): void {
    this.wand = { x: Math.max(this.minX, Math.min(this.maxX, x)), z: Math.max(this.minZ, Math.min(this.maxZ, z)) };
  }
  endWand(): void {
    if (!this.wand) return;
    this.wand = null;
    for (const p of this.kittens) {
      if (p.act !== 'wand') continue;
      this.setAct(p, 'puzzled', 'look_up', 0.9 + this.random() * 0.6);
      p.eyes = 4;
    }
  }

  /** Nap time: everyone curls up in one pile in the middle; again, and they wake. */
  nap(on: boolean): void {
    if (on === this.napping) return;
    this.napping = on;
    if (!on) {
      for (const p of this.kittens) {
        if (p.gone || (p.act !== 'nap' && p.act !== 'napgo')) continue;
        // up, one by one, then a stretch or a last yawn
        this.setAct(p, 'wake', this.random() < 0.6 ? 'stretch' : 'yawn', 0.9 + this.random() * 0.8);
        p.eyes = 2;
      }
      return;
    }
    this.release(null);
    // spots of one round heap, the inner ones for the nearest kittens (they lie down first)
    const list = this.kittens.filter((p) => !p.gone && p.act !== 'leave' && p.act !== 'held' && !this.inBasket(p));
    // the middle of the table, or the open place furthest from every snack
    const R = 0.372 * this.kh * Math.sqrt(list.length + 0.35) + 0.5 * this.kh;
    let cx = 0;
    let cz = this.cz;
    let best = -Infinity;
    for (let k = 0; k < 49; k++) {
      const x = k === 0 ? 0 : this.minX + R + ((k % 7) / 6) * Math.max(0, this.maxX - this.minX - 2 * R);
      const z = k === 0 ? this.cz : this.minZ + R + (Math.floor(k / 7) / 6) * Math.max(0, this.maxZ - this.minZ - 2 * R);
      let clear = Infinity;
      for (const sn of this.snacks.values()) clear = Math.min(clear, Math.hypot(x - sn.x, z - sn.z) - sn.r - R);
      const score = Math.min(clear, 0) * 100 - Math.hypot(x, z - this.cz) * (clear >= 0 ? 1 : 0);
      if (score > best) {
        best = score;
        cx = x;
        cz = z;
      }
    }
    this.napX = cx;
    this.napZ = cz;
    this.napAt = this.time;
    // the heap's spots, inner ones first; a kitten claims one when it reaches the heap's edge (napWalk)
    const n = list.length;
    this.napSx = new Float64Array(n);
    this.napSz = new Float64Array(n);
    this.napTaken = new Uint8Array(n);
    this.napFirst = 0;
    for (let j = 0; j < n; j++) {
      const rho = 0.372 * this.kh * Math.sqrt(j + 0.35);
      this.napSx[j] = cx + Math.cos(j * 2.39996) * rho;
      this.napSz[j] = cz + Math.sin(j * 2.39996) * rho;
    }
    // the nearest first, each takes the free spot nearest to it (the heap covers much of the table: short walks, on
    // their own side)
    for (const p of list) {
      if (p.act === 'hopoff') {
        // in mid-hop off a snack: it joins the pile when it lands
        p.spot = -1;
        continue;
      }
      this.release(p);
      this.setAct(p, 'napgo', 'waddle', 30);
      p.speed = TROT;
      p.spot = -1;
      p.step = 0;
      p.eyes = 2;
      this.napClaim(p, this.time);
    }
    this.events.push({ type: 'sound', id: 'vox.yawn' });
  }

  /**
   * On the way to the nap pile: one that stops getting nearer its spot for 0.6 s hops over the others toward it (at
   * most two kitten heights a hop; a little overlap where it lands is fine), again until it is there.
   */
  private napWalk(p: Pet, t: number): void {
    if (p.spot === -1) this.napClaim(p, t);
    const d = Math.hypot(p.tx - p.x, p.tz - p.z);
    if (d < p.napBest - 0.05 * this.kh) {
      p.napBest = d;
      p.waitAt = t;
    } else if (t - p.waitAt > 0.6 && d > 0.2 * this.kh) {
      let len = Math.min(d, 2 * this.kh);
      // landing on food (a donut's ring round it): a longer hop, over to the far side
      while (len < Math.min(d, 3.5 * this.kh) && this.solid(p.x + ((p.tx - p.x) / d) * len, p.z + ((p.tz - p.z) / d) * len)) len += 0.25 * this.kh;
      p.fromX = p.x;
      p.fromZ = p.z;
      p.fromY = p.y;
      p.hopX = p.x + ((p.tx - p.x) / d) * len;
      p.hopZ = p.z + ((p.tz - p.z) / d) * len;
      // a hop lands on the table, never in food or a basket (then it walks on from where it is)
      if (this.solid(p.hopX, p.hopZ)) {
        p.waitAt = t;
        return;
      }
      const tx = p.tx;
      const tz = p.tz;
      this.setAct(p, 'naphop', 'hop_in', 0.3 + 0.12 * (len / this.kh));
      p.tx = tx;
      p.tz = tz;
      if (this.random() < 0.3) this.events.push({ type: 'sound', id: 'sfx.pounce' });
      return;
    }
    if (t - p.at > 30) {
      p.tx = p.x;
      p.tz = p.z;
      this.arrive(p);
    }
  }

  /** Asleep in the nap pile, or at its own spot settling in. */
  private settling(p: Pet): boolean {
    return p.act === 'nap' || (p.act === 'napgo' && p.spot !== -1 && Math.hypot(p.tx - p.x, p.tz - p.z) < 0.9 * this.kh);
  }


  private napClaim(p: Pet, t: number): void {
    let j = -1;
    let bd = Infinity;
    for (let k = 0; k < this.napTaken.length; k++) {
      if (this.napTaken[k]) continue;
      const d = (this.napSx[k] - p.x) ** 2 + (this.napSz[k] - p.z) ** 2;
      if (d < bd) {
        bd = d;
        j = k;
      }
    }
    if (j < 0) return;
    this.napTaken[j] = 1;
    p.spot = j;
    p.tx = this.napSx[j];
    p.tz = this.napSz[j];
    p.waitAt = t;
    p.napBest = Math.hypot(p.tx - p.x, p.tz - p.z);
    const th = Math.atan2(this.napSz[j] - this.napZ, this.napSx[j] - this.napX);
    p.lookX = Math.atan2(-Math.cos(th), -Math.sin(th)) + ((j % 2 ? 1 : -1) * Math.PI) / 2;
  }

  // ---- the step ----------------------------------------------------------------------------------------

  /** One step of dt seconds. */
  update(dt: number): void {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.digest += dt;
    if (this.digest >= 20) {
      this.digest = 0;
      for (const p of this.kittens) if (p.tummy > 0 && p.act !== 'eat') p.tummy--;
    }
    this.stepBall(dt);
    this.stepBubbles(dt);
    this.stepMusic();
    this.stepDoor();
    for (const p of this.kittens) if (poseStep(p, this.time)) this.viaOver(p);
    for (const p of this.kittens) {
      if (p.act !== 'drink') continue;
      const b = this.bowlById(p.bowl);
      if (b) b.milk = Math.max(0, b.milk - dt * 0.012);
    }
    this.countDiners();
    for (const p of this.kittens) if (!p.gone) this.think(p);
    for (const p of this.kittens) if (!p.gone) this.move(p, dt);
    // the gone ones leave the list (rarely; no allocation in a normal frame), then the buckets are made for the
    // separation and for the touches until the next step
    let gone = false;
    for (const p of this.kittens) {
      if (!p.gone) continue;
      gone = true;
      this.inRoom[p.slot] = 0;
    }
    if (gone) this.kittens = this.kittens.filter((p) => !p.gone);
    this.separate();
  }

  private stepBall(dt: number): void {
    const b = this.ball;
    if (!b) return;
    const running = b.kind === BALL_MOUSE && b.wind > 0;
    if (running) {
      // the wind-up mouse: a zigzag, away from the cloth's edge, slower as its spring runs down
      b.wind = Math.max(0, b.wind - dt);
      if (this.time >= b.turnAt) {
        b.head += (this.random() < 0.5 ? -1 : 1) * (0.45 + this.random() * 0.75);
        b.turnAt = this.time + 0.45 + this.random() * 0.8;
      }
      const m = 1.1;
      if (b.x < this.minX + m || b.x > this.maxX - m || b.z < this.minZ + m || b.z > this.maxZ - m) {
        const want = Math.atan2((this.minZ + this.maxZ) / 2 - b.z, (this.minX + this.maxX) / 2 - b.x);
        b.head += turn(b.head, want) * Math.min(1, dt * 5);
      }
      const sp = MOUSE_SPEED * Math.min(1, b.wind / 2.5) * (this.time - b.batAt < 0.35 ? 0 : 1);
      const k = Math.min(1, dt * 6);
      b.vx += (Math.cos(b.head) * sp - b.vx) * k;
      b.vz += (Math.sin(b.head) * sp - b.vz) * k;
      b.spin += dt * 12 * Math.min(1, b.wind / 2.5);
    } else {
      const f = Math.exp((b.kind === BALL_MOUSE ? -4 : -1.4) * dt);
      b.vx *= f;
      b.vz *= f;
    }
    let nx = b.x + b.vx * dt;
    let nz = b.z + b.vz * dt;
    if (nx < this.minX || nx > this.maxX) {
      b.vx = -b.vx * 0.7;
      nx = Math.max(this.minX, Math.min(this.maxX, nx));
    }
    if (nz < this.minZ || nz > this.maxZ) {
      b.vz = -b.vz * 0.7;
      nz = Math.max(this.minZ, Math.min(this.maxZ, nz));
    }
    // it bounces off snacks
    if (this.solid(nx, b.z)) {
      b.vx = -b.vx * 0.6;
      nx = b.x;
    }
    if (this.solid(nx, nz)) {
      b.vz = -b.vz * 0.6;
      nz = b.z;
    }
    if (b.kind === BALL_YARN) b.spin += Math.hypot(nx - b.x, nz - b.z) / 0.17;
    // a mouse that bounced off something runs the new way
    else if (running && (nx === b.x || nz === b.z || nx <= this.minX || nx >= this.maxX || nz <= this.minZ || nz >= this.maxZ)) b.head = Math.atan2(b.vz, b.vx);
    b.x = nx;
    b.z = nz;
  }

  /** Decisions: an act ran out, or something better came up. */
  private think(p: Pet): void {
    const t = this.time;
    switch (p.act) {
      case 'held':
        return;
      case 'drop':
        if (t >= p.until) {
          p.y = 0;
          this.setAct(p, 'rest', 'tumble', 0.6 + 0.8);
          this.events.push({ type: 'sound', id: 'sfx.tumble' });
          if (this.random() < 0.6) this.events.push({ type: 'sound', id: 'vox.mew.short', delay: 0.15 });
        }
        return;
      case 'notice':
        if (t >= p.until) {
          p.eyes = -1;
          if (!this.claimBlock(p)) this.queue(p);
          else this.setAct(p, 'seek', 'scamper', 6);
          p.speed = this.calm ? TROT + 1 : RUN;
        }
        return;
      case 'seek':
        if (p.block < 0 || !this.grid[p.block] || t >= p.until) {
          // its block went, or it cannot get there: give the spot up and look again (or wait)
          if (p.block >= 0 && this.claim[p.block] === p.id) this.claim[p.block] = 0;
          p.block = -1;
          if (t >= p.until || !this.claimBlock(p)) this.queue(p);
          else p.until = t + 6;
        }
        return;
      case 'queue':
        if (t >= p.until) {
          if (this.snacks.size && this.claimBlock(p)) {
            this.setAct(p, 'seek', 'scamper', 8);
            p.speed = RUN;
          } else if (this.snacks.size) {
            // still no room: it bounces on its toes at first, then sits, kneads and watches; after a while it takes
            // a little break and comes back
            const waited = t - p.waitAt;
            if (waited > 7 + (p.id % 5)) {
              p.fedUntil = t + 2 + this.random() * 3;
              this.decide(p);
            } else {
              const k = this.random();
              const clip = waited < 2.5 ? (k < 0.15 ? 'look_up' : 'wiggle') : k < 0.3 ? 'wiggle' : k < 0.6 ? 'look_up' : k < 0.8 ? 'idle' : 'peek_knead';
              this.setAct(p, 'queue', clip, 0.5 + this.random() * 0.9);
            }
          } else this.decide(p);
        }
        return;
      case 'eat':
        this.bite(p);
        return;
      case 'naphop':
      case 'hopoff':
        return;
      case 'napgo':
      case 'nap':
        if (!this.napping) this.decide(p);
        else if (p.act === 'napgo') this.napWalk(p, t);
        else if (p.act === 'nap' && t >= p.until) {
          p.until = t + 2.5 + this.random() * 3;
          if (this.random() < 0.3) this.events.push({ type: 'zzz', x: p.x, z: p.z });
        }
        return;
      case 'wand':
        if (!this.wand) {
          this.setAct(p, 'puzzled', 'look_up', 1);
          return;
        }
        if (t >= p.until) {
          // crouch, wiggle, pounce at the dot
          if (p.clip === 'wiggle') {
            this.setAct(p, 'wand', 'pounce', 0.26);
            p.act = 'wand';
            p.speed = RUN * 1.4;
            p.tx = this.wand.x;
            p.tz = this.wand.z;
            this.events.push({ type: 'sound', id: 'sfx.pounce' });
          } else {
            this.setAct(p, 'wand', 'scamper', 30);
            p.speed = RUN;
          }
        }
        return;
      case 'chase':
        if (!this.ball || t >= p.until) this.decide(p);
        return;
      case 'bubble': {
        const b = this.bubbleById(p.bubble);
        if (!b) {
          this.decide(p);
          return;
        }
        if (t < p.until) return;
        const dh = Math.hypot(b.x - p.x, b.z - p.z);
        if (dh < 0.4 && b.y < this.kh * 1.6 + 0.2) {
          // in reach: a hop and a pat, pop!
          this.popBubble(b, true);
          this.setAct(p, 'bat', 'hop_joy', 0.5);
          p.eyes = 1;
          p.bubble = -1;
        } else if (dh >= 0.4) {
          this.setAct(p, 'bubble', 'scamper', 3);
          p.speed = TROT + 2;
        } else {
          // right under it, too high yet: it looks up, wide-eyed
          this.setAct(p, 'bubble', 'look_up', 0.2);
          p.eyes = 4;
        }
        return;
      }
      case 'tobasket':
      case 'tomilk':
        if (t >= p.until) this.decide(p);
        return;
      case 'drink': {
        const b = this.bowlById(p.bowl);
        if (!b || b.milk <= 0.01) {
          // the bowl is empty (or gone): it looks up, licking its lips
          this.leaveSeat(p);
          this.setAct(p, 'rest', 'look_up', 0.8);
          return;
        }
        // lap, lap, lap (the nibble loops on)
        if (this.random() < 0.006) this.events.push({ type: 'sound', id: 'sfx.eat.cream' });
        if (t >= p.until) {
          p.tummy = Math.min(TUMMY, p.tummy + 2);
          this.leaveSeat(p);
          this.setAct(p, 'rest', this.random() < 0.5 ? 'full_sit' : 'look_up', 1 + this.random());
          p.eyes = 1;
          if (this.random() < 0.4) this.heart(p, false);
        }
        return;
      }
      case 'hopin':
      case 'hopout':
        return;
      case 'listen':
        if (t < p.until) return;
        if (this.musicOn && p.clip === 'doze') {
          p.until = t + 3;
          return;
        }
        this.decide(p);
        return;
      case 'inbasket':
        if (t >= p.peekAt && p.clip !== 'doze') {
          p.peekAt = t + 1.2 + this.random() * 1.2;
          const b = this.basketById(p.basket);
          const q = b?.box && !this.napping ? this.goingBy(b) : null;
          if (q && this.random() < 0.4) {
            this.pounceOut(p, q);
            return;
          }
        }
        if (t < p.until) return;
        if (this.napping) {
          p.until = t + 3;
          return;
        }
        this.hopOut(p);
        return;
      case 'leave':
        // a wave (a hop), then off at a trot
        if (p.clip === 'hop_joy' && t - p.clipAt >= 0.5) poseTo(p, 'scamper', t);
        return;
      case 'pet':
        if (p.clip === 'pet' && t - p.clipAt >= 0.65) poseTo(p, 'purr', t);
        break;
      case 'hop':
        if (t - p.clipAt >= 0.5 && t < p.until - 0.1) poseTo(p, 'hop_joy', t);
        break;
      default:
        break;
    }
    if (t < p.until) {
      // idle kittens notice a ball or the wand near by
      if (this.idle(p) && p.tummy < TUMMY) {
        if (this.wand && Math.hypot(this.wand.x - p.x, this.wand.z - p.z) < 5) {
          this.setAct(p, 'wand', 'scamper', 30);
          p.speed = RUN;
          p.eyes = 4;
        } else if (this.ball && this.chaseRoom() && Math.hypot(this.ball.x - p.x, this.ball.z - p.z) < (this.ball.wind > 0 ? 5 : 3.2) && this.random() < (this.ball.wind > 0 ? 0.06 : 0.02)) {
          this.chasers++;
          this.setAct(p, 'chase', 'scamper', 6);
          p.speed = RUN - 1;
          p.eyes = 4;
        } else if (this.bubbles.length && this.random() < 0.06) {
          // a bubble near by: after it
          let best: Bubble | null = null;
          let bd = 3;
          for (const b of this.bubbles) {
            const d = Math.hypot(b.x - p.x, b.z - p.z);
            if (d < bd) {
              bd = d;
              best = b;
            }
          }
          if (best) {
            this.setAct(p, 'bubble', 'scamper', 3);
            p.bubble = best.id;
            p.speed = TROT + 2;
            p.eyes = 4;
          }
        }
      }
      return;
    }
    this.decide(p);
  }

  /** What a kitten does next, left to itself. */
  private decide(p: Pet): void {
    const t = this.time;
    if (p.act === 'inbasket') {
      this.hopOut(p);
      return;
    }
    this.leaveSeat(p);
    if (p.block >= 0 && this.claim[p.block] === p.id) this.claim[p.block] = 0;
    p.block = -1;
    p.partner = -1;
    p.eyes = -1;
    p.y = 0;
    if (this.napping) {
      this.setAct(p, 'rest', 'curl_sleep', 2);
      return;
    }
    // a hungry kitten and a snack on the table (with room for one more): off it goes
    if (this.snacks.size && t >= p.fedUntil && this.roomAtFood()) {
      this.diners++;
      if (this.claimBlock(p)) {
        this.setAct(p, 'seek', 'scamper', 8);
        p.speed = RUN;
        return;
      }
      this.queue(p);
      return;
    }
    if (this.snacks.size && t < p.fedUntil) {
      // between helpings: a round-bellied sit or a little doze, then back for more
      if (this.random() < 0.2) {
        this.setAct(p, 'sleep', 'curl_sleep', 2.5 + this.random() * 2.5);
        p.eyes = 2;
        return;
      }
      const k = this.random();
      const clip = k < 0.35 ? 'full_sit' : k < 0.6 ? 'loaf' : k < 0.8 ? 'groom' : 'doze';
      this.sit(p, clip, Math.max(0.6, p.fedUntil - t) + this.random());
      return;
    }
    const full = p.tummy >= TUMMY - 1;
    const mood = p.mood;
    // a friend that cannot sit still: off it goes, round the table for nothing at all
    if (mood === 'zoomy' && !full && !this.calm && this.random() < 0.3) {
      this.setAct(p, 'zoom', 'zoomies', 1.4 + this.random());
      p.speed = ZOOM - 1.5;
      this.zoomTarget(p);
      if (this.random() < 0.5) this.events.push({ type: 'sound', id: 'vox.trill' });
      return;
    }
    // one that has to see everything: to a toy, to look at it from close by
    if (mood === 'curious' && this.random() < 0.3) {
      const toys = [...this.baskets, ...this.bowls, ...(this.ball ? [this.ball] : []), ...(this.music ? [this.music] : []), ...(this.door ? [this.door] : [])];
      const o = toys[Math.floor(this.random() * toys.length)];
      if (o) {
        const a = Math.atan2(p.z - o.z, p.x - o.x) + (this.random() - 0.5) * 0.8;
        this.freePoint(o.x + Math.cos(a) * (BASKET_R + 0.5 * this.kh), o.z + Math.sin(a) * (BASKET_R + 0.5 * this.kh), p);
        this.setAct(p, 'want', 'scamper', 5);
        p.speed = TROT;
        p.lookX = o.x;
        p.lookZ = o.z;
        return;
      }
    }
    // a basket near by with room: in it hops for a snooze (more often with a round belly)
    if (this.baskets.length && this.random() < (full ? 0.4 : mood === 'curious' ? 0.4 : 0.2)) {
      const b = this.nearBasket(p, 4.5);
      let s = b ? b.seats.indexOf(-1) : -1;
      if (b?.box) {
        // a box (owner, 2026-11-29: kittens "have a hard time jumping into it"): the free seat whose corner is nearest
        // it, of those whose corner is on the table
        let bd = Infinity;
        s = -1;
        for (let i = 0; i < b.seats.length; i++) {
          if (b.seats[i] !== -1) continue;
          this.boxCorner(b, i, this.pt);
          if (this.pt[0] < this.minX || this.pt[0] > this.maxX || this.pt[1] < this.minZ || this.pt[1] > this.maxZ) continue;
          const d = Math.hypot(this.pt[0] - p.x, this.pt[1] - p.z);
          if (d < bd) {
            bd = d;
            s = i;
          }
        }
      }
      if (b && s >= 0) {
        b.seats[s] = p.id;
        p.basket = b.id;
        p.seat = s;
        if (b.box) {
          this.boxCorner(b, s, this.pt);
          p.tx = this.pt[0];
          p.tz = this.pt[1];
        } else {
          const a = Math.atan2(p.z - b.z, p.x - b.x);
          p.tx = Math.max(this.minX, Math.min(this.maxX, b.x + Math.cos(a) * (BASKET_R + 0.25 * this.kh)));
          p.tz = Math.max(this.minZ, Math.min(this.maxZ, b.z + Math.sin(a) * (BASKET_R + 0.25 * this.kh)));
        }
        this.setAct(p, 'tobasket', full ? 'waddle' : 'scamper', 8);
        p.speed = full ? WALK : TROT;
        return;
      }
    }
    // a bowl of milk near by with a free place: a drink (more often with an empty belly)
    if (this.bowls.length && this.random() < (mood === 'hungry' ? 0.6 : p.tummy < 3 ? 0.35 : 0.15)) {
      const b = this.nearBowl(p, 5);
      if (b) {
        let s = -1;
        let bd = Infinity;
        for (let k = 0; k < b.seats.length; k++) {
          if (b.seats[k] >= 0) continue;
          this.bowlSeat(b, k, this.pt);
          const dd = (this.pt[0] - p.x) ** 2 + (this.pt[1] - p.z) ** 2;
          if (dd < bd) {
            bd = dd;
            s = k;
          }
        }
        b.seats[s] = p.id;
        p.bowl = b.id;
        p.seat = s;
        this.bowlSeat(b, s, this.pt);
        p.tx = this.pt[0];
        p.tz = this.pt[1];
        p.lookX = b.x;
        p.lookZ = b.z;
        this.setAct(p, 'tomilk', full ? 'waddle' : 'scamper', 8);
        p.speed = full ? WALK : TROT;
        return;
      }
    }
    const r = this.random();
    // sleep: often when full, now and then otherwise
    const sleepy = full ? 0.45 : mood === 'sleepy' ? 0.3 : mood === 'zoomy' ? 0.03 : 0.08;
    if (r < sleepy) {
      this.setAct(p, 'sleep', 'curl_sleep', (6 + this.random() * 10) * (mood === 'sleepy' ? 1.5 : 1));
      p.eyes = 2;
      return;
    }
    // with a friend: a cuddle, a game of chase, or (rarely) a head bonk
    if (r < sleepy + (mood === 'cuddly' ? 0.35 : full ? 0.1 : 0.22)) {
      const q = this.friend(p, mood === 'cuddly' ? 2.8 : 1.6);
      if (q) {
        const k = this.random();
        if (k < (mood === 'cuddly' ? 0.85 : mood === 'zoomy' ? 0.15 : 0.45) || full) return this.cuddle(p, q);
        if (k < 0.8) return this.chase(p, q);
        // (from a little way off: they trot up to each other, never back off first)
        if (t - this.bonkAt > 4 && Math.hypot(q.x - p.x, q.z - p.z) > (BONK_GAP + 0.3) * this.kh) return this.bonk(p, q);
      }
    }
    // the yarn ball, if it is near
    if (this.ball && !full && this.chaseRoom() && Math.hypot(this.ball.x - p.x, this.ball.z - p.z) < (this.ball.wind > 0 ? 5 : 3.2) && this.random() < 0.5) {
      this.chasers++;
      this.setAct(p, 'chase', 'scamper', 6);
      p.speed = RUN - 1;
      return;
    }
    // a little wander, or a sit and look about
    if (r < 0.65) {
      const a = this.random() * TAU;
      const d = (1 + this.random() * 2.5) * (full ? 0.5 : 1);
      this.freePoint(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, p);
      this.setAct(p, 'wander', full ? 'waddle' : 'scamper', 12);
      p.speed = full ? WALK : TROT + this.random();
      return;
    }
    const sits: [string, number][] = full
      ? [['full_sit', 2 + this.random() * 3], ['loaf', 3 + this.random() * 4], ['doze', 3 + this.random() * 4], ['groom', 0], ['yawn', 0]]
      : [['idle', 2 + this.random() * 3], ['look_up', 1.5 + this.random() * 2], ['peek_knead', 1.5 + this.random() * 2], ['stretch', 0], ['ear_flick', 0], ['loaf', 3 + this.random() * 3], ['groom', 0], ['yawn', 0]];
    // now and then a sneeze (crumbs up the nose)
    if (!full && this.random() < 0.04) {
      this.setAct(p, 'rest', 'sneeze', 0.6);
      this.events.push({ type: 'fx', fx: 'fx.sneeze', x: p.x, z: p.z }, { type: 'sound', id: 'vox.sneeze' });
      return;
    }
    const [clip, dur] = sits[Math.floor(this.random() * sits.length)];
    this.sit(p, clip, dur);
    if (clip === 'yawn' && this.random() < 0.35) this.events.push({ type: 'sound', id: 'vox.yawn', delay: 0.2 });
  }

  /** Sits there doing `clip` for `dur` seconds; a clip that plays once takes as long as it is (never frozen at its end). */
  private sit(p: Pet, clip: string, dur: number): void {
    this.setAct(p, 'rest', clip, LOOPS.has(clip) ? dur : clipLength(clip));
    if (clip === 'doze') p.eyes = 2;
  }

  /** The room opens: a few kittens look up at you, one or two chirp hello. */
  greet(): void {
    let n = 0;
    for (const p of this.kittens) {
      if (p.gone || !this.idle(p) || this.random() > 0.35) continue;
      this.setAct(p, 'rest', 'look_up', 1.2 + this.random() * 1.5);
      p.face = 0;
      p.eyes = 1;
      n++;
    }
    if (n) this.events.push({ type: 'sound', id: 'vox.chirp', delay: 0.3 }, { type: 'sound', id: 'vox.mew.short', delay: 0.8 });
  }

  private queue(p: Pet): void {
    // no free side: wait by the nearest snack, bouncing on its toes
    let best: Snack | null = null;
    let bd = Infinity;
    for (const s of this.snacks.values()) {
      const d = Math.hypot(p.x - s.x, p.z - s.z) - s.r;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (!best) return this.decide(p);
    if (p.act !== 'queue') p.waitAt = this.time;
    // the swarm round the snack: the more already wait, the further out, every one at its own angle
    let waiting = 0;
    for (const o of this.kittens) if (o.act === 'queue' && o !== p) waiting++;
    const a = Math.atan2(p.z - best.z, p.x - best.x) + (this.random() - 0.5) * 0.9;
    const r = best.r + (1.0 + 0.42 * Math.sqrt(waiting) + this.random() * 0.4) * this.kh;
    this.freePoint(best.x + Math.cos(a) * r, best.z + Math.sin(a) * r, p);
    this.setAct(p, 'queue', 'scamper', 6);
    p.speed = RUN;
    p.lookX = best.x;
    p.lookZ = best.z;
  }

  /** The bite cycle: wiggle (the first), pounce, nibble, the block pops. */
  private bite(p: Pet): void {
    const t = this.time;
    if (p.block < 0 || !this.grid[p.block]) {
      this.decide(p);
      return;
    }
    if (t < p.until) return;
    if (p.step === 0) {
      this.setAct(p, 'eat', 'pounce', 0.1);
      p.step = 1;
      this.events.push({ type: 'sound', id: 'sfx.pounce' });
      return;
    }
    if (p.step === 1) {
      this.setAct(p, 'eat', 'nibble', 0.18 + this.random() * 0.06);
      p.step = 2;
      return;
    }
    // the block is eaten
    const i = p.block;
    const letter = this.grid[i];
    const sid = this.owner[i];
    this.grid[i] = '';
    this.owner[i] = 0;
    this.claim[i] = 0;
    this.outsideStale = true;
    p.block = -1;
    p.tummy = Math.min(TUMMY, p.tummy + 1);
    p.bites++;
    this.events.push({ type: 'pop', cx: i % this.w, cy: Math.floor(i / this.w), letter });
    const s = this.snacks.get(sid);
    if (s && --s.blocks <= 0) {
      this.snacks.delete(sid);
      this.events.push({ type: 'finished', x: s.x, z: s.z, small: !!s.treat });
      // the kittens round it hop for joy (the one that ate the last crumb too)
      for (const o of this.kittens) {
        if (o === p || o.gone || o.act === 'held' || o.act === 'drop' || o.act === 'leave' || o.act === 'sleep' || o.act === 'nap' || this.aloft(o)) continue;
        if (Math.hypot(o.x - s.x, o.z - s.z) > s.r + 2.2) continue;
        this.release(o);
        this.setAct(o, 'hop', 'hop_joy', 0.9 + this.random() * 0.4);
        o.eyes = 1;
      }
    }
    if (p.bites >= TUMMY) {
      // full: it sits back, round-bellied, and a heart floats up; a break (shorter when few share the work), then more
      p.bites = 0;
      p.fedUntil = t + 0.8 + (1.7 + this.random() * 3) * Math.min(1, this.count / 24) * (p.mood === 'hungry' ? 0.4 : 1);
      this.setAct(p, 'full', 'full_sit', 1.2 + this.random());
      p.eyes = 1;
      this.heart(p, false);
      if (this.random() < 0.3) this.events.push({ type: 'sound', id: 'vox.purr', delay: 0.2 });
      return;
    }
    // the next block: very often the one just uncovered, right there
    if (this.claimBlock(p)) {
      const d = Math.hypot(p.tx - p.x, p.tz - p.z);
      if (d < 0.08 * this.kh) {
        this.setAct(p, 'eat', 'nibble', 0.08);
        p.step = 0;
      } else this.setAct(p, 'seek', 'scamper', 8);
      p.speed = RUN;
    } else if (this.snacks.size) this.queue(p);
    else this.decide(p);
  }

  /**
   * p snuggles up to q: it walks to q's side (the side it comes from), and the two sit side by side facing the same
   * way, toward the player so both faces show, and lean in cheek to cheek. They used to sit nose to nose with their
   * heads tilted (owner, 2026-12-06: "it kind of looks like they are making out").
   */
  private cuddle(p: Pet, q: Pet): void {
    // the two in a row across the table, give or take 0.6 radians, p on the side it is on
    const right = p.x >= q.x;
    const a0 = Math.atan2(p.z - q.z, p.x - q.x);
    const a = right ? Math.max(-0.6, Math.min(0.6, a0)) : Math.PI + Math.max(-0.6, Math.min(0.6, turn(Math.PI, a0)));
    this.freePoint(q.x + Math.cos(a) * CUDDLE_GAP * this.kh, q.z + Math.sin(a) * CUDDLE_GAP * this.kh, p);
    this.setAct(p, 'cuddle', 'scamper', 5 + this.random() * 4);
    p.speed = WALK;
    p.partner = q.id;
    // q sits up, happy, and waits for it (both lean in when it is there: arrive)
    this.setAct(q, 'cuddle', 'idle', p.until - this.time);
    q.partner = p.id;
    q.eyes = 1;
    // facing across that row, toward the player (z grows toward the player), the two a little turned alike
    q.face = Math.atan2(right ? -Math.sin(a) : Math.sin(a), right ? Math.cos(a) : -Math.cos(a)) + (this.random() - 0.5) * 0.5;
  }

  /** p's half of a cuddle with q: facing `yaw`, leaning in toward q (cuddle leans to its right, cuddle_l to its left). */
  private snuggle(p: Pet, q: Pet, yaw: number, dur: number): void {
    const left = Math.cos(yaw) * (q.x - p.x) - Math.sin(yaw) * (q.z - p.z) > 0;
    this.setAct(p, 'cuddle', left ? 'cuddle_l' : 'cuddle', dur);
    p.face = yaw;
    p.eyes = 1;
  }

  private chase(p: Pet, q: Pet): void {
    // tag! p runs at q, q runs off; then they swap a couple of times (zoomies pace, short)
    this.setAct(p, 'zoom', 'zoomies', 1.6 + this.random());
    p.speed = ZOOM - 2;
    p.partner = q.id;
    this.setAct(q, 'flee', 'zoomies', p.until - this.time);
    q.speed = ZOOM - 2.5;
    q.partner = p.id;
    this.zoomTarget(q);
    this.events.push({ type: 'sound', id: this.random() < 0.5 ? 'vox.trill' : 'vox.chirp' });
  }

  private bonk(p: Pet, q: Pet): void {
    this.bonkAt = this.time;
    const mx = (p.x + q.x) / 2;
    const mz = (p.z + q.z) / 2;
    const a = Math.atan2(q.z - p.z, q.x - p.x);
    // they meet forehead to forehead (they used to stand 0.6 apart, the big heads well into each other)
    const h = 0.5 * BONK_GAP * this.kh;
    this.setAct(p, 'bonk', 'scamper', 0.6);
    p.speed = TROT + 1;
    p.tx = mx - Math.cos(a) * h;
    p.tz = mz - Math.sin(a) * h;
    p.partner = q.id;
    this.setAct(q, 'bonk', 'scamper', 0.6);
    q.speed = TROT + 1;
    q.tx = mx + Math.cos(a) * h;
    q.tz = mz + Math.sin(a) * h;
    q.partner = p.id;
    p.step = q.step = 0;
  }

  /** The way p is knocked back from q's forehead (0.3 of a kitten; never into food or off the table): move() eases it. */
  private knockBack(p: Pet, q: Pet): void {
    const d = Math.hypot(p.x - q.x, p.z - q.z) || 1;
    const x = Math.max(this.minX, Math.min(this.maxX, p.x + ((p.x - q.x) / d) * 0.3 * this.kh));
    const z = Math.max(this.minZ, Math.min(this.maxZ, p.z + ((p.z - q.z) / d) * 0.3 * this.kh));
    const ok = !this.solid(x, z);
    p.fromX = p.x;
    p.fromZ = p.z;
    p.tx = ok ? x : p.x;
    p.tz = ok ? z : p.z;
  }

  /** A friend near by that is free to play. */
  private friend(p: Pet, r: number): Pet | null {
    for (const q of this.near(p.x, p.z, r)) {
      const o = this.kittens[q];
      if (o !== p && (o.act === 'rest' || o.act === 'wander') && o.partner < 0) return o;
    }
    return null;
  }

  private zoomTarget(p: Pet): void {
    const a = this.random() * TAU;
    const d = 2 + this.random() * 3;
    this.freePoint(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, p);
  }

  /** Free to be called, to want pets, to notice a toy. */
  private idle(p: Pet): boolean {
    return p.act === 'rest' || p.act === 'wander' || p.act === 'puzzled' || p.act === 'full' || p.act === 'want';
  }

  /** Lets go of anything it held (a claimed block, a partner). */
  private release(p: Pet | null): void {
    if (!p) return;
    this.leaveSeat(p);
    if (p.block >= 0 && this.claim[p.block] === p.id) this.claim[p.block] = 0;
    p.block = -1;
    p.partner = -1;
    p.step = 0;
    p.y = p.act === 'held' ? p.y : 0;
  }

  private setAct(p: Pet, act: Act, clip: string, dur: number): void {
    // out of a run (it has really been running), and into one
    const ran = !p.via && (p.clip === 'scamper' || p.clip === 'zoomies') && p.speed >= 5 && this.time - p.stillAt < 0.1;
    const dash = act === 'zoom' || act === 'flee' || act === 'chase' || act === 'wand' || (act === 'seek' && p.act === 'notice');
    p.slide = ran ? p.speed * this.kh : 0;
    p.act = act;
    p.at = this.time;
    p.stall = 0;
    p.stillX = p.x;
    p.stillZ = p.z;
    p.stillAt = this.time;
    p.until = this.time + dur;
    p.face = NaN;
    // a bell collar jingles as its kitten springs about
    if (p.dress === DRESS_BELL && clip !== p.clip && (clip === 'hop_joy' || clip === 'pounce' || clip === 'zoomies' || clip === 'hop_in') && this.random() < 0.8) {
      this.events.push({ type: 'sound', id: 'sfx.bell.jingle' });
    }
    p.until += poseTo(p, clip, this.time, ran || dash, AT_ONCE.has(act));
  }

  /** A clip between two poses has played (it stood still for it: that was no hold-up). */
  private viaOver(p: Pet): void {
    p.stillX = p.x;
    p.stillZ = p.z;
    p.stillAt = this.time;
    p.stall = 0;
    if (p.clip === 'curl_sleep' || p.clip === 'doze') this.events.push({ type: 'zzz', x: p.x, z: p.z });
  }

  /** A heading turned toward want: eased at rate (per second), never faster than TURN_MAX. */
  private turnTo(yaw: number, want: number, rate: number, dt: number): number {
    const d = turn(yaw, want);
    return yaw + Math.sign(d) * Math.min(Math.abs(d) * Math.min(1, dt * rate), TURN_MAX * dt);
  }

  private heart(p: Pet, big: boolean): void {
    p.heartAt = this.time;
    this.events.push({ type: 'heart', x: p.x, z: p.z, big });
  }

  /** (x, z) kept on the table and off the snacks, as the target of p. */
  private freePoint(x: number, z: number, p: Pet): void {
    x = Math.max(this.minX, Math.min(this.maxX, x));
    z = Math.max(this.minZ, Math.min(this.maxZ, z));
    // off any snack: step outward along the line from the snack's middle
    for (let k = 0; k < 8 && this.solid(x, z); k++) {
      let s: Snack | null = null;
      let bd = Infinity;
      for (const o of this.snacks.values()) {
        const d = Math.hypot(x - o.x, z - o.z);
        if (d < bd) {
          bd = d;
          s = o;
        }
      }
      if (!s) break;
      const a = bd > 1e-4 ? Math.atan2(z - s.z, x - s.x) : this.random() * TAU;
      x = Math.max(this.minX, Math.min(this.maxX, s.x + Math.cos(a) * (s.r + 0.4 * this.kh)));
      z = Math.max(this.minZ, Math.min(this.maxZ, s.z + Math.sin(a) * (s.r + 0.4 * this.kh)));
    }
    // off any basket or milk bowl: out past its rim
    for (const b of this.baskets) {
      const d = Math.hypot(x - b.x, z - b.z);
      if (d >= BASKET_R + 0.3 * this.kh) continue;
      const a = d > 1e-4 ? Math.atan2(z - b.z, x - b.x) : this.random() * TAU;
      x = Math.max(this.minX, Math.min(this.maxX, b.x + Math.cos(a) * (BASKET_R + 0.35 * this.kh)));
      z = Math.max(this.minZ, Math.min(this.maxZ, b.z + Math.sin(a) * (BASKET_R + 0.35 * this.kh)));
    }
    for (const w of this.bowls) {
      const d = Math.hypot(x - w.x, z - w.z);
      if (d >= BOWL_R + 0.3 * this.kh) continue;
      const a = d > 1e-4 ? Math.atan2(z - w.z, x - w.x) : this.random() * TAU;
      x = Math.max(this.minX, Math.min(this.maxX, w.x + Math.cos(a) * (BOWL_R + 0.35 * this.kh)));
      z = Math.max(this.minZ, Math.min(this.maxZ, w.z + Math.sin(a) * (BOWL_R + 0.35 * this.kh)));
    }
    if (this.door) {
      const R = DOOR_R * 1.2 + 0.3 * this.kh;
      const d = Math.hypot(x - this.door.x, z - this.door.z);
      if (d < R) {
        const a = d > 1e-4 ? Math.atan2(z - this.door.z, x - this.door.x) : this.random() * TAU;
        x = Math.max(this.minX, Math.min(this.maxX, this.door.x + Math.cos(a) * R));
        z = Math.max(this.minZ, Math.min(this.maxZ, this.door.z + Math.sin(a) * R));
      }
    }
    p.tx = x;
    p.tz = z;
  }

  /** A kitten a snack landed on hops to the nearest free spot. */
  /** p stands where something solid just landed (a kitten in a basket, held, or walking in or out does not count). */
  private underfoot(p: Pet): boolean {
    return !p.gone && p.act !== 'held' && p.act !== 'leave' && p.act !== 'enter' && p.act !== 'hopoff' && !this.inBasket(p) && this.solid(p.x, p.z);
  }

  /** Something landed on p: it hops off to the nearest free spot (startled, a little hop), then thinks again. */
  private hopOff(p: Pet): void {
    const x0 = p.x;
    const z0 = p.z;
    this.unstick(p);
    const hx = p.x;
    const hz = p.z;
    p.x = x0;
    p.z = z0;
    if (hx === x0 && hz === z0) return; // nowhere free near: it stays (separation sorts it out)
    const y0 = p.y;
    this.release(p);
    this.leaveSeat(p);
    p.y = y0;
    p.fromX = x0;
    p.fromZ = z0;
    p.fromY = y0;
    p.hopX = hx;
    p.hopZ = hz;
    this.setAct(p, 'hopoff', 'hop_in', 0.28 + 0.06 * (Math.hypot(hx - x0, hz - z0) / this.kh));
    p.tx = hx;
    p.tz = hz;
  }

  /** p onto the nearest free spot: open table first (not a hole inside a snack, like a donut's), any free one else. */
  private unstick(p: Pet): void {
    if (this.outsideStale) this.flood();
    for (let open = 1; open >= 0; open--) {
      for (let r = 1; r < 12; r++) {
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * TAU;
          const x = p.x + Math.cos(a) * r * this.cell;
          const z = p.z + Math.sin(a) * r * this.cell;
          if (x < this.minX || x > this.maxX || z < this.minZ || z > this.maxZ || this.solid(x, z)) continue;
          if (open && !this.outside[this.cellAt(x, z)]) continue;
          p.x = x;
          p.z = z;
          return;
        }
      }
    }
  }

  /** Moves p toward its target, round snacks, at its pace; acts that end on arrival end here. */
  private move(p: Pet, dt: number): void {
    const t = this.time;
    // the legs go by the ground really covered since the last step (pushed back by the crowd: it stands, it does not
    // run on the spot); and where it has hardly moved, since when
    p.dist += Math.min(0.5, Math.hypot(p.x - p.lastX, p.z - p.lastZ));
    p.lastX = p.x;
    p.lastZ = p.z;
    if (Math.hypot(p.x - p.stillX, p.z - p.stillZ) > 0.1 * this.kh) {
      p.stillX = p.x;
      p.stillZ = p.z;
      p.stillAt = t;
    }
    // (a clip between two poses keeps it where it is: between())
    const moving =
      p.act === 'enter' || p.act === 'wander' || p.act === 'seek' || p.act === 'zoom' || p.act === 'flee' || p.act === 'napgo' || p.act === 'tobasket' || p.act === 'tomilk' ||
      ((p.act === 'want' || p.act === 'queue' || p.act === 'cuddle' || p.act === 'chase' || p.act === 'leave' || p.act === 'bubble') && p.clip === 'scamper') ||
      (p.act === 'wand' && p.clip !== 'wiggle') || (p.act === 'bonk' && p.step === 0);
    if (p.act === 'held') {
      p.y += (0.9 * this.kh + 0.35 - p.y) * Math.min(1, dt * 12);
      return;
    }
    if (p.act === 'drop') {
      p.y = Math.max(0, p.y - dt * 6);
      return;
    }
    if (p.act === 'naphop' || p.act === 'hopoff') {
      const u = Math.min(1, (this.time - p.at) / (p.until - p.at));
      p.x = p.fromX + (p.hopX - p.fromX) * u;
      p.z = p.fromZ + (p.hopZ - p.fromZ) * u;
      p.y = p.fromY * (1 - u) + Math.sin(Math.PI * u) * (p.act === 'hopoff' ? 0.4 : 0.6) * this.kh;
      p.yaw = this.turnTo(p.yaw, Math.atan2(p.hopX - p.fromX, p.hopZ - p.fromZ), 12, dt);
      if (u >= 1 && p.act === 'hopoff') {
        p.y = 0;
        if (this.napping) {
          // nap time came while it was in the air: to the pile
          this.setAct(p, 'napgo', 'waddle', 30);
          p.speed = TROT;
          p.spot = -1;
          p.eyes = 2;
          this.napClaim(p, this.time);
          p.napBest = Math.hypot(p.tx - p.x, p.tz - p.z);
          return;
        }
        this.decide(p);
        return;
      }
      if (u >= 1) {
        p.y = 0;
        if (Math.hypot(p.tx - p.x, p.tz - p.z) < 0.1 * this.kh) {
          p.act = 'napgo';
          this.arrive(p);
        } else {
          this.setAct(p, 'napgo', 'waddle', 30);
          p.napBest = Math.hypot(p.tx - p.x, p.tz - p.z);
          p.waitAt = this.time;
        }
      }
      return;
    }
    if (p.act === 'hopin' || p.act === 'hopout') {
      // an arc over the rim (it passes through the basket's wall cells: no solid check)
      const u = Math.min(1, (this.time - p.at) / 0.5);
      p.x = p.fromX + (p.tx - p.fromX) * u;
      p.z = p.fromZ + (p.tz - p.fromZ) * u;
      const y1 = p.act === 'hopin' ? (this.basketById(p.basket)?.box ? BOX_FLOOR : BASKET_FLOOR) : 0;
      p.y = p.fromY + (y1 - p.fromY) * u + Math.sin(Math.PI * u) * (p.arc || 0.55 * this.kh);
      if (Math.hypot(p.tx - p.fromX, p.tz - p.fromZ) > 1e-3) p.yaw = this.turnTo(p.yaw, Math.atan2(p.tx - p.fromX, p.tz - p.fromZ), 12, dt);
      if (u >= 1) this.arrive(p);
      return;
    }
    if (p.act === 'inbasket') {
      p.yaw = this.turnTo(p.yaw, 0, 4, dt);
      return;
    }
    // still up off the table some other way (it left a basket for good): down quickly, never at once
    if (p.y > 0) p.y = Math.max(0, p.y - dt * 3);
    if (p.act === 'chase' && this.ball) {
      // each from its own side of it (not all for the same point)
      p.tx = this.ball.x + this.ball.vx * 0.25 + Math.cos(p.id * 2.39996) * 0.2 * this.kh;
      p.tz = this.ball.z + this.ball.vz * 0.25 + Math.sin(p.id * 2.39996) * 0.2 * this.kh;
    }
    if (p.act === 'bubble') {
      const b = this.bubbleById(p.bubble);
      if (b) {
        p.tx = b.x;
        p.tz = b.z;
      }
    }
    if (p.act === 'wand' && this.wand && p.clip !== 'pounce') {
      p.tx = this.wand.x;
      p.tz = this.wand.z;
    }
    if ((p.act === 'zoom' || p.act === 'flee') && p.partner >= 0 && p.act === 'zoom') {
      const q = this.byId(p.partner);
      if (q) {
        p.tx = q.x;
        p.tz = q.z;
      }
    }
    if (p.act === 'bonk' && p.step === 2) {
      // knocked back from the touch, as in the levels (0.3 of a kitten, 0.08 to 0.38 s, easing out): fromX/Z to tx/tz
      const u = Math.min(1, Math.max(0, (t - p.clipAt - 0.08) / 0.3));
      const k = 1 - (1 - u) * (1 - u);
      const x = p.fromX + (p.tx - p.fromX) * k;
      const z = p.fromZ + (p.tz - p.fromZ) * k;
      if (!this.solid(x, z)) {
        p.x = x;
        p.z = z;
      }
    }
    if (p.via && moving) {
      this.between(p, dt);
      return;
    }
    if (!moving) {
      if (p.via === 'skid') this.between(p, dt);
      // sitting, eating, sleeping: turn toward what it looks at (a cuddle turns to its `face`)
      if (p.act === 'eat' || p.act === 'drink' || p.act === 'want' || p.act === 'queue' || p.act === 'notice') {
        p.yaw = this.turnTo(p.yaw, Math.atan2(p.lookX - p.x, p.lookZ - p.z), 8, dt);
      }
      if (p.act === 'nap') p.yaw = this.turnTo(p.yaw, p.lookX, 3, dt);
      else if (!Number.isNaN(p.face)) p.yaw = this.turnTo(p.yaw, p.face, 7, dt);
      return;
    }
    let dx = p.tx - p.x;
    let dz = p.tz - p.z;
    let d = Math.hypot(dx, dz);
    // how near is there: a waiting or wanting kitten settles once it is close (it does not fight the crowd for the
    // exact point); one going to eat must stand on its spot
    const reach =
      p.act === 'chase' ? 0.32 * this.kh + 0.17
        : p.act === 'wand' ? 0.25 * this.kh
          : p.act === 'seek' || p.act === 'tomilk' ? 0.12 * this.kh
            : p.act === 'queue' ? 0.45 * this.kh
              : p.act === 'want' || p.act === 'wander' || p.act === 'tobasket' ? 0.25 * this.kh
                // (at a friend's side the heads keep it from the exact point: it settles a step away)
                : p.act === 'cuddle' ? 0.1 * this.kh
                  : 0.04 * this.kh;
    if (d <= reach) return this.arrive(p);
    if (p.act === 'seek') {
      while (p.leg < p.route.length) {
        const c = p.route[p.leg];
        const cx = this.cellX(c % this.w);
        const cz = this.cellZ(Math.floor(c / this.w));
        const n = p.leg + 1 < p.route.length ? p.route[p.leg + 1] : -1;
        const ax = n >= 0 ? this.cellX(n % this.w) : p.tx;
        const az = n >= 0 ? this.cellZ(Math.floor(n / this.w)) : p.tz;
        if (Math.hypot(cx - p.x, cz - p.z) < this.cell * 0.5 || this.clear(p.x, p.z, ax, az)) {
          p.leg++;
          continue;
        }
        dx = cx - p.x;
        dz = cz - p.z;
        d = Math.hypot(dx, dz) || 1;
        break;
      }
    }
    // round food, a basket or a milk bowl in the way: walk its rim the short way (a seeker has its way already)
    if (p.act !== 'seek') {
      let hit = false;
      for (const s of this.snacks.values()) if (!hit) hit = this.roundRim(p, s.x, s.z, s.r + 0.25 * this.kh, d, dx, dz);
      // (a box is square: round it clear of its corners)
      for (const b of this.baskets) if (!hit) hit = this.roundRim(p, b.x, b.z, b.box ? Math.SQRT2 * (BASKET_R + this.cell * 0.25) + 0.1 * this.kh : BASKET_R + 0.25 * this.kh, d, dx, dz);
      // round a bowl outside the ones drinking at it (they sit at BOWL_R + 0.34 kh)
      for (const w of this.bowls) if (!hit) hit = this.roundRim(p, w.x, w.z, BOWL_R + 0.85 * this.kh, d, dx, dz);
      if (this.door && !hit) hit = this.roundRim(p, this.door.x, this.door.z, Math.SQRT2 * DOOR_R + 0.15 * this.kh, d, dx, dz);
      if (hit) {
        dx = this.rimX;
        dz = this.rimZ;
        d = Math.hypot(dx, dz) || 1;
      }
    }
    // running about: it steers round a kitten just ahead instead of running through it (last step's buckets)
    if (p.act === 'flee' || p.act === 'zoom' || p.act === 'chase' || p.act === 'bubble' || p.act === 'wander' || p.act === 'tomilk' || p.act === 'tobasket') {
      const ux = dx / d;
      const uz = dz / d;
      const look = 1.1 * this.kh;
      const wide = 0.6 * this.kh;
      let sx = 0;
      let sz = 0;
      const b = this.bucketSize;
      const kx = Math.floor(p.x / b);
      const kz = Math.floor(p.z / b);
      for (let k = kx - 1; k <= kx + 1; k++) {
        for (let l = kz - 1; l <= kz + 1; l++) {
          const list = this.bucket.get(k * 4096 + l);
          if (!list) continue;
          for (const j of list) {
            const q = this.kittens[j];
            if (!q || q === p || q.gone || q.act === 'held' || q.act === 'naphop' || q.act === 'hopoff' || this.inBasket(q)) continue;
            const ox = q.x - p.x;
            const oz = q.z - p.z;
            const ahead = ox * ux + oz * uz;
            if (ahead <= 0 || ahead > look) continue;
            const side = oz * ux - ox * uz; // + on its left
            if (Math.abs(side) > wide) continue;
            const w = (1 - ahead / look) * (1 - Math.abs(side) / wide);
            // away from it: the side it is not on, (-uz, ux) being the left
            const s = side >= 0 ? -1 : 1;
            sx -= uz * s * w;
            sz += ux * s * w;
          }
        }
      }
      if (sx || sz) {
        dx = ux + sx * 1.5;
        dz = uz + sz * 1.5;
        d = Math.hypot(dx, dz) || 1;
      }
    }
    // into a sharp turn it slows (a reversal to a near stop) instead of sliding round sideways
    const off = Math.abs(turn(p.yaw, Math.atan2(dx, dz)));
    const brake = off < 0.5 ? 1 : Math.max(0.4, Math.cos((off - 0.5) * 0.6));
    const speed = p.speed * this.kh * brake;
    const step = Math.min(speed * dt, Math.hypot(p.tx - p.x, p.tz - p.z));
    const nx = p.x + (dx / d) * step;
    const nz = p.z + (dz / d) * step;
    const out = p.act === 'enter' || p.act === 'leave';
    const ox = p.x;
    const oz = p.z;
    if (out || !this.solid(nx, nz)) {
      p.x = nx;
      p.z = nz;
    } else if (!this.solid(nx, p.z)) p.x = nx;
    else if (!this.solid(p.x, nz)) p.z = nz;
    const moved = Math.hypot(p.x - ox, p.z - oz);
    p.stall = moved < step * 0.3 ? p.stall + dt : 0;
    // held up (the crowd pushing it back as it goes): one out for a stroll stops where it is and thinks again; one
    // going for a drink or a basket gives up after 3 s
    const held = this.time - p.stillAt;
    if (held > 1.2 && (p.act === 'wander' || p.act === 'want' || p.act === 'queue' || p.act === 'cuddle')) {
      p.tx = p.x;
      p.tz = p.z;
      this.arrive(p);
      return;
    }
    if (held > 3 && (p.act === 'tomilk' || p.act === 'tobasket')) {
      this.decide(p);
      return;
    }
    if (p.act === 'seek' && held > 0.7) {
      // someone sits in its place and will not move (it used to push at them for eight seconds): near enough it eats
      // from where it stands, else it leaves that block to others
      if (Math.hypot(p.tx - p.x, p.tz - p.z) < 0.5 * this.kh) return this.arrive(p);
      if (held > 1.5) {
        this.release(p);
        this.queue(p);
        return;
      }
    }
    if (p.act === 'seek') {
      // not getting anywhere (food in the way, the crowd): look for the way again; none: give the block up
      if (p.stall > 0.4) {
        this.route(p);
        if (!p.route.length && !this.clear(p.x, p.z, p.tx, p.tz)) {
          this.release(p);
          this.queue(p);
          return;
        }
      }
    }
    p.yaw = this.turnTo(p.yaw, Math.atan2(dx, dz), 14, dt);
    if (p.act === 'leave' && (p.x < this.minX - 1.2 || p.x > this.maxX + 1.2)) p.gone = true;
    if (t >= p.until && p.act !== 'seek' && p.act !== 'napgo' && p.act !== 'wand') this.arrive(p);
  }

  /**
   * A clip between two poses plays (setAct): the kitten stays where it is, turning the way it will go once it is on
   * its feet; out of a run it slides on a little, front paws braced.
   */
  private between(p: Pet, dt: number): void {
    const u = this.time - p.viaAt;
    if (p.via === 'skid') {
      if (u >= SKID) return;
      const v = p.slide * (1 - u / SKID) ** 2 * dt;
      const x = p.x + Math.sin(p.yaw) * v;
      const z = p.z + Math.cos(p.yaw) * v;
      if (x < this.minX || x > this.maxX || z < this.minZ || z > this.maxZ || this.solid(x, z) || this.walled(x, z)) return;
      p.x = x;
      p.z = z;
      return;
    }
    if (p.via === 'snuggle' || (p.via === 'get_up' && u < 0.45)) return;
    const dx = p.tx - p.x;
    const dz = p.tz - p.z;
    if (dx * dx + dz * dz > 1e-4) p.yaw = this.turnTo(p.yaw, Math.atan2(dx, dz), 9, dt);
  }

  private rimX = 0;
  private rimZ = 0;

  /**
   * A round thing (middle cx, cz; radius R with a margin) on p's straight way (dx, dz; d to its target): the way
   * round it, the short side, into rimX/rimZ; false when it is not in the way (or p is there: eating, drinking).
   */
  private roundRim(p: Pet, cx: number, cz: number, R: number, d: number, dx: number, dz: number): boolean {
    const ox = cx - p.x;
    const oz = cz - p.z;
    const along = (ox * dx + oz * dz) / d;
    if (along <= 0 || along >= d + R) return false;
    const qx = p.x + (dx / d) * along - cx;
    const qz = p.z + (dz / d) * along - cz;
    if (qx * qx + qz * qz >= R * R) return false;
    const dc = Math.hypot(ox, oz);
    const beta = Math.atan2(-oz, -ox);
    const goal = Math.atan2(p.tz - cz, p.tx - cx);
    // there: eating at it, or its place hugs the rim (a drink, a basket) on this side of it: the last steps straight in
    // (a place on the far side: round first, never across)
    const tc = Math.hypot(p.tx - cx, p.tz - cz);
    if (tc < R + 0.2 * this.kh && dc < R + 0.6 * this.kh && dc > tc - 0.1 * this.kh && Math.abs(turn(beta, goal)) < 1.0) return false;
    // the short way round: the side whose tangent point is nearer the target, as seen from the middle
    const side = turn(beta, goal) > 0 ? 1 : -1;
    if (dc > R * 1.04) {
      // from afar: straight for the tangent point
      const alpha = Math.acos(Math.min(1, R / dc));
      const tp = beta + side * alpha;
      this.rimX = cx + Math.cos(tp) * R * 1.02 - p.x;
      this.rimZ = cz + Math.sin(tp) * R * 1.02 - p.z;
    } else {
      // on the rim: along it, a little toward the target, and out first if it was pressed in
      const out = dc < R ? (1.5 * (R - dc)) / R : 0;
      this.rimX = -Math.sin(beta) * side + (dx / d) * 0.35 + Math.cos(beta) * out;
      this.rimZ = Math.cos(beta) * side + (dz / d) * 0.35 + Math.sin(beta) * out;
    }
    return true;
  }

  /** It got where it was going. */
  private arrive(p: Pet): void {
    switch (p.act) {
      case 'seek':
        if (p.block >= 0 && this.grid[p.block]) {
          // its favourite (the first time at this snack): a happy dance before the first bite
          const s = this.snacks.get(this.owner[p.block]);
          const fav = !!s && s.kind >= 0 && s.kind === this.favourite(p) && p.favSnack !== s.id;
          this.setAct(p, 'eat', fav ? 'hop_joy' : 'wiggle', fav ? 0.9 : 0.18);
          if (fav && s) {
            p.favSnack = s.id;
            p.favAt = this.time;
            p.eyes = 1;
            this.heart(p, true);
            this.events.push({ type: 'fav', x: p.x, z: p.z });
          }
          p.step = 0;
          if (Math.hypot(p.tx - p.x, p.tz - p.z) < 0.13 * this.kh) {
            p.x = p.tx;
            p.z = p.tz;
          } else {
            // held up a step short of it: it eats from here
            p.tx = p.x;
            p.tz = p.z;
          }
        } else this.decide(p);
        return;
      case 'queue':
        this.setAct(p, 'queue', 'wiggle', 0.3 + this.random() * 0.5);
        return;
      case 'want':
        this.setAct(p, 'want', 'look_up', 3 + this.random() * 3);
        p.eyes = 1;
        return;
      case 'napgo':
        // at the middle without a spot yet (rare): it claims one first
        if (p.spot === -1 && this.napping && this.time - p.at < 30) {
          this.napClaim(p, this.time);
          if (p.spot >= 0) return;
        }
        // it turns round and lies down (the snuggle, on the way to curl_sleep)
        this.setAct(p, 'nap', 'curl_sleep', 0);
        if (!this.solid(p.tx, p.tz)) {
          p.x = p.tx;
          p.z = p.tz;
        }
        return;
      case 'cuddle': {
        const q = this.byId(p.partner);
        // held up on the way, or the friend went off: never mind
        if (!q || q.act !== 'cuddle' || q.partner !== p.id || Math.hypot(q.x - p.x, q.z - p.z) > 1.3 * CUDDLE_GAP * this.kh) {
          if (q && q.act === 'cuddle' && q.partner === p.id) this.decide(q);
          this.decide(p);
          return;
        }
        // side by side, both facing the way q does, leaning in
        const dur = Math.max(2, p.until - this.time);
        const yaw = Number.isNaN(q.face) ? q.yaw : q.face;
        this.snuggle(p, q, yaw, dur);
        this.snuggle(q, p, yaw, dur);
        if (this.random() < 0.5) this.heart(p, false);
        return;
      }
      case 'bonk': {
        const q = this.byId(p.partner);
        p.step = 1;
        if (q && q.step === 1) {
          // both there: heads together
          this.setAct(p, 'bonk', 'bonk', 1.5);
          this.setAct(q, 'bonk', 'bonk', 1.5);
          p.step = q.step = 2;
          p.face = Math.atan2(q.x - p.x, q.z - p.z);
          q.face = Math.atan2(p.x - q.x, p.z - q.z);
          this.knockBack(p, q);
          this.knockBack(q, p);
          this.events.push({ type: 'bonk', x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 });
        } else {
          // the other is not there yet: it bounces on its toes, waiting
          this.setAct(p, 'bonk', 'wiggle', 1.2);
          p.step = 1;
        }
        return;
      }
      case 'zoom':
      case 'flee':
        if (this.time < p.until) this.zoomTarget(p);
        else this.decide(p);
        return;
      case 'chase': {
        const b = this.ball;
        if (!b) return this.decide(p);
        // bat it away
        const a = Math.atan2(b.z - p.z, b.x - p.x) + (this.random() - 0.5) * 0.9;
        const v = 2.2 + this.random() * 2.2;
        b.vx = Math.cos(a) * v;
        b.vz = Math.sin(a) * v;
        this.setAct(p, 'bat', 'pounce', 0.26);
        this.events.push({ type: 'bat', x: b.x, z: b.z });
        if (b.kind === BALL_MOUSE) {
          b.head = a;
          if (this.time - b.batAt > 0.5) this.events.push({ type: 'sound', id: 'sfx.mouse.squeak' });
          b.batAt = this.time;
        }
        return;
      }
      case 'wand':
        if (p.clip === 'pounce') {
          this.setAct(p, 'wand', 'wiggle', 0.3 + this.random() * 0.3);
          if (this.random() < 0.25) this.events.push({ type: 'sound', id: 'vox.chirp' });
        } else {
          this.setAct(p, 'wand', 'wiggle', 0.35 + this.random() * 0.35);
        }
        return;
      case 'enter':
        if (this.random() < 0.3) this.events.push({ type: 'sound', id: 'vox.mew.short' });
        this.decide(p);
        return;
      case 'leave':
        p.gone = true;
        return;
      case 'tomilk': {
        const w = this.bowlById(p.bowl);
        if (!w || w.milk <= 0.05 || p.seat < 0 || w.seats[p.seat] !== p.id || Math.hypot(p.tx - p.x, p.tz - p.z) > 0.3 * this.kh) {
          this.decide(p);
          return;
        }
        p.x = p.tx;
        p.z = p.tz;
        this.setAct(p, 'drink', 'lap', 3 + this.random() * 3);
        this.events.push({ type: 'sound', id: 'sfx.eat.cream' });
        return;
      }
      case 'tobasket': {
        const b = this.basketById(p.basket);
        if (b && p.seat >= 0 && b.seats[p.seat] === p.id) this.hopIn(p, b, p.seat);
        else this.decide(p);
        return;
      }
      case 'hopin': {
        const b = this.basketById(p.basket);
        if (!b) {
          this.hopOut(p);
          return;
        }
        p.y = b.box ? BOX_FLOOR : BASKET_FLOOR;
        b.bumpAt = this.time;
        const k = this.random();
        // a box is for peeking out of (and now and then a doze); a basket for a snooze
        const clip = b.box ? (k < 0.35 ? 'peek_knead' : k < 0.65 ? 'look_up' : k < 0.85 ? 'idle' : 'doze') : k < 0.55 ? 'curl_sleep' : k < 0.8 ? 'peek_knead' : 'look_up';
        this.setAct(p, 'inbasket', clip, 7 + this.random() * 10);
        p.eyes = clip === 'curl_sleep' || clip === 'doze' ? 2 : clip === 'look_up' ? 4 : 1;
        p.peekAt = this.time + 1.5 + this.random();
        this.events.push({ type: 'sound', id: b.box ? 'sfx.pounce' : 'sfx.basket.land' });
        return;
      }
      case 'hopout':
        p.y = 0;
        if (p.step === NEWCOMER) {
          // a friend, just out of its parcel: hello! It hops for joy, facing the player
          this.setAct(p, 'hop', 'hop_joy', 1.7);
          p.step = 0;
          p.face = 0;
          p.eyes = 1;
          this.heart(p, true);
          this.events.push({ type: 'door', x: p.x, z: p.z, what: 'out', k: p.slot - POOL });
          return;
        }
        this.decide(p);
        return;
      case 'bubble':
        // under it: look up (think decides: a hop if it is low enough)
        this.setAct(p, 'bubble', 'look_up', 0.05);
        p.eyes = 4;
        return;
      default:
        this.decide(p);
    }
  }

  private byId(id: number): Pet | null {
    for (const p of this.kittens) if (p.id === id && !p.gone) return p;
    return null;
  }

  /** The kittens near (x, z), by the buckets of the last separation (indices into `kittens`). */
  private nearOut: number[] = [];
  private near(x: number, z: number, r = 1): number[] {
    const out = this.nearOut;
    out.length = 0;
    const b = this.bucketSize;
    const r2 = r * r;
    const k0 = Math.floor(x / b) - Math.ceil(r / b);
    const k1 = Math.floor(x / b) + Math.ceil(r / b);
    const l0 = Math.floor(z / b) - Math.ceil(r / b);
    const l1 = Math.floor(z / b) + Math.ceil(r / b);
    for (let k = k0; k <= k1; k++) {
      for (let l = l0; l <= l1; l++) {
        const list = this.bucket.get(k * 4096 + l);
        if (!list) continue;
        for (const i of list) {
          const p = this.kittens[i];
          if (!p || p.gone) continue;
          const dx = p.x - x;
          const dz = p.z - z;
          if (dx * dx + dz * dz <= r2) out.push(i);
        }
      }
    }
    return out.slice();
  }

  private get bucketSize(): number {
    // (every pair near enough for their heads to meet is in neighbouring buckets: separate())
    return (HEAD_GAP + 2 * HEAD_AHEAD + 0.02) * this.kh;
  }

  /**
   * Kittens never stand in one another: the ones that can move give way (eaters, nappers and the held stay). Pushed
   * from several sides at once a kitten still moves no faster than it runs (it used to jump a third of its length in
   * one frame at a crowded snack).
   */
  private separate(): void {
    for (const p of this.kittens) {
      p.preX = p.x;
      p.preZ = p.z;
    }
    this.giveWay();
    const most = 0.19 * this.kh;
    for (const p of this.kittens) {
      const dx = p.x - p.preX;
      const dz = p.z - p.preZ;
      const d = Math.hypot(dx, dz);
      if (d <= most) continue;
      const x = p.preX + (dx / d) * most;
      const z = p.preZ + (dz / d) * most;
      if (this.solid(x, z) || this.walled(x, z)) continue;
      p.x = x;
      p.z = z;
    }
  }

  private giveWay(): void {
    const b = this.bucketSize;
    this.bucket.clear();
    const ks = this.kittens;
    for (let i = 0; i < ks.length; i++) {
      const p = ks[i];
      if (p.gone) continue;
      const key = Math.floor(p.x / b) * 4096 + Math.floor(p.z / b);
      let list = this.bucket.get(key);
      if (!list) this.bucket.set(key, (list = []));
      list.push(i);
    }
    const S = 0.8 * this.kh;
    const HO = HEAD_AHEAD * this.kh;
    const HS = HEAD_GAP * this.kh;
    // nearer than this two heads may meet
    const H2 = (HS + 2 * HO) ** 2;
    const weight = (p: Pet) =>
      p.act === 'eat' || p.act === 'drink' || p.act === 'nap' || p.act === 'held' || p.act === 'drop' || p.act === 'bonk' || p.act === 'pet' ? 0
        : p.act === 'seek' ? 0.15
          // stepping into its place at a bowl or a basket: it nudges the sitters aside (they would block it for good)
          : (p.act === 'tomilk' || p.act === 'tobasket') && Math.hypot(p.tx - p.x, p.tz - p.z) < 1.0 * this.kh ? 0.1
            : p.act === 'sleep' || p.act === 'cuddle' ? 0.3
              : 1;
    const onTable = (p: Pet) => p.act !== 'held' && p.act !== 'leave' && p.act !== 'naphop' && p.act !== 'hopoff' && !this.inBasket(p) && (p.act !== 'enter' || (p.x >= this.minX && p.x <= this.maxX));
    for (let i = 0; i < ks.length; i++) {
      const p = ks[i];
      if (p.gone || !onTable(p)) continue;
      const kx = Math.floor(p.x / b);
      const kz = Math.floor(p.z / b);
      for (let k = kx - 1; k <= kx + 1; k++) {
        for (let l = kz - 1; l <= kz + 1; l++) {
          const list = this.bucket.get(k * 4096 + l);
          if (!list) continue;
          for (const j of list) {
            if (j <= i) continue;
            const q = ks[j];
            if (q.gone || !onTable(q)) continue;
            // a bonking pair meets head to head on purpose (a cuddling one sits side by side, as far apart as anyone)
            if (p.act === 'bonk' && p.partner === q.id) continue;
            // the heap itself may squish (soft, cuddly): kittens lying down or settling into their spots let each other
            // well in, but never through each other (a third of a kitten apart at least); on the way there they keep apart
            // and step round the sleepers
            const settle = this.settling(p) && this.settling(q);
            const dx = q.x - p.x;
            const dz = q.z - p.z;
            const d2 = dx * dx + dz * dz;
            // nap time: closer, as they press into the heap (soft and squishy, never head-on through each other)
            const pile = (p.act === 'napgo' || p.act === 'nap') && (q.act === 'napgo' || q.act === 'nap');
            const Sp = settle ? 0.34 * this.kh : pile ? 0.55 * this.kh : S;
            if (d2 >= Sp * Sp && (pile || d2 >= H2)) continue;
            const wp = weight(p);
            const wq = weight(q);
            if (wp + wq <= 0) continue;
            if (d2 < Sp * Sp) {
              const d = Math.sqrt(d2) || 1e-4;
              const ux = d2 > 1e-8 ? dx / d : Math.cos(i * 2.4);
              const uz = d2 > 1e-8 ? dz / d : Math.sin(i * 2.4);
              this.shove(p, q, ux, uz, Math.min(Sp - d, 0.06 * this.kh * 4), wp, wq);
            }
            if (pile) continue;
            // and their heads (at nap time not: the pile is as it was): two that face each other
            // stop forehead to forehead instead of nose into nose (owner, 2026-12-06: "very close face to face positions
            // (clipping into each other slightly) and it kind of looks like they are making out")
            const hx = q.x + Math.sin(q.yaw) * HO - p.x - Math.sin(p.yaw) * HO;
            const hz = q.z + Math.cos(q.yaw) * HO - p.z - Math.cos(p.yaw) * HO;
            const h2 = hx * hx + hz * hz;
            if (h2 >= HS * HS) continue;
            const h = Math.sqrt(h2);
            if (h < 1e-6) continue;
            this.shove(p, q, hx / h, hz / h, Math.min(HS - h, 0.06 * this.kh * 2), wp, wq);
          }
        }
      }
    }
    // nobody stands in a milk bowl or a basket (their solid cells are blocky: a kitten could slip into the rim)
    if (!this.bowls.length && !this.baskets.length && !this.door) return;
    for (const p of ks) {
      if (p.gone || !onTable(p)) continue;
      // the ring round a bowl where they lap is for the drinkers (and the ones on their way): the rest keep outside it
      const milk = p.act === 'drink' || p.act === 'tomilk';
      for (const w of this.bowls) this.keepOut(p, w.x, w.z, BOWL_R + (milk ? 0.2 : 0.62) * this.kh);
      for (const b of this.baskets) this.keepOut(p, b.x, b.z, BASKET_R + 0.15 * this.kh);
      if (this.door) this.keepOut(p, this.door.x, this.door.z, DOOR_R * 1.2 + 0.2 * this.kh);
    }
  }

  /**
   * p and q pushed apart along (ux, uz) (p to q) by o in all, shared by their weights; never into food, a basket or a
   * milk bowl, or off the table.
   */
  private shove(p: Pet, q: Pet, ux: number, uz: number, o: number, wp: number, wq: number): void {
    const sp = (o * wp) / (wp + wq);
    const sq = (o * wq) / (wp + wq);
    const px = p.x - ux * sp;
    const pz = p.z - uz * sp;
    if (!this.solid(px, pz) && !this.walled(px, pz)) {
      p.x = Math.max(this.minX, Math.min(this.maxX, px));
      p.z = Math.max(this.minZ, Math.min(this.maxZ, pz));
    }
    const qx = q.x + ux * sq;
    const qz = q.z + uz * sq;
    if (!this.solid(qx, qz) && !this.walled(qx, qz)) {
      q.x = Math.max(this.minX, Math.min(this.maxX, qx));
      q.z = Math.max(this.minZ, Math.min(this.maxZ, qz));
    }
  }

  /** (x, z) inside a basket or a milk bowl (their round walls: the solid cells are blocky). */
  private walled(x: number, z: number): boolean {
    for (const b of this.baskets) if ((x - b.x) ** 2 + (z - b.z) ** 2 < BASKET_R * BASKET_R) return true;
    for (const w of this.bowls) if ((x - w.x) ** 2 + (z - w.z) ** 2 < BOWL_R * BOWL_R) return true;
    return !!this.door && Math.abs(x - this.door.x) < DOOR_R && Math.abs(z - this.door.z) < DOOR_R;
  }

  /** p inside the circle (cx, cz, R): out to its edge, straight away from the middle. */
  private keepOut(p: Pet, cx: number, cz: number, R: number): void {
    const dx = p.x - cx;
    const dz = p.z - cz;
    const d = Math.hypot(dx, dz);
    if (d >= R) return;
    // out to the rim, a little a frame (never a jump)
    const a = d > 1e-4 ? Math.atan2(dz, dx) : this.random() * TAU;
    const k = Math.min(1, (0.1 * this.kh) / (R - d));
    const x = Math.max(this.minX, Math.min(this.maxX, p.x + (cx + Math.cos(a) * R - p.x) * k));
    const z = Math.max(this.minZ, Math.min(this.maxZ, p.z + (cz + Math.sin(a) * R - p.z) * k));
    if (this.solid(x, z)) return;
    p.x = x;
    p.z = z;
  }
}
