/**
 * The stage: the level as a lit 3D diorama, built only from the asset kit (registry ids). It never asks the rules
 * anything during a frame: it samples the director's timelines and the controller's lanes, and the juice table calls
 * its effect methods. Pattern: src/lab/beauty.ts.
 */
import * as THREE from 'three';
import type { BlockField } from '../assets/art/blocks.ts';
import { type CritterState, type Critters } from '../assets/art/critters.ts';
import { EYES } from '../assets/art/kittenClips.ts';
import type { Ground } from '../assets/art/ground.ts';
import { BASKET_FLOOR, LAYOUT, basketFit, cellToWorld, frameCamera, kittenHeight, laneToWorld, pileAwake, pileClip, pileEaters, pileSeat, pileShown, pushIn, slotToWorld } from '../assets/art/layout.ts';
import type { Tier } from '../assets/art/lighting.ts';
import type { Look } from '../assets/art/look.ts';
import type { Badges, Baskets, Cushions } from '../assets/art/props.ts';
import { CUSHION_STATE } from '../assets/art/props.ts';
import type { WorldSet } from '../assets/art/sets.ts';
import type { FxId, Vfx } from '../assets/art/vfx.ts';
import { FLAVOURS } from '../assets/palette.ts';
import { ASSETS } from '../assets/registry.ts';
import type { Controller } from './controller.ts';
import { BASKET_RIM, BASKET_WALL, CORRIDOR_Z, type Director, KITTEN_RADIUS, KITTEN_SPACING, type Seg, type VBasket, type VKitten, WALL_BAND, WALL_FOOT, hopAhead, hopAheadAt, wallCross, wallJump, wallOut } from './director.ts';
import { alongPath, pathLength } from './paths.ts';
import { type SeatLike, hyp, settleHeights } from './basketpile.ts';
import { type Celebrant, WALK, WALK_FROM, ZOOM_DUR, ZOOM_EASE, ZOOM_END, angleTo, celebrant, enterTime, hungarian, planPile, windAt, zoomSpin } from './pile.ts';
import { Gather, type Run, ringSpots } from './gather.ts';
import type { LevelData } from './levels.ts';
import { FRIEND_COLOR, FRIENDS } from '../assets/friends.ts';
import { BALL_MOUSE, BOWL_R, DOOR_LEAP, LULLABY, POOL, type Pet, ROOM_COLOURS, type Room, TUMMY } from './playroom.ts';
import { type Posed, clipLength, poseAt, poseStep, poseTo, posed } from './pose.ts';

/** the milk bowls' glazes: pink, mint, sky, butter; then the five worlds' (a set of pictures complete: caramel, apple
 * green, tea blue, candy lilac, cocoa red) */
const BOWL_TINTS = [0xff8fba, 0x5fd3b0, 0x7cb8f2, 0xffcf5c, 0xe8a55a, 0x7cc46a, 0x7fa8e8, 0xb98ce8, 0xe85a5a];
import type { Toys } from '../assets/art/toys.ts';
import { TUNING } from './tuning.ts';

const LANE_ROWS = 4;
/** One thing a kitten on the title or in the album does, and for how long (seconds). */
type Step = readonly [clip: string, seconds: number];
/** A kitten on the title or in the album: its pose, the steps it is on (none: asleep), and the way it faces. */
interface Actor {
  p: Posed;
  steps: readonly Step[];
  k: number;
  until: number;
  yaw: number;
  /** the time of its walking clip, by the ground it covers (the treat) */
  walk: number;
}
/** Title: what a poked kitten does, in turn (kittens in the big basket do not run zoomies), before it lies down again. */
const POKES: { steps: Step[]; sound: string; fx: FxId; color: number; basket: boolean }[] = [
  { steps: [['pet', 0.7], ['purr', 2.0], ['loaf', 2.5]], sound: 'vox.purr', fx: 'fx.heart', color: 0xff7fb0, basket: true },
  { steps: [['hop_joy', 0.5], ['hop_joy', 0.5], ['look_up', 1.4]], sound: 'vox.chirp', fx: 'fx.note', color: 0xffc94d, basket: true },
  { steps: [['zoomies', 1.4], ['look_up', 1.0], ['loaf', 2.0]], sound: 'vox.trill', fx: 'fx.pawtrail', color: 0xffffff, basket: false },
  { steps: [['yawn', 1.6], ['stretch', 0.9], ['loaf', 2.0]], sound: 'vox.yawn', fx: 'fx.sparkle', color: 0xffffff, basket: true },
  { steps: [['groom', 2.9], ['loaf', 2.5]], sound: 'vox.mew.short', fx: 'fx.sparkle', color: 0xffffff, basket: true },
  { steps: [['cuddle', 1.6], ['purr', 1.6]], sound: 'vox.purr', fx: 'fx.heart', color: 0xff7fb0, basket: true },
];
/** ... and what one does that wakes by itself */
const STIRS: Step[][] = [
  [['look_up', 1.4], ['loaf', 3]], [['yawn', 1.6], ['loaf', 4]], [['stretch', 0.9], ['groom', 2.9], ['loaf', 2.5]], [['peek_knead', 2.4]], [['ear_flick', 0.7], ['loaf', 3.5]],
];
/** the title's and the album's kittens, until friends have moved in (setCast) */
const CAST = [8, 3, 5, 1, 6, 12, 10];
/** Title: a treat on the floor and the kitten fetching it (times in seconds from at, in order) */
type Chase = { i: number; tx: number; tz: number; pts: number[]; at: number; wake: number; run: number; eat: number; joy: number; walk: number; spark: number; crumbs: boolean; heart: boolean };
/** A bowl kitten jumping out to join the win (docs/09 "Bowl kittens join the pile"). */
interface Hopper {
  b: VBasket;
  /** its seat in its bowl's pile, and the pile's size */
  seat: number;
  n: number;
  /** when it jumps (seconds since the win), and its way: its seat, the foot of the wall, then its place on the rings */
  go: number;
  pts: number[];
  len: number;
  /** asleep in its bowl until it wakes (a dozer, or an eater home from a full bowl) */
  asleep: boolean;
  jumped: boolean;
  /** an eater (a kitten of the director) and its index in the basket; dozers have none */
  k?: VKitten;
  ki: number;
  /** still jumping into its bowl at the win: it lands then (seconds since the win), 0 when it was in already */
  land: number;
}
/** Title: the big basket, as a circle kittens walk round (centre z = TITLE_Z) */
const TITLE_BASKET_R = 1.3;
/** Title: a kitten's size there, and its trotting and waddling pace (world units per second; no faster) */
const TITLE_KH = 1.35;
const TITLE_TROT = 4;
const TITLE_WADDLE = 2.2;

/** directions a shuffling kitten tries when straight away is toward the food (radians off its push) */
const NUDGE_TURNS = [0, 0.8, -0.8, 1.57, -1.57, 2.3, -2.3];

/** what a kitten does while it waits its turn out on the board */
const WAIT_CLIPS = ['idle', 'peek_knead', 'look_up'];

/** smoothstep of u over 0..1, clamped */
const smooth01 = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/**
 * How far along the way from (sx, sz) (inside the circle of radius rad round (cx, cz)) to (px, pz) it crosses that
 * circle on the way out (0..1).
 */
const crossAt = (cx: number, cz: number, sx: number, sz: number, px: number, pz: number, rad: number): number => {
  const dx = px - sx;
  const dz = pz - sz;
  const fx = sx - cx;
  const fz = sz - cz;
  const a = dx * dx + dz * dz;
  const b = fx * dx + fz * dz;
  const c = fx * fx + fz * fz - rad * rad;
  return a > 1e-12 ? Math.max(0, Math.min(1, (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a)) : 0;
};
/** 0..1 from an integer, the same every time */
const hash01 = (i: number): number => { const h = Math.sin(i * 127.1 + 3.7) * 43758.5453; return h - Math.floor(h); };

/** Mama's heading at rest: toward the board, a little toward the camera so her face shows */
const MAMA_YAW = -0.32;
/**
 * What Mama does while she rests (owner, 2026-11-28: "Mama needs a ton more polish"): clip (a look is a glance over her
 * rest), weight, and the fewest seconds between two of it.
 */
const MAMA_IDLES: [string, number, number][] = [
  ['ear_flick', 3, 0], ['tail_swish', 3, 0], ['look_down', 2.5, 0], ['look_up', 1, 0], ['groom', 2, 25], ['slow_blink', 1.2, 20],
  ['head_tilt', 1.2, 8], ['head_tilt2', 1.2, 8], ['tail_thump', 1.5, 10], ['sniff', 1.5, 12], ['yawn', 1, 40], ['stretch', 0.6, 60],
];
/** 0 to 1 with a little overshoot at the end (a pop) */
const backOut = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);

/** the fastest a crowd shuffle (stepping apart, side by side) moves a kitten, kitten heights a second: never a snap */
const SHUFFLE_PACE = 6;
/** the win's kittens run this much faster than a kitten in play (excited) */
const WIN_RUN = 1.5;
/** the fastest a kitten of the win goes, units a second (the zoomies: 2.4 radians a second round the outer rings) */
const WIN_TOP = 16.5;
/** ... and a kitten is never drawn moving faster than this times its top pace, shifts and all (owner: "so fast") */
const PACE_SLACK = 1.1;
/**
 * A head bonk (docs/09_JUICE_CHECKLIST.md "Head bonk" and "made hard to miss"; director seconds): the pair freezes on
 * the touch for BONK_FREEZE, then plays the bonk clip (BONK long); it stands still for BONK_HOLD in all.
 */
const BONK_FREEZE = 0.07;
const BONK = 1.5;
const BONK_HOLD = BONK_FREEZE + BONK;
/** the fewest head bonks a level has (owner, 2026-11-27) */
const BONKS_PER_LEVEL = 3;
/** after a bonk, a kitten walking on steps aside from the one it bonked for this long */
const BONK_PASS = 1.2;

/** A kitten's on-screen extras that persist from frame to frame: its shuffle offset, hop, and head-bonk state. */
interface CrowdOff {
  x: number;
  z: number;
  /** the heading drawn (eased toward its timeline's), the frame it was last drawn; the pose it was in (clip, time),
   * and the one it is fading from (fc, ft) since fa (render time) */
  sy: number;
  sf: number;
  lc: string;
  lt: number;
  fc: string;
  ft: number;
  fa: number;
  /** how much of the shuffle offset is applied (0..1): eased, so a kitten never snaps sideways */
  on: number;
  /** the shift drawn (x, z): follows off * on at no more than SHUFFLE_PACE */
  ax: number;
  az: number;
  /** the bonk's step drawn (x, z), eased the same way */
  bx: number;
  bz: number;
  /** where its timeline put it last frame (px, pz) and in which frame (pf); how far it is drawn moving this frame so
   * far (vx, vz: its timeline, then the shifts on top), which the shifts may not take past PACE_SLACK x its top pace */
  px: number;
  pz: number;
  pf: number;
  vx: number;
  vz: number;
  lift: number;
  /** director time its bonk started (-Infinity: none), pushed back along (rx, rz), sliding (1) or not (0), facing yaw */
  bonkAt: number;
  rx: number;
  rz: number;
  slide: number;
  yaw: number;
  /** the kitten it is about to bonk (eyes wide), the last one it rolled the dice with and when, and its cooldown */
  plan: VKitten | null;
  rolled: VKitten | null;
  rolledAt: number;
  next: number;
  /** the kitten it bonked: it steps aside from that one while they pass */
  pass: VKitten | null;
  /** its pose at the touch (held for BONK_FREEZE), whether it bonked in its basket, its halo shown */
  fClip: string;
  fTime: number;
  fClipB: string | undefined;
  fTimeB: number;
  fBlend: number;
  home: boolean;
  halo: boolean;
  /** a bonk next to it: wide eyes until then (render time) */
  wideUntil: number;
}
/** the title's basket of sleeping kittens sits here on the board */
const TITLE_Z = 1.2;
const v = new THREE.Vector3();
const w2 = new THREE.Vector3();

export type StageMode = 'play' | 'win' | 'jam' | 'title' | 'album' | 'empty' | 'playroom';


export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  look!: Look;
  tier!: Tier;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(28, 0.5, 1, 300);
  private blocks!: BlockField;
  private ground!: Ground;
  private set: WorldSet | null = null;
  private setWorldId = 0;
  private beans!: Critters;
  private mama!: Critters;
  private baskets!: Baskets;
  private cushions!: Cushions;
  private toys!: Toys;
  /** the Playroom (docs/12_PLAYROOM.md) while it is shown, the version of its snacks laid out, the wand's last sparkle */
  playroom: Room | null = null;
  private roomVersion = -1;
  /** the nap close-up, eased (0..1) */
  private napEase = 0;
  /** the Playroom's camera as asked (roomView) and as it is (eased toward it) */
  roomZoom = 1;
  roomFx = 0;
  roomFz = LAYOUT.pictureZ + 0.9;
  private camZoom = 1;
  private camFx = 0;
  private camFz = LAYOUT.pictureZ + 0.9;
  private wandFxAt = 0;
  /** the music box: its crank's and its dancer's turn, when the last note rose */
  private musicCrank = 0;
  private musicSpin = 0;
  private noteAt = 0;
  private badges!: Badges;
  vfx!: Vfx;

  level: LevelData | null = null;
  ctrl: Controller | null = null;
  dir: Director | null = null;
  world = 1;
  mode: StageMode = 'empty';
  modeAt = 0;
  time = 0;
  aspect = 0.5;
  reducedMotion = false;
  symbols = false;
  cvd = false;

  private kh = 1;
  private fit = 3;
  private slide: number[] = [];
  private heads: number[] = [];
  private press = { lane: -1, at: -10 };
  private shake = { lane: -1, at: -10 };
  private cushionFlash = -10;
  private landAt = new Map<number, number>();
  private badgePop = new Map<number, number>();
  /** kitten (basket id * 16 + index) -> when it sneezed */
  private acts = new Map<number, number>();
  /** where the action is (x), for Mama's head */
  private actionX = 0;
  /** cushion row spacing changes (spare cushion): slides from the old count */
  private slotsFrom = 0;
  private slotsAt = -10;
  /** director time of the spare cushion (the pieces planned from then have the new cushion places) */
  private slotsNow = Infinity;
  private mamaYaw = MAMA_YAW;
  private peekLane = -1;
  private peekWait = false;
  private peekCells: number[] = [];
  private peekSpark = 0;
  /**
   * Mama (Fable's spec, docs/09_JUICE_CHECKLIST.md "Mama"; owner, 2026-11-27: "it looks really stiff and unrealistic"):
   * her base clip and when it began, the one she is fading from, the fade, a change waiting for her head to come back
   * (or for its moment), her head look (look_left / look_right over `loaf`), an idle glance, and the idle clock.
   */
  private mamaClip = 'loaf';
  private mamaClipAt = 0;
  private mamaFrom = 'loaf';
  private mamaFromAt = 0;
  private mamaFadeAt = -10;
  private mamaFade = 0.35;
  private mamaPending = '';
  private mamaLater = { id: '', at: Infinity, fromLoaf: false };
  private lookClip = 'look_left';
  private lookBlend = 0;
  private lookHeld = 0;
  private lookHeldAt = -10;
  private lookSetAt = -10;
  /** the last tap or bite (her head turns back to rest 4 s after) */
  private actAt = -10;
  private glance = { clip: '', at: -10, hold: 0 };
  private idleAt = 8;
  /** her idles (MAMA_IDLES): when each was last done, and the last one */
  private idleTimes = MAMA_IDLES.map(() => -1e9);
  private idlePrev = -1;
  /** when her next Z rises while she dozes, when a purr ends, when a finger last petted her */
  private zzzAt = 0;
  private purrTo = Infinity;
  private pettedAt = -10;
  private mamaBonkAt = -10;
  /** it was nap time in the last frame */
  private mamaNight = false;
  private mamaT = 0;
  private mamaState: CritterState = { x: 0, y: 0, z: 0, yaw: 0, scale: 2.5, color: 12, clip: 'loaf', time: 0 };
  private celebrants: Celebrant[] = [];
  /** the win's bowl kittens that jump out and join, by celebrant */
  private hoppers = new Map<Celebrant, Hopper>();
  /** per bowl at a win: for each pile seat, when its kitten jumps out (seconds since the win), or -1: it stays */
  private winSeats = new Map<number, number[]>();
  /** the director's time at the win: a bowl that had not begun to slide off by then stays */
  private winNow = Infinity;
  private winJumped = false;
  /** when this win's zoomies end (seconds since the win): ZOOM_DUR after the last kitten is on its place (gather.ts) */
  zoomEnd = ZOOM_END;
  private sad = -1;
  private hintLane = -1;
  private hintAt = -10;
  private hintHops = 1;
  /** a kitten of this lane's front basket yawns (nobody has played for a while) */
  private yawnLane = -1;
  private yawnedAt = -10;
  /** sleepy baskets in the lanes (docs/02 section 2.10), by lane * 64 + place: baskets it still sleeps through, and when
   * that last changed, and when it fell asleep or woke */
  private naps = new Map<number, { left: number; at: number; turnAt: number }>();
  /** a sleepy basket was tapped: it stirs */
  private grumble = { lane: -1, at: -10 };
  /** a sleepy front basket woke (main.ts: a yawn, a chirp) */
  onWake: ((lane: number) => void) | null = null;
  /** album: slow orbit angle */
  albumAngle = 0;
  /** the kittens of the title and the album (what each does: pose.ts), how often each was poked, who they are */
  private actors: Actor[] = [];
  private tPokes: number[] = [];
  private cast: { color: number; slot: number }[] = CAST.map((color) => ({ color, slot: -1 }));
  private spot = { x: 0, z: 0, basket: false };
  /** friends who join the win's party (places in FRIENDS: main.ts) */
  guests: number[] = [];
  /** the finely modelled kittens, for screens that show them large (critters.ts 'hero') */
  private heroes!: Critters;
  private nextStir = 0;
  /** title: a treat on the floor and the kitten that trots over for it */
  private chase: Chase | null = null;
  private cs: CritterState = { x: 0, y: 0, z: 0, yaw: 0, scale: 1, color: 1, clip: 'idle', time: 0 };
  /** set by sampleKitten: how freely the kitten may be nudged aside (0 in or at its basket, a little while eating) */
  private mob = 0;
  /** this frame's kittens from the baskets, before drawing (spread()) */
  private crowd: CritterState[] = [];
  private crowdK: VKitten[] = [];
  private crowdMob = new Float32Array(64);
  private crowdX = new Float32Array(64);
  private crowdZ = new Float32Array(64);
  private crowdOff = new WeakMap<VKitten, CrowdOff>();
  private crowdMove = new Uint8Array(64);
  private crowdKey = new Int32Array(64);
  private crowdLift = new Float32Array(64);
  private crowdDuck = new Float32Array(64);
  /** for head bonks: each crowd kitten's basket and number, and its slack (s it waits on before its next beat) */
  private crowdB: VBasket[] = [];
  private crowdI = new Int32Array(64);
  private crowdSlack = new Float32Array(64);
  private crowdOffs: CrowdOff[] = [];
  private boopAt = 0;
  /** set by sampleKitten: the kitten is walking or running (it hops over others; standing ones shuffle) */
  private moving = false;
  /** set by sampleKitten: how long it still waits where it stands (0 when it is not waiting) */
  private slack = 0;
  /** the last head bonk (render time) and a heart that follows one */
  private bonkLast = -Infinity;
  /** head bonks in this level, and the level's blocks (for the quota) */
  levelBonks = 0;
  private levelBlocks = 1;
  /** render time the level opened (the first bonk falls in its first 20 s) */
  private levelAt = 0;
  /** director time of the previous bonk check (to spot a kitten that has just jumped home) */
  private bonkPrev = 0;

  /**
   * Bonks this level should have had by now (owner, 2026-11-27: "I want them to bonk minimum 3 times per level"): one by
   * 28% of the picture eaten, two by 57%, three by 85%.
   */
  bonksDue(): number {
    if (!this.dir) return 0;
    const eaten = 1 - this.dir.viewBlocks / Math.max(1, this.levelBlocks);
    return Math.min(BONKS_PER_LEVEL, Math.ceil(BONKS_PER_LEVEL * Math.min(1, eaten / 0.85) - 1e-9));
  }
  private bonkHeart = { at: Infinity, x: 0, y: 0, z: 0 };
  /** a head bonk happened (main plays its sound and buzz) */
  onBonk: (() => void) | null = null;
  /**
   * Your kittens in the levels (docs/13 phase 2): the Playroom's pool as saved (outfit = dress * 8 + tint, and name,
   * per slot), each cushion's basket key (a basket rebuilt on its cushion by a rewind keeps its kittens), the named
   * kittens already shown this level, and the names to show this frame (main.ts draws them).
   */
  private poolDress: ArrayLike<number> = [];
  private poolNames: readonly string[] = [];
  private cushionKey: number[] = [];
  private tagAt = new WeakMap<VKitten, number>();
  readonly nameTags: { id: number; name: string; x: number; y: number; z: number; alpha: number }[] = [];
  nameCount = 0;
  /** a bowl kitten jumps out to join the win (main.ts plays it); `first`: the first of this win */
  onWinJump: ((first: boolean) => void) | null = null;

  /** Seconds since the win (or since the stage's mode last changed). */
  get winTime(): number {
    return this.time - this.modeAt;
  }

  /**
   * At a win no bowl slides off the table any more (docs/09 "Bowl kittens join the pile"): one that had not begun to by
   * then stays, as an empty bed or with the kittens that sleep on in it.
   */
  staysAtWin(b: VBasket): boolean {
    return this.mode === 'win' && b.leaveAt >= this.winNow;
  }
  /** frames with two or more kittens out, and those where two still overlap on the ground (the check) */
  crowdStats = { frames: 0, overlaps: 0 };
  /**
   * The collision check (tools/bonk_probe.ts sets on; never in the game: a pass over every pair): frames with two or
   * more kittens out, and the pairs on the ground (not hopping) squished (closer than half a kitten) and head-on
   * (closer than 0.3 of one) summed over them; in the win the same per part (enter, zoomies, wind, walk, pile), the
   * pile's own pairs apart (they press into each other there).
   */
  overlapStats = { on: false, frames: 0, squish: 0, headOn: 0, win: new Map<string, number>() };
  private winPX = new Float32Array(0);
  private winPZ = new Float32Array(0);
  private winPY = new Float32Array(0);
  private winPart = new Uint8Array(0);
  /** the win's kittens standing still this frame (waiting to set off on the board, or on their places): 1 */
  private winStill = new Uint8Array(0);
  /**
   * The basket-wall check (scripted shots only, null in play): kitten frames over a basket's wall (its centre within
   * half its radius of the wall), those with its feet below the rim, and the deepest such dip in kitten heights
   */
  rimStats: { over: number; low: number; deepest: number } | null = null;
  /** the highest leapfrog hop this frame (0..1; scripted screenshots wait for one) */
  maxLift = 0;
  private seat = new THREE.Vector3();
  private bpos = { x: 0, y: 0, z: 0, squash: 1, on: true };
  private raycaster = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);
  private ndc = new THREE.Vector2();
  /** extra warm dim after a jam (0..1) */
  dim = 0;
  /** a chapter-opening camera move started at this render time */
  introAt = -10;
  /** checks only: the camera pushed in on a point (layout.ts pushIn) */
  debugCam: { focus: THREE.Vector3; amount: number } | null = null;

  constructor(renderer: THREE.WebGLRenderer, tier: Tier) {
    this.renderer = renderer;
    this.build(tier);
  }

  /** (Re)creates every system for a quality tier. */
  build(tier: Tier): void {
    if (this.look) this.disposeSystems();
    this.tier = tier;
    this.look = ASSETS['sys.look'](this.renderer, tier);
    this.blocks = ASSETS['sys.blocks'](this.look);
    this.ground = ASSETS['sys.ground'](this.look);
    this.beans = ASSETS['sys.kittens.bean'](this.look, 400);
    this.heroes = ASSETS['sys.kittens.hero'](this.look, 12);
    this.mama = ASSETS['sys.mama'](this.look);
    this.baskets = ASSETS['sys.baskets'](this.look, 64);
    this.cushions = ASSETS['sys.cushions'](this.look);
    this.badges = ASSETS['sys.badges']();
    this.vfx = ASSETS['sys.vfx'](this.look);
    this.toys = ASSETS['sys.toys'](this.look);
    this.scene.add(this.ground.object3d, this.blocks.object3d, this.beans.object3d, this.heroes.object3d, this.mama.object3d, this.baskets.object3d, this.cushions.object3d, this.toys.object3d, this.vfx.object3d);
    this.look.overlay.add(this.badges.object3d);
    this.setWorldId = 0;
    this.applyWorld(this.world);
    if (this.level) this.blocks.setPicture(this.level.rows, this.level.materials, { time: -10, cvd: this.cvd });
    this.blocks.setSymbols(this.symbols);
    this.syncPictureFromRules(false);
  }

  /** The graphics context came back: everything three.js keeps is uploaded again by itself, the painted table is not. */
  contextBack(): void {
    this.ground.invalidate();
  }

  private disposeSystems(): void {
    this.scene.clear();
    this.blocks.dispose();
    this.ground.dispose();
    this.beans.dispose();
    this.heroes.dispose();
    this.mama.dispose();
    this.baskets.dispose();
    this.cushions.dispose();
    this.badges.dispose();
    this.vfx.dispose();
    this.toys.dispose();
    this.set?.dispose();
    this.set = null;
    this.look.dispose();
  }

  applyWorld(world: number): void {
    this.world = world;
    this.look.setWorld(ASSETS['rig.worlds'][world - 1]);
    this.ground.setWorld(world);
    this.baskets.setWorld(world);
    this.cushions.setWorld(world);
    if (this.setWorldId !== world) {
      if (this.set) {
        this.scene.remove(this.set.object3d);
        this.set.dispose();
      }
      this.set = ASSETS['set.world'](this.look, world);
      this.scene.add(this.set.object3d);
      this.setWorldId = world;
    }
  }

  setSize(cssW: number, cssH: number, pixelRatio: number): void {
    this.aspect = cssW / Math.max(1, cssH);
    this.look.setSize(cssW, cssH, pixelRatio);
    frameCamera(this.camera, this.aspect);
  }

  setOptions(o: { symbols: boolean; cvd: boolean; reducedMotion: boolean }): void {
    const cvdChanged = o.cvd !== this.cvd;
    this.symbols = o.symbols;
    this.cvd = o.cvd;
    this.reducedMotion = o.reducedMotion;
    this.blocks.setSymbols(o.symbols);
    if (cvdChanged && this.level) {
      this.blocks.setPicture(this.level.rows, this.level.materials, { time: -10, cvd: this.cvd });
      this.syncPictureFromRules(false);
    }
  }

  /** Lays out a level. The blocks drop in row by row (juice 1). */
  load(level: LevelData, ctrl: Controller, dir: Director, dropIn = true, wave = false): void {
    // the same level again mid-play (graphics setting changed: the stage was rebuilt)
    const again = this.dir === dir && this.level === level;
    this.level = level;
    this.ctrl = ctrl;
    this.dir = dir;
    this.applyWorld(level.world);
    this.blocks.setPicture(level.rows, level.materials, { time: this.time + 0.1, dropIn: dropIn && !wave && !this.reducedMotion, cvd: this.cvd });
    // only the food still on screen: blocks already eaten stay gone (owner, 2026-11-27: changing graphics mid-level
    // brought the whole picture back, and kittens ran through it)
    for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) if (this.blocks.has(x, y) && dir.cellPop[y * level.w + x] <= dir.now) this.blocks.pop(x, y, -1e9);
    this.blocks.setSymbols(this.symbols);
    // a retry: the blocks pop back in a wave from the far row (juice 41)
    if (wave && !this.reducedMotion) for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) if (this.blocks.has(x, y)) this.blocks.restore(x, y, this.time + 0.05 + y * 0.022);
    this.ground.setPicture(this.blocks.w, this.blocks.h, this.blocks.cell, this.blocks.occupancy);
    this.ground.setTray(ctrl.slots);
    this.ground.setLanes(level.lanes.length);
    this.kh = kittenHeight(this.blocks.cell);
    this.beans.size = this.kh < 0.68 ? 'tiny' : 'normal';
    this.fit = basketFit(this.kh);
    this.slide = level.lanes.map(() => (dropIn ? 3 : 0));
    this.heads = ctrl.state.head.slice();
    this.landAt.clear();
    this.celebrants = [];
    if (!again) {
      this.levelBonks = 0;
      this.bonkLast = -Infinity;
      this.bonkPrev = 0;
      this.levelAt = this.time;
    }
    this.levelBlocks = Math.max(1, level.rows.join('').replace(/\./g, '').length);
    this.tagAt = new WeakMap();
    this.naps.clear();
    this.yawnLane = this.grumble.lane = -1;
    this.cushionKey.length = 0;
    this.peekLane = -1;
    this.sad = -1;
    this.dim = 0;
    this.setMode('play');
    // the level opens: Mama perks up, or has a good stretch (not on a chapter's first level: the camera starts on her
    // then, and she looks up)
    this.mamaSays(Math.random() < 0.4 ? 'stretch' : 'perk', 0.6);
    frameCamera(this.camera, this.aspect);
  }

  setMode(m: StageMode): void {
    this.mode = m;
    this.modeAt = this.time;
    if (m === 'win') this.startCelebration();
    if (m === 'play') {
      this.celebrants = [];
      this.hoppers.clear();
      this.winSeats.clear();
      this.sad = -1;
      this.mamaSays('loaf');
    }
    if (m === 'playroom') this.mamaSays('loaf');
    if (m === 'jam') {
      this.mamaSays('comfort');
      this.sad = -1;
    }
  }

  /** The blocks on screen become those of the rules state (rewind, retry). `wave`: they pop back from the far row. */
  /** Yarn Rewind: the undone move's blocks come back in reverse bite order (juice 42). */
  unpop(cells: { x: number; y: number }[]): void {
    const step = Math.min(0.025, 0.8 / Math.max(1, cells.length));
    for (let i = cells.length - 1, k = 0; i >= 0; i--, k++) {
      const { x, y } = cells[i];
      if (!this.blocks.has(x, y)) this.blocks.restore(x, y, this.time + k * step);
    }
    // the ball of yarn rolls across the board while they come back, its sparkle trail behind it (juice 42)
    if (this.level && !this.reducedMotion) {
      this.yarnAt = this.time;
      this.yarnFx = 0;
    }
  }

  /** Yarn Rewind's ball: when it set off (-10: none), and how far along its trail of sparkles is */
  private yarnAt = -10;
  private yarnFx = 0;

  /** The rewind's ball of yarn, rolling from the left edge of the board to the right in 0.9 s. */
  private rewindYarn(): void {
    const u = (this.time - this.yarnAt) / 0.9;
    if (u < 0 || u >= 1) return;
    const e = u * u * (3 - 2 * u);
    const r = 0.32;
    const x0 = -LAYOUT.boardW / 2 - 0.6;
    const x = x0 + (LAYOUT.boardW + 1.2) * e;
    const z = LAYOUT.pictureZ + 1.5;
    // a little hop now and then as it bounces over the board's seams
    const y = r + Math.abs(Math.sin(u * Math.PI * 3)) * 0.18 * (1 - u);
    this.toys.setColor(0xb79cf2);
    this.toys.setYarn(0, x, y, z, r, 0, -1, (x - x0) / r);
    this.toys.count = 1;
    while (this.yarnFx < Math.floor(e * 12)) {
      this.yarnFx++;
      this.fxAt('fx.sparkle', x - 0.4, 0.35, z + (this.yarnFx % 2 ? 0.25 : -0.25), 0xb79cf2, 0.7);
    }
  }

  syncPictureFromRules(wave: boolean): void {
    if (!this.ctrl || !this.level) return;
    const { cells, geo } = this.ctrl.state;
    for (let y = 0; y < this.level.h; y++) {
      for (let x = 0; x < this.level.w; x++) {
        const want = cells[(y + 1) * geo.pw + x + 1] !== 0;
        const has = this.blocks.has(x, y);
        if (want && !has) this.blocks.restore(x, y, this.time + (wave && !this.reducedMotion ? 0.04 + y * 0.025 : 0));
        else if (!want && has) this.blocks.pop(x, y, this.time);
        this.blocks.claim(x, y, false);
      }
    }
    this.ground.setTray(this.ctrl.slots);
    this.heads = this.ctrl.state.head.slice();
    this.slide = this.slide.map(() => 0);
  }

  setSlots(n: number): void {
    // the cushion row slides to its new spacing (juice 43)
    this.slotsFrom = n - 1;
    this.slotsAt = this.time;
    this.slotsNow = this.dir?.now ?? 0;
    this.ground.setTray(n);
  }

  /** Cushion i's position, sliding for 0.35 s after the spare cushion arrives. */
  private slotPos(i: number, slots: number, out: THREE.Vector3): THREE.Vector3 {
    slotToWorld(i, slots, out);
    const u = (this.time - this.slotsAt) / 0.35;
    if (u >= 0 && u < 1 && i < this.slotsFrom) {
      const x1 = out.x;
      slotToWorld(i, this.slotsFrom, out);
      const e = 1 - (1 - u) * (1 - u);
      out.x += (x1 - out.x) * e;
    }
    return out;
  }

  // ---- effects the juice table calls ------------------------------------------------------------

  pop(x: number, y: number, color: number, material: string, magic: boolean): void {
    if (!this.level) return;
    this.actionX = (x - (this.level.w - 1) / 2) * this.blocks.cell;
    this.actAt = this.time;
    this.blocks.claim(x, y, false);
    this.blocks.pop(x, y, this.time);
    cellToWorld(x, y, this.level.w, this.level.h, v);
    v.y = LAYOUT.blockH * this.blocks.cell * 0.6;
    const col = FLAVOURS[color].block;
    const s = this.blocks.cell;
    this.vfx.emit('fx.crumbs', v, { color: col, scale: s });
    if (this.tier !== 'low' || Math.random() < 0.5) this.vfx.emit('fx.popring', v, { color: col, scale: s });
    if (this.tier === 'high') this.vfx.emit('fx.sugar', v, { color: col, scale: s });
    if (material === 'frosting' || material === 'cream') this.vfx.emit('fx.splat', v, { color: col, scale: s });
    if (magic) this.vfx.emit('fx.sparkle', v, { color: 0xffffff, scale: s });
    if (!this.reducedMotion) {
      const strength = material === 'jelly' ? 0.12 : 0.07;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.blocks.wobble(x + dx, y + dy, this.time, strength);
    }
  }

  fxAtCell(id: FxId, x: number, y: number, color: number, scale = 1): void {
    if (!this.level) return;
    cellToWorld(x, y, this.level.w, this.level.h, v);
    v.y = LAYOUT.blockH * this.blocks.cell;
    this.vfx.emit(id, v, { color: FLAVOURS[color]?.block ?? color, scale: this.blocks.cell * scale });
  }

  fxAtBasket(id: FxId, b: VBasket, color?: number, scale = 1): void {
    this.basketPos(b, this.dir?.now ?? 0, this.bpos);
    v.set(this.bpos.x, this.bpos.y + 0.6, this.bpos.z);
    this.vfx.emit(id, v, { color: color ?? FLAVOURS[b.color].block, scale });
  }

  fxAtKitten(id: FxId, b: VBasket, k: number, color?: number): void {
    if (!this.sampleKitten(b, k, b.kittens[k], this.dir?.now ?? 0, this.cs)) return;
    v.set(this.cs.x, this.cs.y + this.kh * 0.9, this.cs.z);
    this.vfx.emit(id, v, { color: color ?? FLAVOURS[b.color].fur, scale: this.kh });
  }

  fxAt(id: FxId, x: number, y: number, z: number, color?: number, scale?: number): void {
    v.set(x, y, z);
    this.vfx.emit(id, v, { color, scale });
  }

  wobbleCell(x: number, y: number): void {
    this.blocks.wobble(x, y, this.time, 0.05);
  }

  pressLane(lane: number): void {
    this.press = { lane, at: this.time };
    v.copy(laneToWorld(lane, this.level?.lanes.length ?? 1, 0, v));
    this.vfx.emit('fx.tap', v, { scale: 1 });
  }

  refuse(lane: number): void {
    this.shake = { lane, at: this.time };
    this.cushionFlash = this.time;
  }

  /** A sleepy basket was tapped: its kittens stir, a Z or two float up, it rocks a little; the lane does not move. */
  sleepy(lane: number): void {
    this.grumble.lane = lane;
    this.grumble.at = this.time;
    laneToWorld(lane, this.level?.lanes.length ?? 1, 0, v);
    this.fxAt('fx.zzz', v.x + 0.3, 0.9, v.z - 0.2, 0xffffff, 1.3);
  }

  /** Nobody has played for a while: a kitten on top of this lane's front basket yawns. */
  yawn(lane: number): void {
    this.yawnLane = lane;
    this.yawnedAt = this.time;
  }

  /** Lanes shuffle forward after a tap (juice 5). */
  laneAdvanced(lane: number): void {
    this.slide[lane] = 1;
  }

  setPeek(lane: number, cells: number[], wouldWait: boolean): void {
    this.peekLane = lane;
    this.peekCells = cells;
    this.peekWait = wouldWait;
    this.peekSpark = 0;
  }

  clearPeek(): void {
    this.peekLane = -1;
    this.peekCells = [];
  }

  /** A gentle hint: the front basket of this lane does a tiny hop (juice 55). */
  hint(lane: number, hops = 1): void {
    this.hintLane = lane;
    this.hintAt = this.time;
    this.hintHops = hops;
  }

  /** Mama's hint (main.ts): she looks at that lane's front bowl and nods, and it hops three times; -1: she frets. */
  mamaHint(lane: number): void {
    if (lane < 0) {
      this.mamaSays('worry');
      return;
    }
    laneToWorld(lane, this.level?.lanes.length ?? 1, 0, v);
    this.actionX = v.x;
    this.mamaNotice();
    this.mamaSays('nod', 0.45);
    this.hint(lane, 3);
  }

  /**
   * Mama does `clip` (cross-faded, once her head is back from looking), `delay` seconds from now; `fromLoaf`: only if
   * she is resting in `loaf` then.
   */
  mamaSays(clip: string, delay = 0, fromLoaf = false): void {
    if (delay > 0) {
      this.mamaLater.id = clip;
      this.mamaLater.at = this.time + delay;
      this.mamaLater.fromLoaf = fromLoaf;
      return;
    }
    if (fromLoaf && (this.mamaClip !== 'loaf' || this.mamaPending)) return;
    // seen big while a chapter opens: no one-shot then (Fable)
    if ((clip === 'perk' || clip === 'stretch') && !this.reducedMotion && this.time - this.introAt < 2.8) return;
    if (this.mamaClip === clip && !this.mamaPending) return;
    this.mamaPending = clip;
  }

  /** A tap or a bite: Mama keeps an eye on the board (her head rests 4 s after the last one); a tap wakes her. */
  mamaNotice(): void {
    this.actAt = this.time;
    if (this.mamaClip === 'doze' || this.mamaPending === 'doze') this.mamaSays('perk');
  }

  /** The Playroom's kittens, for the levels: outfit (dress * 8 + tint) and name per pool slot. */
  setPool(dress: ArrayLike<number>, names: readonly string[]): void {
    this.poolDress = dress;
    this.poolNames = names;
  }

  /** Which basket it is, for its kittens: its lane and place in the lane, as in the lanes before the tap. */
  private basketKey(b: VBasket): number {
    if (b.lane >= 0 && b.qi >= 0) return b.lane * 64 + b.qi;
    return this.cushionKey[b.slot] ?? 4096 + b.id;
  }

  /** The pool slot of a level kitten: one of the pool's 25 kittens of its colour, picked by its basket and seat. */
  private poolSlot(color: number, key: number, seat: number): number {
    const c = ROOM_COLOURS.indexOf(color);
    return c < 0 ? -1 : c + 12 * ((key * 7 + seat * 3) % 25);
  }

  /** A level kitten is its Playroom kitten: it wears what that one wears, and has its markings. */
  private wear(cs: CritterState, slot: number): void {
    const d = slot >= 0 ? this.poolDress[slot] ?? 0 : 0;
    cs.dress = d >> 3;
    cs.tint = d & 7;
    cs.grow = 1;
    cs.seed = slot >= 0 ? slot : undefined;
  }

  /**
   * A named kitten over its bowl's wall for the first time this level (its bowl at bx, bz): its name over it for 1.8 s,
   * fading at the end.
   */
  private nameTag(k: VKitten, b: VBasket, i: number, c: CritterState, bx: number, bz: number): void {
    let at = this.tagAt.get(k);
    if (at === undefined) {
      if (hyp(c.x - bx, c.z - bz) <= BASKET_WALL) return;
      const e = b.kittens.length;
      const name = this.poolNames[this.poolSlot(b.color, this.basketKey(b), Math.max(e, pileShown(b.cap, this.kh)) - e + i)];
      at = name ? this.time : -1;
      this.tagAt.set(k, at);
    }
    const u = this.time - at;
    if (at < 0 || u > 1.8 || this.mode !== 'play') return;
    const e = b.kittens.length;
    const name = this.poolNames[this.poolSlot(b.color, this.basketKey(b), Math.max(e, pileShown(b.cap, this.kh)) - e + i)];
    const g = this.nameTags[this.nameCount] ?? (this.nameTags[this.nameCount] = { id: 0, name: '', x: 0, y: 0, z: 0, alpha: 0 });
    g.id = b.id * 16 + i;
    g.name = name;
    g.x = c.x;
    g.y = c.y + this.kh * 1.3;
    g.z = c.z;
    g.alpha = Math.min(1, u / 0.15, (1.8 - u) / 0.4);
    this.nameCount++;
  }

  /** Something happens at x (a poke, a snack that lands, a tap on the floor): Mama looks over; asleep, she wakes. */
  watch(x: number): void {
    this.actionX = Math.max(-5, Math.min(5, x));
    this.mamaNotice();
  }

  /** Mama is about: in a level, on the title and in the Playroom (at nap time she sleeps too). */
  private get mamaAbout(): boolean {
    return this.mode === 'play' || this.mode === 'title' || this.mode === 'playroom';
  }

  /** A head bonk: Mama tilts her head at it now and then (not at every one, when they come thick and fast). */
  mamaBonk(): void {
    if (this.time - this.mamaBonkAt < 8 || Math.random() >= 0.65) return;
    this.mamaBonkAt = this.time;
    this.mamaSays(Math.random() < 0.5 ? 'head_tilt' : 'head_tilt2', 0.3, true);
  }

  /** Three full baskets running: Mama purrs a few breaths, a heart over her. */
  mamaPurr(): void {
    this.mamaSays('purr', 0.35);
    this.purrTo = this.time + 0.35 + 4.5;
    this.mamaHead(v);
    this.vfx.emit('fx.heart', v.setY(v.y - 0.9), { color: 0xff7fb0, scale: 1.4 });
  }

  /** Is the finger on Mama (her body or her head)? Wherever she is about (until 2026-12-22 only in a level). */
  pickMama(cssX: number, cssY: number, cssW: number, cssH: number): boolean {
    if (!this.mamaAbout) return false;
    const s = this.mamaState;
    const a = this.project(s.x, s.y + 0.8, s.z, cssW, cssH);
    const r = Math.abs(this.project(s.x + 1.4, s.y + 0.8, s.z, cssW, cssH).x - a.x);
    this.mamaHead(v);
    const h = this.project(v.x, v.y, v.z, cssW, cssH);
    return hyp(cssX - a.x, cssY - a.y) < r || hyp(cssX - h.x, cssY - h.y) < r * 0.8;
  }

  /** A finger on Mama: a slow blink back and a heart, or she wakes. False while the last one is still showing. */
  petMama(): boolean {
    if (this.time - this.pettedAt < 2.5) return false;
    this.pettedAt = this.time;
    const asleep = this.mamaClip === 'doze' || this.mamaPending === 'doze';
    // at nap time she only purrs in her sleep
    if (!(asleep && this.playroom?.napping && this.mode === 'playroom')) this.mamaNotice();
    // a slow blink, or a purr with her head up against the hand
    if (!asleep) this.mamaSays(Math.random() < 0.6 ? 'slow_blink' : 'purr');
    if (this.mamaPending === 'purr') this.purrTo = this.time + 3.2;
    this.mamaHead(v);
    this.vfx.emit('fx.heart', v.setY(v.y - 0.9), { color: 0xff7fb0, scale: 1.4 });
    return true;
  }

  /** Mama's head (its middle at rest), world units. */
  private mamaHead(out: THREE.Vector3): THREE.Vector3 {
    const s = this.mamaState, k = s.scale;
    return out.set(s.x + Math.sin(s.yaw) * 0.56 * k, s.y + 0.7 * k, s.z + Math.cos(s.yaw) * 0.56 * k);
  }

/** Idle i may come now: not the last one, its gap passed, and a glance only with her head at rest (no pop). */
  private idleOk(i: number, t: number): boolean {
    const id = MAMA_IDLES[i][0];
    return i !== this.idlePrev && t - this.idleTimes[i] >= MAMA_IDLES[i][2] && (this.lookBlend <= 0.02 || (id !== 'look_down' && id !== 'look_up'));
  }

  /** One of her idles: weighted, never the last one again, none sooner than its gap. */
  private mamaIdle(t: number): void {
    let sum = 0;
    for (let i = 0; i < MAMA_IDLES.length; i++) if (this.idleOk(i, t)) sum += MAMA_IDLES[i][1];
    let r = Math.random() * sum;
    for (let i = 0; i < MAMA_IDLES.length; i++) {
      if (!this.idleOk(i, t)) continue;
      r -= MAMA_IDLES[i][1];
      if (r > 0) continue;
      this.idleTimes[i] = t;
      this.idlePrev = i;
      const id = MAMA_IDLES[i][0];
      if (id === 'look_down' || id === 'look_up') {
        this.glance.clip = id;
        this.glance.at = t;
        this.glance.hold = 1.2 + Math.random() * 1.3;
      } else this.mamaSays(id);
      return;
    }
  }

  /** A bowl kitten (seed: which): a dozer now and then stretches. */
  private stir(cs: CritterState, seed: number): void {
    // one dozer in five stretches in its nine seconds
    const q = this.time + seed * 1.37;
    const u = q % 9;
    if (cs.clip === 'doze' && u < 1.3 && hash01(Math.floor(q / 9) * 7 + seed) < 0.2) {
      cs.clipB = 'stretch';
      cs.timeB = Math.min(u * 0.7, 0.89);
      cs.blend = 0.8 * Math.min(smooth01(u / 0.25), smooth01((1.3 - u) / 0.3));
    }
  }

  /**
   * A sleepy basket this frame (place qi of its lane, at x, z): `left` baskets still to go before it wakes. Keeps when
   * that last changed (its number pops) and when it woke or fell asleep; a front one that wakes sparkles (onWake).
   */
  private napRecord(lane: number, qi: number, left: number, front: boolean, x: number, z: number): { left: number; at: number; turnAt: number } {
    const key = lane * 64 + qi;
    let r = this.naps.get(key);
    if (!r) this.naps.set(key, (r = { left, at: -10, turnAt: -10 }));
    if (r.left === left) return r;
    if (left > 0 !== r.left > 0) {
      r.turnAt = this.time;
      if (left === 0) {
        this.fxAt('fx.sparkle', x, 1.0, z, 0xd9ceff, 1.2);
        if (front) this.onWake?.(lane);
      }
    }
    r.left = left;
    r.at = this.time;
    return r;
  }

  /** A kitten of a sleepy basket, u seconds since it woke or fell asleep; `stir` 0..1: it was tapped. False: wide awake. */
  private napPose(cs: CritterState, asleep: boolean, u: number, stir: number): boolean {
    if (!asleep && u >= 0.85) return false;
    cs.eyes = undefined;
    if (asleep ? u >= 0 && u < 1 : u >= 0) {
      cs.clip = asleep ? 'snuggle' : 'get_up';
      cs.time = u;
      return true;
    }
    if (asleep && u < 0) return false; // its turn to lie down comes in a moment
    cs.clip = 'curl_sleep';
    if (stir < 1) {
      // tapped: heads come up a little, and down again
      cs.clipB = 'get_up';
      cs.timeB = 0.24;
      cs.blend = 0.8 * Math.sin(Math.PI * stir);
    }
    return true;
  }

  // ---- Yarn Rewind (Fable's beat, docs/09_JUICE_CHECKLIST.md "Yarn Rewind") ----------------------------------------
  // Yarn magic: nobody runs home. Each kitten that was out on the board hops and puffs away where it stood (sugar and
  // a lilac sparkle) and pops up on its seat, in turn; all home by about 0.75 s. Kittens already in a basket are left.

  /** the kittens that were out at the rewind (at most 32, nearest the camera first): as drawn then, and their seats */
  private ghosts: { s: CritterState; at: number; puffed: boolean; slot: number; i: number }[] = [];
  private rewindAt = -10;
  /** rebuilt kittens popping up on their seats: when the pop starts */
  private popIn = new Map<VKitten, number>();
  /** a sparkle over each basket that gets kittens back, at the first pop */
  private rewindSparks: { b: VBasket; at: number }[] = [];
  /** how many crowd states the last frame filled */
  private lastCrowd = 0;
  /** the baskets on the cushions at the rewind: one that is not there after it (the undone basket, back in its lane, or
   * one the rules had already finished) goes in a puff where it stood */
  private rewindBaskets: { slot: number; x: number; y: number; z: number }[] = [];

  /** Before the director is reset for a rewind: who was out, as drawn. Returns how many. */
  rewindStart(): number {
    this.ghosts.length = 0;
    this.popIn.clear();
    this.rewindSparks.length = 0;
    this.rewindAt = this.time;
    const dir = this.dir;
    if (!dir || this.mode !== 'play') return 0;
    const out: { s: CritterState; slot: number; i: number }[] = [];
    for (let c = 0; c < this.lastCrowd; c++) {
      const k = this.crowdK[c];
      if (!k || this.atHome(k, dir.now)) continue;
      out.push({ s: { ...this.crowd[c] }, slot: this.crowdB[c].slot, i: this.crowdI[c] });
    }
    this.rewindBaskets.length = 0;
    for (const b of dir.baskets) {
      if (dir.now < b.landAt || dir.now >= b.goneAt) continue;
      const p = this.basketPos(b, dir.now, this.bpos);
      if (p.on) this.rewindBaskets.push({ slot: b.slot, x: p.x, y: p.y, z: p.z });
    }
    out.sort((a, b) => b.s.z - a.s.z);
    out.length = Math.min(out.length, 32);
    const step = Math.min(0.03, 0.3 / Math.max(1, out.length));
    out.forEach((g, k) => this.ghosts.push({ s: g.s, at: k * step, puffed: false, slot: g.slot, i: g.i }));
    return out.length;
  }

  /** After the reset: the rebuilt kittens on those seats pop up in turn. */
  rewindEnd(): void {
    const dir = this.dir;
    if (!dir) return;
    for (const p of this.rewindBaskets) if (!dir.basketOn(p.slot)) this.fxAt('fx.poof', p.x, p.y + 0.5, p.z);
    this.rewindBaskets.length = 0;
    for (const g of this.ghosts) {
      const b = dir.basketOn(g.slot);
      const k = b?.kittens[g.i];
      if (!b || !k) continue;
      const at = this.rewindAt + (this.reducedMotion ? 0 : g.at) + 0.22;
      if (!this.reducedMotion) this.popIn.set(k, at);
      if (!this.rewindSparks.some((p) => p.b === b)) this.rewindSparks.push({ b, at });
    }
    if (this.reducedMotion) this.ghosts.length = 0;
  }

  /** A rebuilt kitten popping up on its seat: false while it is not there yet; scales and widens its eyes. */
  private poppedIn(k: VKitten, s: CritterState): boolean {
    if (!this.popIn.size) return true;
    const at = this.popIn.get(k);
    if (at === undefined) return true;
    const u = this.time - at;
    if (u < 0) return false;
    // out-back: 0 to 1 over 0.22 s, a little over (1.1) on the way
    if (u < 0.22) {
      const x = u / 0.22 - 1;
      s.scale *= 1 + 2.70158 * x * x * x + 1.70158 * x * x;
    }
    if (u < 0.63) s.eyes = EYES.wide;
    else this.popIn.delete(k);
    return true;
  }

  /** The kittens that were out: frozen, eyes wide, then a hop and gone in a puff. And the sparkles over the baskets. */
  private drawGhosts(nk: number): number {
    for (let i = this.rewindSparks.length - 1; i >= 0; i--) {
      const p = this.rewindSparks[i];
      if (this.time < p.at) continue;
      this.fxAtBasket('fx.sparkle', p.b, 0xb79cf2, 1);
      this.rewindSparks.splice(i, 1);
    }
    if (!this.ghosts.length) return nk;
    let left = 0;
    for (const g of this.ghosts) {
      const u = (this.time - this.rewindAt - g.at) / 0.14;
      if (u >= 1 || nk >= this.beans.capacity) continue;
      left++;
      const c = this.cs;
      Object.assign(c, g.s);
      c.eyes = EYES.wide;
      if (u > 0) {
        c.y += 0.25 * this.kh * (1 - (1 - u) * (1 - u));
        c.scale *= 1 - u * u;
      }
      if (u >= 0.1 / 0.14 && !g.puffed) {
        g.puffed = true;
        if (this.tier !== 'low') this.fxAt('fx.sugar', g.s.x, 0.02, g.s.z, undefined, this.kh);
        this.fxAt('fx.sparkle', g.s.x, g.s.y + this.kh * 0.5, g.s.z, 0xb79cf2, 0.8 * this.kh);
      }
      this.beans.set(nk++, c);
    }
    if (!left && this.time - this.rewindAt > 1) this.ghosts.length = 0;
    return nk;
  }

  private mamaFadeTo(clip: string, fade: number): void {
    this.mamaFrom = this.mamaClip;
    this.mamaFromAt = this.mamaClipAt;
    this.mamaClip = clip;
    this.mamaClipAt = this.time;
    this.mamaFadeAt = this.time;
    this.mamaFade = fade;
    this.mamaPending = '';
  }

  /** A clip's time for Mama: a loop runs on the stage clock (so two loops breathe in step), a one-shot from its start. */
  private mamaTime(clip: string, at: number): number {
    const info = this.mama.clips[clip];
    return info && !info.loop ? this.time - at : this.time;
  }

  /**
   * Mama, every frame (Fable's spec, docs/09 "Mama"): cross-fades between clips (0.35 s, 0.12 s into `perk`, a one-shot
   * fading back into `loaf` over 0.5 s from 0.3 s before its end); her head, not her body, follows the action, in
   * steps; idles every 6 to 11 s while she rests; the chapter-opening look up as the camera glides down from her.
   */
  private mamaFrame(dt: number): void {
    const t = this.time;
    // a clock that went back (a new stage clock): her timers start over
    if (t < this.mamaT - 0.5) {
      this.mamaClipAt = this.mamaFromAt = t;
      this.mamaFadeAt = this.lookHeldAt = this.lookSetAt = this.actAt = this.glance.at = -10;
      this.idleAt = t + 6;
      this.idleTimes.fill(-1e9);
      this.zzzAt = 0;
      this.purrTo = Infinity;
      if (this.mamaLater.at < Infinity) this.mamaLater.at = t;
    }
    this.mamaT = t;
    if (t >= this.mamaLater.at) {
      this.mamaLater.at = Infinity;
      this.mamaSays(this.mamaLater.id, 0, this.mamaLater.fromLoaf);
    }
    const fading = t - this.mamaFadeAt < this.mamaFade;
    // a one-shot fades back into her rest before it ends
    const info = this.mama.clips[this.mamaClip];
    if (!fading && info && !info.loop && t - this.mamaClipAt >= info.duration - 0.3) this.mamaFadeTo(this.mode === 'jam' ? 'comfort' : 'loaf', 0.5);
    const intro = this.reducedMotion ? Infinity : t - this.introAt;
    const resting = this.mamaClip === 'loaf' && !fading && !this.mamaPending;
    // the head look: toward the action, in steps, back to rest 4 s after the last tap or bite; only while she rests
    const glancing = t - this.glance.at < 1.1 + this.glance.hold;
    if (resting && !glancing && intro > 2.8) {
      const h = t - this.actAt > 4 ? 0 : Math.max(-1, Math.min(1, (this.actionX - LAYOUT.mama.x) * 0.12));
      if ((Math.abs(h - this.lookHeld) > 0.25 || t - this.lookHeldAt > 1.2) && t - this.lookSetAt >= 0.6) {
        this.lookHeld = h;
        this.lookHeldAt = t;
        this.lookSetAt = t;
      }
      const side = this.lookHeld < 0 ? 'look_left' : 'look_right';
      let target = 0.85 * Math.abs(this.lookHeld);
      if (side !== this.lookClip) {
        // changing sides: back to the middle first
        target = 0;
        if (this.lookBlend <= 0.02) this.lookClip = side;
      }
      this.lookBlend += (target - this.lookBlend) * Math.min(1, dt * 3);
    } else this.lookBlend += (0 - this.lookBlend) * Math.min(1, dt * 5);
    // a change waits until her head is back
    if (this.mamaPending && !fading && this.lookBlend <= 0.02 && !glancing) this.mamaFadeTo(this.mamaPending, this.mamaPending === 'perk' ? (this.mamaClip === 'doze' ? 0.3 : 0.25) : this.mamaPending === 'doze' ? 1.2 : 0.35);
    // idles while she rests (owner, 2026-11-28: "stiff and lifeless"): something every 2.5 to 5 s once she has been
    // still a moment, weighted, never the same twice running (MAMA_IDLES); while she watches the play, every 4.5 to 8 s
    // (her head comes back for it first)
    const about = this.mamaAbout;
    const night = this.mode === 'playroom' && !!this.playroom?.napping;
    if (resting && !glancing && about && !night && intro > 2.8 && t >= this.idleAt && t - this.mamaClipAt > 1.2) {
      this.idleAt = t + (this.lookBlend < 0.15 ? 2.5 + Math.random() * 2.5 : 4.5 + Math.random() * 3.5);
      this.mamaIdle(t);
    }
    // nobody plays for 15 s: she nods off, a Z rising now and then; the next tap wakes her (mamaNotice)
    // (on the title and in the Playroom later; at nap time at once, and she wakes when it is over)
    const still = this.mode === 'play' ? 15 : 40;
    if (resting && !glancing && about && intro > 2.8 && ((night && t - this.actAt > 3) || (t - this.actAt > still && t - Math.max(this.levelAt, this.modeAt) > still))) this.mamaSays('doze');
    if (!night && this.mamaNight && this.mamaClip === 'doze') this.mamaSays('stretch');
    this.mamaNight = night;
    if (this.mamaClip === 'doze' && t >= this.zzzAt) {
      this.zzzAt = t + 2.6;
      this.mamaHead(v);
      this.vfx.emit('fx.zzz', v.setY(v.y - 0.2), { color: 0xffffff, scale: 1.6 });
    }
    // a purr for three full baskets lasts a few breaths
    if (t >= this.purrTo) {
      this.purrTo = Infinity;
      if (about && (this.mamaClip === 'purr' || this.mamaPending === 'purr')) this.mamaSays('loaf');
    }
    // her body turns a little toward the action (not far: the jar counter is to her left)
    this.mamaYaw += (MAMA_YAW + Math.max(-0.15, Math.min(0.1, (this.actionX - LAYOUT.mama.x) * 0.025)) - this.mamaYaw) * Math.min(1, dt * 0.8);
    const s = this.mamaState;
    s.x = LAYOUT.mama.x;
    s.y = LAYOUT.mama.y;
    s.z = LAYOUT.mama.z;
    s.yaw = this.mamaYaw;
    s.scale = 2.5;
    s.color = 12;
    s.eyes = undefined;
    s.clipB = undefined;
    s.blend = 0;
    if (t - this.mamaFadeAt < this.mamaFade) {
      s.clip = this.mamaFrom;
      s.time = this.mamaTime(this.mamaFrom, this.mamaFromAt);
      s.clipB = this.mamaClip;
      s.timeB = this.mamaTime(this.mamaClip, this.mamaClipAt);
      s.blend = smooth01((t - this.mamaFadeAt) / this.mamaFade);
    } else {
      s.clip = this.mamaClip;
      s.time = this.mamaTime(this.mamaClip, this.mamaClipAt);
      if (this.mamaClip === 'loaf') {
        if (intro < 1.8) {
          // a new chapter: looking up at the camera as it glides down from her, then down at the kittens
          s.clipB = 'look_up';
          s.blend = 0.8 * (1 - (1 - (1 - intro / 1.8) ** 3));
        } else if (intro < 2.8) {
          s.clipB = 'look_down';
          s.blend = 0.6 * Math.min(smooth01((intro - 1.8) / 0.2), smooth01((2.8 - intro) / 0.3));
        } else if (glancing) {
          const u = t - this.glance.at;
          s.clipB = this.glance.clip;
          s.blend = 0.8 * Math.min(smooth01(u / 0.5), smooth01((1.1 + this.glance.hold - u) / 0.6));
        } else if (this.lookBlend > 0.001) {
          s.clipB = this.lookClip;
          s.blend = this.lookBlend;
        }
        s.timeB = t;
      }
    }
    this.mama.set(0, s);
    this.mama.count = 1;
    this.mama.commit();
  }

  shimmer(): void {
    this.blocks.shimmer(this.time);
  }

  /** A kitten sneezes over its nibble. */
  sneeze(basketId: number, kitten: number): void {
    this.acts.set(basketId * 16 + kitten, this.time);
    if (this.acts.size > 64) this.acts.clear();
  }

  /** A bite was eaten: that basket's number pops. */
  badgeBump(basketId: number): void {
    this.badgePop.set(basketId, this.time);
    if (this.badgePop.size > 64) this.badgePop.clear();
  }

  /** The album: a kitten under the finger wakes, purrs, sits a while and goes back to sleep. */
  pet(i: number): void {
    const a = this.actor(i);
    if (a.p.clip === 'pet' || a.p.clip === 'purr') a.until = Math.max(a.until, this.time + 1.2);
    else this.act(i, POKES[0].steps);
    const s = this.titleSpot(i, 10);
    this.fxAt('fx.heart', s.x, 0.6, s.z, 0xff7fb0, 1); // juice 53
  }

  // ---- picking ------------------------------------------------------------------------------------

  private ray(cssX: number, cssY: number, cssW: number, cssH: number, y = 0.45): THREE.Vector3 | null {
    this.ndc.set((cssX / cssW) * 2 - 1, -(cssY / cssH) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    this.plane.constant = -y;
    return this.raycaster.ray.intersectPlane(this.plane, w2);
  }

  /** Which lane basket is under the finger: lane, and row (0 = the front basket). */
  pickLane(cssX: number, cssY: number, cssW: number, cssH: number): { lane: number; row: number } | null {
    if (!this.level || !this.ctrl) return null;
    const p = this.ray(cssX, cssY, cssW, cssH);
    if (!p) return null;
    const lanes = this.level.lanes.length;
    // a front basket's target includes its number badge (just below it) and wins every tie: it is the one that matters
    let best: { lane: number; row: number } | null = null;
    let bestD = 1.25;
    for (let lane = 0; lane < lanes; lane++) {
      const q = this.ctrl.state.geo.lanes[lane];
      if (this.ctrl.state.head[lane] >= q.length) continue;
      laneToWorld(lane, lanes, 0, v);
      const d0 = hyp((p.x - v.x) * 0.95, (p.z - v.z - 0.4) * 0.8);
      if (d0 < 1.3 && d0 < bestD + 0.4) {
        bestD = d0 - 0.4;
        best = { lane, row: 0 };
      }
    }
    if (best) return best;
    for (let lane = 0; lane < lanes; lane++) {
      const q = this.ctrl.state.geo.lanes[lane];
      for (let r = 1; r < LANE_ROWS && this.ctrl.state.head[lane] + r < q.length; r++) {
        laneToWorld(lane, lanes, r, v);
        const d = hyp(p.x - v.x, (p.z - v.z - 0.4) * 0.85);
        if (d < bestD) {
          bestD = d;
          best = { lane, row: r };
        }
      }
    }
    return best;
  }

  /** Which cushion is under the finger (for the Treat Whistle). */
  pickSlot(cssX: number, cssY: number, cssW: number, cssH: number): number {
    if (!this.ctrl) return -1;
    const p = this.ray(cssX, cssY, cssW, cssH);
    if (!p) return -1;
    const n = this.ctrl.slots;
    for (let i = 0; i < n; i++) {
      slotToWorld(i, n, v);
      if (hyp(p.x - v.x, p.z - v.z) < 1.0) return i;
    }
    return -1;
  }

  /** Screen position (CSS px) of a world point. */
  project(x: number, y: number, z: number, cssW: number, cssH: number): { x: number; y: number } {
    v.set(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * cssW, y: (-v.y * 0.5 + 0.5) * cssH };
  }

  laneScreen(lane: number, cssW: number, cssH: number): { x: number; y: number } {
    laneToWorld(lane, this.level?.lanes.length ?? 1, 0, v);
    return this.project(v.x, 0.6, v.z, cssW, cssH);
  }

  slotScreen(slot: number, cssW: number, cssH: number): { x: number; y: number } {
    slotToWorld(slot, this.ctrl?.slots ?? 5, v);
    return this.project(v.x, 0.6, v.z, cssW, cssH);
  }

  // ---- sampling the director ------------------------------------------------------------------------

  /** Where a view basket is at view time t. */
  basketPos(b: VBasket, t: number, out: { x: number; y: number; z: number; squash: number; on: boolean }): typeof out {
    const slots = this.ctrl?.slots ?? 5;
    this.slotPos(b.slot, slots, v);
    out.x = v.x;
    out.y = 0;
    out.z = v.z;
    out.squash = 1;
    const stay = this.staysAtWin(b);
    out.on = t < b.goneAt || stay;
    if (t < b.landAt && b.lane >= 0) {
      // the arc from the lane to the cushion
      const u = Math.max(0, (t - b.tapAt) / Math.max(1e-3, b.landAt - b.tapAt));
      laneToWorld(b.lane, this.level?.lanes.length ?? 1, 0, w2);
      out.x = w2.x + (v.x - w2.x) * u;
      out.z = w2.z + (v.z - w2.z) * u;
      out.y = Math.sin(Math.PI * u) * 1.3;
      out.squash = 1 + 0.12 * Math.sin(Math.PI * u);
    } else if (t < b.landAt + 0.25) {
      const u = (t - b.landAt) / 0.25;
      out.squash = 1 - 0.22 * Math.sin(Math.PI * u) * (1 - u);
    }
    if (b.full && t >= b.homeAt && t < b.leaveAt) {
      const u = (t - b.homeAt) / Math.max(1e-3, b.leaveAt - b.homeAt);
      out.y = Math.sin(Math.PI * u) * 0.55;
      out.squash = 1 + 0.15 * Math.sin(Math.PI * u);
    }
    if (t >= b.leaveAt && !stay) {
      const u = Math.min(1, (t - b.leaveAt) / Math.max(1e-3, b.goneAt - b.leaveAt));
      // eases in and out: its kittens ride along at no more than a brisk trot
      const e = u * u * (3 - 2 * u);
      out.x = v.x + (b.exitX - v.x) * e;
      out.z = v.z + 0.8 * e;
      out.y = Math.abs(Math.sin(u * Math.PI * 3)) * 0.18 * (1 - u);
    }
    // at a win the bowl dips 6% as each kitten jumps out of it, and springs back (0.18 s)
    const gos = this.mode === 'win' && !this.reducedMotion ? this.winSeats.get(b.id) : undefined;
    if (gos) {
      const tw = this.time - this.modeAt;
      for (let i = 0; i < gos.length; i++) {
        const u = (tw - gos[i]) / 0.18;
        if (gos[i] >= 0 && u >= 0 && u < 1) out.squash *= 1 - 0.06 * Math.sin(Math.PI * u);
      }
    }
    return out;
  }

  /** kittens drawn out on the board this frame (for the checks) and their x */
  private outNow = new Set<VKitten>();
  private outX = new Map<VKitten, number>();
  /** where each kitten was drawn (x, z) and in which frame (for the checks) */
  private drawnAt = new Map<VKitten, number[]>();
  /** Where a kitten was drawn last, and the frame number (tools/bonk_probe.ts). */
  debugDrawn(k: VKitten): readonly number[] | undefined {
    return this.drawnAt.get(k);
  }
  get debugFrame(): number {
    return this.pileFrame;
  }
  /** The kittens drawn out on the board in the last frame (tools/bonk_probe.ts). */
  debugOut(): ReadonlySet<VKitten> {
    return this.outNow;
  }
  /** A kitten last drawn out on the board that is still out by its timeline, away from the table's edges. */
  debugStillOut(k: VKitten): boolean {
    const t = this.dir?.now ?? 0;
    if (this.mode !== 'play' || this.atHome(k, t)) return false;
    const x = this.outX.get(k) ?? 0;
    if (Math.abs(x) > LAYOUT.boardW / 2 + 0.5) return false; // trotting off the table after a basket that left
    return k.segs.some((g) => g.t1 > t);
  }
  /** A kitten that has trotted off the table after its basket left (not drawn, on purpose). */
  debugGone(k: VKitten): boolean {
    const g = k.segs[k.segs.length - 1];
    return !!g && g.k === 'off' && g.t1 <= (this.dir?.now ?? 0);
  }

  /** rest height of each seat of the pile last settled (settlePile) */
  private pileRest: number[] = [];
  /** displayed rest height per basket seat (key basket id * 16 + seat), eased so kittens sink and rise softly */
  private pileShow = new Map<number, number>();
  private pileStamp = new Map<number, number>();
  private pileFrame = 0;
  private pileDt = 0;

  /** At home in its basket at view time t (not out eating, not on its way, not mid-jump)? */
  private atHome(k: VKitten, t: number): boolean {
    for (let j = k.segs.length - 1; j >= 0; j--) {
      const g = k.segs[j];
      if (g.t0 <= t && t < g.t1) return g.k === 'tumble' || g.k === 'joy';
      if (g.t1 <= t) return g.k === 'hopin' || g.k === 'tumble' || g.k === 'joy';
    }
    return true;
  }

  /**
   * Heights of a cushion basket's pile this frame. Dozers never leave; an eater that is away leaves a gap and every
   * kitten that rested on it sinks onto what is still there (owner: kittens are squishy; Fable: nobody floats).
   */
  private settlePile(b: VBasket, t: number): void {
    if (this.pileStamp.get(b.id) === this.pileFrame) return;
    this.pileStamp.set(b.id, this.pileFrame);
    const e = b.kittens.length;
    const n = Math.max(e, pileShown(b.cap, this.kh));
    const floor = pileSeat(0, n, this.kh).y;
    const here = this.pileHere;
    const rest = this.pileRest;
    here.length = n;
    rest.length = n;
    const gone = this.mode === 'win' ? this.winSeats.get(b.id) : undefined;
    const tw = this.time - this.modeAt;
    for (let i = 0; i < n; i++) here[i] = (i < n - e || this.atHome(b.kittens[i - (n - e)], t)) && !(gone && gone[i] >= 0 && tw >= gone[i]);
    const ease = 1 - Math.exp(-this.pileDt * 10);
    const seats = this.pileSeats;
    seats.length = n;
    for (let i = 0; i < n; i++) seats[i] = pileSeat(i, n, this.kh);
    const targets = settleHeights(seats, here, this.kh, floor, this.pileTargets);
    for (let i = 0; i < n; i++) {
      const target = targets[i];
      const key = b.id * 16 + i;
      const shown = this.pileShow.get(key);
      // away: it lands where the pile is now; at home: it eases there
      const y = shown === undefined || !here[i] ? target : shown + (target - shown) * ease;
      this.pileShow.set(key, y);
      rest[i] = y;
    }
    if (this.pileShow.size > 2048) this.pileShow.clear();
  }
  private pileHere: boolean[] = [];
  private pileSeats: SeatLike[] = [];
  private pileTargets: number[] = [];

  /** The dozers at the bottom of a cushion basket's pile; they ride along when it hops or leaves. */
  private drawDozers(b: VBasket, p: { x: number; y: number; z: number; squash: number }, nk: number, nc: number): number {
    const now = this.dir?.now ?? 0;
    this.settlePile(b, now);
    const e = b.kittens.length;
    const n = Math.max(e, pileShown(b.cap, this.kh));
    const jam = this.mode === 'jam' && !b.full && now >= b.homeAt;
    // at a win a dozer that joins is drawn by celebrate() from the start
    const joins = this.mode === 'win' ? this.winSeats.get(b.id) : undefined;
    for (let i = 0; i < n - e && nk + nc < this.beans.capacity; i++) {
      if (joins && joins[i] >= 0) continue;
      const ps = pileSeat(i, n, this.kh);
      const cs = this.cs;
      cs.x = p.x + ps.x;
      cs.y = p.y + this.pileRest[i] * p.squash;
      cs.z = p.z + ps.z;
      cs.yaw = ps.yaw;
      cs.scale = this.kh;
      cs.color = b.color;
      this.wear(cs, this.poolSlot(b.color, this.basketKey(b), i));
      cs.clip = jam ? 'droop' : this.mode === 'win' ? 'curl_sleep' : pileClip(i, n, e);
      cs.time = jam ? this.time - this.modeAt : this.time + ps.phase + b.id * 0.21;
      cs.full = b.full ? 1 : 0;
      cs.eyes = undefined;
      cs.blend = 0;
      cs.clipB = undefined;
      this.beans.set(nk++, cs);
    }
    return nk;
  }

  /** Where a kitten is and what it does at view time t. False when it is not on screen. */
  sampleKitten(b: VBasket, i: number, k: VKitten, t: number, s: CritterState): boolean {
    const bp = this.basketPos(b, t, this.bpos);
    // its seat on top of the basket's pile (Fable's pileSeat), sunk into any gap left by kittens that are away
    this.settlePile(b, t);
    const e = b.kittens.length;
    const pn = Math.max(e, pileShown(b.cap, this.kh));
    const ps = pileSeat(pn - e + i, pn, this.kh);
    this.seat.set(ps.x, this.pileRest[pn - e + i], ps.z);
    const homeX = bp.x + this.seat.x;
    const homeZ = bp.z + this.seat.z;
    const homeY = bp.y + this.seat.y * bp.squash;
    s.scale = this.kh;
    s.color = b.color;
    this.wear(s, this.poolSlot(b.color, this.basketKey(b), pn - e + i));
    s.full = Math.min(1, k.eaten / Math.max(1, k.share));
    s.eyes = undefined;
    s.clipB = undefined;
    s.blend = 0;
    this.leapNow = 0;
    // the segment playing now
    let seg = null;
    let before = null;
    let next = null;
    this.mob = 0;
    this.moving = false;
    this.slack = 0;
    for (let j = k.segs.length - 1; j >= 0; j--) {
      const g = k.segs[j];
      if (g.t0 <= t && t < g.t1) {
        seg = g;
        break;
      }
      if (g.t1 <= t) {
        before = g;
        break;
      }
      next = g;
    }
    // between two beats, out on the board (its turn for a spot, its way clear, or the block that hides its next one):
    // it waits where it is, never pops home. A short wait is an eager wiggle; a longer one a little idle moment.
    if (!seg && next && before && before.k !== 'hopin' && before.k !== 'tumble' && before.k !== 'joy') {
      s.x = before.tx;
      s.z = before.tz;
      s.y = 0;
      s.yaw = before.k === 'run' ? this.headingOf(before) : Math.PI;
      const waited = t - before.t1;
      const wait = next.t0 - before.t1;
      if (wait < 0.7) {
        s.clip = 'wiggle';
        s.time = (t * 0.7 + i * 0.1) % 0.36;
      } else if (before.k === 'run' && waited < 0.34) {
        // out of a run: it skids to a stop
        s.clip = 'skid';
        s.time = waited;
      } else if (next.k === 'run' && next.t0 - t < 0.2) {
        // and winds up for the next one
        s.clip = 'dash';
        s.time = 0.2 - (next.t0 - t);
      } else if (wait > 4.2 && (b.id * 5 + i) % 3 === 0 && waited > 0.5 && waited < 3.4) {
        // a long wait: a quick wash
        s.clip = 'groom';
        s.time = waited - 0.5;
      } else {
        const pick = (b.id * 7 + i * 3 + Math.floor(before.t1 * 3)) % 4;
        s.clip = waited < 0.9 && pick === 3 ? 'stretch' : WAIT_CLIPS[pick % 3];
        s.time = waited + i * 0.31;
        if (s.clip === 'look_up') s.yaw = 0;
      }
      s.scale = this.squeeze(s.x, s.z);
      this.mob = 1;
      this.slack = next.t0 - t;
      return true;
    }
    if (!seg) {
      // in the basket
      if (!bp.on) return false;
      s.x = homeX;
      s.y = homeY;
      s.z = homeZ;
      s.yaw = ps.yaw;
      const waiting = !b.full && t >= b.homeAt;
      // full, and home for good: it turns round, lies down and falls asleep, each one as it comes home
      const home = b.full && !next ? t - (before ? before.t1 : b.homeAt) : -1;
      if (home >= 0 && home < 1) {
        s.clip = 'snuggle';
        s.time = home;
        return true;
      }
      if (home >= 1) {
        s.clip = 'curl_sleep';
      } else if (waiting && this.mode === 'jam') {
        s.clip = i === this.sad ? 'sad_mew' : 'droop';
        s.time = this.time - this.modeAt;
        return true;
      } else if (waiting && (this.ctrl?.free ?? 2) === 1) {
        s.clip = 'look_up';
        s.yaw = 0;
      } else {
        s.clip = pileClip(pn - e + i, pn, e);
      }
      s.time = this.time + ps.phase + b.id * 0.21;
      return true;
    }
    const u = (t - seg.t0) / Math.max(1e-4, seg.t1 - seg.t0);
    const clip = (id: string) => {
      s.clip = id;
      const info = this.beans.clips[id];
      s.time = info && !info.loop ? u * info.duration : this.time + i * 0.13;
    };
    switch (seg.k) {
      case 'tumble': {
        const a = (i / b.kittens.length) * Math.PI * 2 + b.id;
        // a tumble inside the basket, never out through its wall
        const room = BASKET_WALL - KITTEN_RADIUS * this.kh - hyp(this.seat.x, this.seat.z);
        const out = Math.sin(Math.PI * u) * Math.min(0.45, Math.max(0.08, room));
        s.x = homeX + Math.cos(a) * out;
        s.z = homeZ + Math.sin(a) * out * 0.7;
        s.y = homeY + Math.sin(Math.PI * u) * 0.35;
        s.yaw = a;
        // the pile shakes itself off (juice 8)
        if (u > 0.7) s.x += Math.sin(u * 60) * 0.05 * (1 - u) * 3;
        clip('tumble');
        break;
      }
      case 'joy': {
        s.x = homeX;
        s.z = homeZ;
        s.y = homeY;
        s.yaw = 0;
        clip('hop_joy');
        break;
      }
      case 'run': {
        this.mob = 0.6;
        this.moving = true;
        // along its route, round the food (src/game/paths.ts)
        const pts = seg.path ?? [seg.fx, seg.fz, seg.tx, seg.tz];
        alongPath(pts, u, this.pt);
        s.x = this.pt[0];
        s.z = this.pt[1];
        s.yaw = this.pt[2];
        const len = pathLength(pts);
        // setting off from its seat: a jump out over the basket's wall (k by its distance from the basket's centre: 1
        // on its seat, 0 where it lands, wallOut)
        let y = 0;
        if (u * len < 2.5 && hyp(seg.fx - homeX, seg.fz - homeZ) < 0.6) {
          const r0 = hyp(this.seat.x, this.seat.z);
          const span = Math.max(1e-3, wallOut(this.seat.x, this.kh) - r0);
          const k = 1 - (hyp(s.x - bp.x, s.z - bp.z) - r0) / span;
          const band = WALL_BAND * this.kh;
          const ka = 1 - (BASKET_WALL + band - r0) / span;
          const kb = 1 - (BASKET_WALL - band - r0) / span;
          if (k > 0) y = bp.y + wallJump(Math.min(1, k), ka, kb, homeY - bp.y, this.kh, 0);
        }
        s.y = y + this.leapY(seg, pts);
        this.leapPose(s);
        // the scamper cycle advances with the distance covered, so the feet never slide (milestone 2, acceptance 3)
        s.clip = 'scamper';
        s.time = ((len * u) / (TUNING.stride * this.kh)) * (this.beans.clips.scamper?.duration ?? 0.32) + i * 0.13;
        if (seg.cx >= 0 && !(seg as { c?: boolean }).c) {
          (seg as { c?: boolean }).c = true;
          this.blocks.claim(seg.cx, seg.cy, true);
          if (!this.reducedMotion) this.blocks.wobble(seg.cx, seg.cy, this.time, 0.04);
          // a puff of dust where it sets off (juice 9)
          if (this.tier !== 'low' && !this.reducedMotion) this.fxAt('fx.land', s.x, 0.02, s.z, 0xfff3dc, this.kh * 0.35);
        }
        break;
      }
      case 'sit': {
        this.mob = 0.15;
        s.x = seg.tx;
        s.z = seg.tz;
        s.y = 0;
        s.yaw = 0;
        clip('full_sit');
        s.time = (t - seg.t0) + i * 0.1;
        s.eyes = 2;
        break;
      }
      case 'wiggle':
      case 'pounce':
      case 'nibble': {
        this.mob = 0.15;
        s.x = seg.tx;
        s.z = seg.tz;
        s.y = 0;
        if (this.level) {
          cellToWorld(seg.cx, seg.cy, this.level.w, this.level.h, v);
          s.yaw = Math.atan2(v.x - seg.tx, v.z - seg.tz);
          if (seg.k === 'pounce') {
            s.x += (v.x - seg.tx) * 0.25 * Math.sin(Math.PI * u);
            s.z += (v.z - seg.tz) * 0.25 * Math.sin(Math.PI * u);
          }
        } else s.yaw = Math.PI;
        if (seg.k === 'wiggle') {
          s.clip = 'wiggle';
          s.time = ((t - seg.t0) % 0.36);
        } else clip(seg.k);
        // a crumb sneeze plays over the nibble (juice 18)
        const act = this.acts.get(b.id * 16 + i);
        if (act && this.time - act < 0.5 && seg.k === 'nibble') {
          s.clip = 'sneeze';
          s.time = this.time - act;
        }
        break;
      }
      case 'back':
      case 'off': {
        this.mob = 0.6;
        this.moving = true;
        // home round the food, up the corridor, to the foot of its basket's wall (then it jumps in: hopin); or (its
        // basket left early) off the table
        const pts = seg.path ?? [seg.fx, seg.fz, seg.tx, seg.tz];
        alongPath(pts, u, this.pt);
        s.x = this.pt[0];
        s.z = this.pt[1];
        s.yaw = this.pt[2];
        const len = pathLength(pts);
        s.y = this.leapY(seg, pts);
        this.leapPose(s);
        clip('waddle');
        s.time = ((len * u) / (TUNING.stride * 0.6 * this.kh)) * (this.beans.clips.waddle?.duration ?? 0.6) + i * 0.2;
        s.eyes = b.full ? 2 : undefined;
        break;
      }
      case 'hopin': {
        // owner, 2026-11-27: kittens "don't jump into the bowl when done, they just clip through it". From the foot
        // of the wall, up over the rim and down onto its seat; the clip jumps (0.55 kitten heights) and lands at 80%.
        // It sets off exactly where its walk home ended (the director's foot of the wall: a foot worked out again here
        // from the pile's seat of the moment could lie a kitten's length away, and it blinked there)
        const fx = seg.fx;
        const fz = seg.fz;
        const k = Math.min(1, u / 0.8);
        const h = hopAhead(k);
        s.x = fx + (homeX - fx) * h;
        s.z = fz + (homeZ - fz) * h;
        const band = WALL_BAND * this.kh;
        const ka = hopAheadAt(wallCross(fx, fz, homeX, homeZ, bp.x, bp.z, BASKET_WALL + band));
        const kb = hopAheadAt(wallCross(fx, fz, homeX, homeZ, bp.x, bp.z, BASKET_WALL - band));
        s.y = bp.y + wallJump(k, ka, kb, homeY - bp.y, this.kh, 0.55 * this.kh);
        s.yaw = Math.atan2(homeX - fx, homeZ - fz);
        clip('hop_in');
        break;
      }
    }
    // the cushion row sliding to its new spacing (the spare cushion): a kitten on its way out of or into the basket goes
    // with it, as its seat does (the director's plans already have the new places, except a piece under way then)
    if ((seg.k === 'run' || seg.k === 'back' || seg.k === 'hopin') && seg.t0 >= this.slotsNow && !seg.kept) {
      const sd = this.slideDx(b);
      if (sd !== 0) s.x += sd * Math.max(0, Math.min(1, s.z - CORRIDOR_Z + 1));
    }
    // in a tight gap between blocks a kitten squeezes smaller rather than overlap the food; in a leap over food it eases
    // from its full size high up to that size on landing (no pop)
    if (s.y < 0.05) s.scale = this.squeeze(s.x, s.z);
    else if (this.leapNow > 0) {
      const q = this.squeeze(s.x, s.z);
      s.scale = q + (this.kh - q) * Math.min(1, this.leapNow / (0.5 * this.kh));
    }
    return true;
  }

  private pt = [0, 0, 0, 0];
  private slideA = new THREE.Vector3();
  private slideB = new THREE.Vector3();

  /** How far a basket's cushion still is from its new place while the cushion row slides (slotPos), or 0. */
  private slideDx(b: VBasket): number {
    if (b.slot < 0 || b.slot >= this.slotsFrom || this.time - this.slotsAt >= 0.35 || this.time < this.slotsAt) return 0;
    const slots = this.ctrl?.slots ?? 5;
    return this.slotPos(b.slot, slots, this.slideA).x - slotToWorld(b.slot, slots, this.slideB).x;
  }
  private edge = [0, 0];

  /** Height of a leap over food (seg.leap) at the point alongPath last gave (this.pt). */
  private leapY(seg: Seg, pts: number[]): number {
    if (seg.leap === undefined || this.pt[3] !== seg.leap) return 0;
    const i = seg.leap * 2;
    const leg = hyp(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
    const v = leg > 1e-6 ? hyp(this.pt[0] - pts[i], this.pt[1] - pts[i + 1]) / leg : 1;
    // a long leap (Treat Whistle) goes higher: about a quarter of its length
    const top = Math.max(LAYOUT.blockH * this.blocks.cell + 0.5 * this.kh, 0.25 * leg);
    const y = Math.sin(Math.PI * Math.min(1, v)) * top;
    this.leapNow = y;
    return y;
  }
  /** the height of the leap over food the kitten being drawn is in (0: none) */
  private leapNow = 0;

  /** In a leap over food the kitten stretches into a pounce (more of it the higher it is). */
  private leapPose(s: { clipB?: string; timeB?: number; blend?: number }): void {
    if (this.leapNow <= 0) return;
    s.clipB = 'pounce';
    s.timeB = 0.1;
    s.blend = Math.min(1, this.leapNow / (0.3 * this.kh));
  }

  private headingOf(g: Seg): number {
    const pts = g.path ?? [g.fx, g.fz, g.tx, g.tz];
    const n = pts.length;
    return Math.atan2(pts[n - 2] - pts[n - 4], pts[n - 1] - pts[n - 3]);
  }

  /**
   * The kitten's size at a point: its normal size, or smaller where blocks on screen are closer than its footprint
   * (a kitten's radius is KITTEN_RADIUS heights). Never below 55% of the normal size.
   */
  squeeze(x: number, z: number): number {
    return Math.max(this.kh * 0.55, Math.min(this.kh, this.room(x, z) / KITTEN_RADIUS));
  }

  /** this frame's baskets sitting on their cushions (x, z pairs): kittens are not nudged into their walls */
  private walls = new Float32Array(32);
  private wallN = 0;

  /** Distance from (x, z) to the nearest block still on the board or basket wall (Infinity when none is near). */
  room(x: number, z: number): number {
    let room = Infinity;
    for (let w = 0; w < this.wallN; w++) room = Math.min(room, Math.max(0, hyp(x - this.walls[w * 2], z - this.walls[w * 2 + 1]) - BASKET_WALL));
    const lv = this.level;
    if (!lv) return room;
    const c = this.blocks.cell;
    const gx = x / c + (lv.w - 1) / 2;
    const gy = (z - LAYOUT.pictureZ) / c + (lv.h - 1) / 2;
    const cx = Math.round(gx);
    const cy = Math.round(gy);
    if (cx < -2 || cy < -2 || cx > lv.w + 1 || cy > lv.h + 1) return room;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (!this.blocks.has(cx + dx, cy + dy)) continue;
        const ex = Math.max(0, Math.abs(gx - (cx + dx)) - 0.5) * c;
        const ez = Math.max(0, Math.abs(gy - (cy + dy)) - 0.5) * c;
        room = Math.min(room, hyp(ex, ez));
      }
    }
    return room;
  }

  /** Doubles the crowd buffers, keeping what this frame already wrote. */
  private growCrowd(): void {
    const n = this.crowdMob.length * 2;
    const grow = <T extends Float32Array | Uint8Array | Int32Array>(a: T, b: T): T => (b.set(a), b);
    this.crowdMob = grow(this.crowdMob, new Float32Array(n));
    this.crowdX = grow(this.crowdX, new Float32Array(n));
    this.crowdZ = grow(this.crowdZ, new Float32Array(n));
    this.crowdMove = grow(this.crowdMove, new Uint8Array(n));
    this.crowdKey = grow(this.crowdKey, new Int32Array(n));
    this.crowdLift = grow(this.crowdLift, new Float32Array(n));
    this.crowdDuck = grow(this.crowdDuck, new Float32Array(n));
    this.crowdI = grow(this.crowdI, new Int32Array(n));
    this.crowdSlack = grow(this.crowdSlack, new Float32Array(n));
  }

  /**
   * Kittens on the board never go through one another (owner, 2026-11-27: walk round, leapfrog or bump, "as cutesy as
   * possible"):
   *   - kittens standing still (eating, sitting, waiting) shuffle apart: the waiting one gives way, the eating one
   *     hardly moves, nobody moves toward the food, and the shuffle eases in and out;
   *   - a kitten on the move that meets another hops over it, leapfrog style, in a stretched pounce pose; the other
   *     ducks, ears flat, eyes shut; two on the move: the one with the higher number hops. Now and then a boop earns a
   *     little heart. Two going the same way run side by side instead;
   *   - now and then two bonk heads (bonks()).
   * Then all of this frame's basket kittens are drawn. Returns the new kitten count. `now` is the director's time.
   */
  private spread(n: number, nk: number, dt: number, now: number): number {
    this.lastCrowd = n;
    const S = KITTEN_SPACING * this.kh;
    const X = this.crowdX;
    const Z = this.crowdZ;
    const M = this.crowdMob;
    const V = this.crowdMove;
    const L = this.crowdLift;
    const D = this.crowdDuck;
    const C = this.crowd;
    for (let i = 0; i < n; i++) {
      X[i] = C[i].x;
      Z[i] = C[i].z;
      L[i] = 0;
      D[i] = 0;
      if (C[i].y > 0.05) M[i] = 0; // in the air (out of or into the basket, over food): leave it be
    }
    // standing kittens shuffle apart
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < n; i++) {
        if (M[i] <= 0) continue;
        for (let j = i + 1; j < n; j++) {
          if (M[j] <= 0) continue;
          // (too far apart to matter: most pairs, so this comes first)
          let dx = X[j] - X[i];
          let dz = Z[j] - Z[i];
          let d = dx * dx + dz * dz;
          if (d >= S * S) continue;
          if (V[i] && V[j]) {
            // two on the move the same way (owner, 2026-11-27: "sometimes the kittens float over each other when running
            // around"): they step apart and run side by side instead of one riding over the other
            if (this.sameWay(C[i].yaw, C[j].yaw)) this.sideBySide(i, j, S);
            continue;
          }
          // a kitten on the move keeps to its route; a waiting one makes way for it early (an eating one stays: the
          // walker hops over it)
          let wi = M[i] / (M[i] + M[j]);
          if (V[i] || V[j]) {
            if ((V[i] ? M[j] : M[i]) !== 1) continue;
            wi = V[i] ? 0 : 1;
          }
          d = Math.sqrt(d);
          // exactly on top of each other: part them in a direction of their own
          let o = S - d;
          if (d < 1e-4) {
            dx = Math.cos(i * 2.4 + j);
            dz = Math.sin(i * 2.4 + j);
            d = 1;
            o = S;
          }
          this.nudge(i, (-dx / d) * o * wi, (-dz / d) * o * wi);
          this.nudge(j, (dx / d) * o * (1 - wi), (dz / d) * o * (1 - wi));
        }
      }
    }
    const a = 1 - Math.exp(-dt * 22);
    for (let i = 0; i < n; i++) {
      const c = C[i];
      const k = this.crowdK[i];
      let off = this.crowdOff.get(k);
      if (!off) {
        off = { sy: 0, sf: -10, lc: '', lt: 0, fc: '', ft: 0, fa: -10, x: 0, z: 0, on: 0, ax: 0, az: 0, bx: 0, bz: 0, px: 0, pz: 0, pf: -10, vx: 0, vz: 0, lift: 0, bonkAt: -Infinity, rx: 0, rz: 0, slide: 0, yaw: 0, plan: null, rolled: null, rolledAt: -Infinity, next: 0, pass: null, fClip: "idle", fTime: 0, fClipB: undefined, fTimeB: 0, fBlend: 0, home: false, halo: false, wideUntil: -Infinity };
        this.crowdOff.set(k, off);
      }
      this.crowdOffs[i] = off;
      let tx = X[i] - c.x;
      let tz = Z[i] - c.z;
      const m = hyp(tx, tz);
      if (m > S) {
        tx *= S / m;
        tz *= S / m;
      }
      off.x += (tx - off.x) * a;
      off.z += (tz - off.z) * a;
      // the nudge applies where there is room for it; where there is not, it fades out (and back in) rather than snap
      const fits = M[i] > 0 && (off.x * off.x + off.z * off.z) > 1e-8 && this.room(c.x + off.x, c.z + off.z) >= Math.max(KITTEN_RADIUS * this.kh * 0.62, Math.min(this.room(c.x, c.z), KITTEN_RADIUS * this.kh));
      off.on += ((fits ? 1 : 0) - off.on) * a;
      // the shifts drawn on top of its timeline never take a kitten past its top pace (owner, 2026-11-27: "the kittens
      // start moving so fast"): what its timeline moves it this frame comes first, the shifts get what is left
      const cont = off.pf === this.pileFrame - 1;
      off.vx = cont ? c.x - off.px : 0;
      off.vz = cont ? c.z - off.pz : 0;
      off.px = c.x;
      off.pz = c.z;
      off.pf = this.pileFrame;
      let sx = off.x * off.on - off.ax;
      let sz = off.z * off.on - off.az;
      const sm = hyp(sx, sz);
      const cap = SHUFFLE_PACE * this.kh * dt;
      if (sm > cap) {
        sx *= cap / sm;
        sz *= cap / sm;
      }
      const f = this.paceRoom(off, sx, sz, dt);
      off.ax += sx * f;
      off.az += sz * f;
      if (Math.abs(off.ax) + Math.abs(off.az) > 1e-4) {
        c.x += off.ax;
        c.z += off.az;
        c.scale = this.squeeze(c.x, c.z);
      }
      X[i] = c.x;
      Z[i] = c.z;
    }
    this.bonks(n, now, S, dt);
    const O = this.crowdOffs;
    // kittens on the move leapfrog over the others (a quick hop: crossing or head on); the others duck. Two going the
    // same way never hop: they are running side by side (above), and a hop would last as long as they stay together
    for (let i = 0; i < n; i++) {
      if (M[i] <= 0) continue;
      const bi = now - O[i].bonkAt < BONK_HOLD;
      for (let j = i + 1; j < n; j++) {
        if (M[j] <= 0 || (!V[i] && !V[j])) continue;
        const d = hyp(X[j] - X[i], Z[j] - Z[i]);
        if (d >= S) continue;
        if (V[i] && V[j] && this.sameWay(C[i].yaw, C[j].yaw)) continue;
        const bj = now - O[j].bonkAt < BONK_HOLD;
        if (bi && bj) continue; // bonking each other
        // just bonked: stepping round each other, so no hop unless they are still squarely in the way
        if ((O[i].pass === this.crowdK[j] || O[j].pass === this.crowdK[i]) && d > 0.7 * S && now - Math.max(O[i].bonkAt, O[j].bonkAt) < BONK_HOLD + BONK_PASS) continue;
        // round bodies: the hop rises as the two centres close in (a dome), so they never meet
        const v = Math.sqrt(1 - (d / S) * (d / S));
        // one sitting back from a bonk does not hop: the other one does, if it is on the move
        let hop = V[i] && (!V[j] || this.crowdKey[i] > this.crowdKey[j]) ? i : j;
        if (bi || bj) {
          hop = bi ? j : i;
          if (!V[hop]) continue;
        }
        const low = hop === i ? j : i;
        if (v > L[hop]) L[hop] = v;
        if (v > D[low]) D[low] = v;
      }
    }
    let overlap = false;
    this.maxLift = 0;
    for (let i = 0; i < n; i++) {
      const c = C[i];
      const off = O[i];
      // a change of pose cross-fades (the old one held where it was), as in the Playroom; a hop, a duck or a bonk
      // below takes over the second pose when there is one
      const fresh = off.sf !== this.pileFrame - 1;
      if (!fresh && off.lc && c.clip !== off.lc && !c.clipB) {
        off.fc = off.lc;
        off.ft = off.lt;
        off.fa = this.time;
      }
      off.lc = c.clip;
      off.lt = c.time;
      const fu = (this.time - off.fa) / 0.16;
      if (fu < 1 && off.fc && !c.clipB) {
        c.clipB = c.clip;
        c.timeB = c.time;
        c.clip = off.fc;
        c.time = off.ft;
        c.blend = smooth01(fu);
      }
      const tb = now - off.bonkAt;
      if (tb >= 0 && tb < BONK_HOLD) {
        // Fable's "hard to miss" beat: frozen on the touch, then the bonk clip (blended in over 0.05 s), facing the
        // other one; swollen to 1.3 (overshooting to 1.4) until it shakes it off; one little hop as it is pushed back;
        // in its basket, lifted above the pile for the whole beat
        c.yaw = off.yaw;
        if (tb < BONK_FREEZE) {
          c.clip = off.fClip;
          c.time = off.fTime;
          c.clipB = off.fClipB;
          c.timeB = off.fTimeB;
          c.blend = off.fBlend;
        } else if (tb < BONK_FREEZE + 0.05) {
          c.clipB = 'bonk';
          c.timeB = tb - BONK_FREEZE;
          c.blend = (tb - BONK_FREEZE) / 0.05;
        } else {
          c.clip = 'bonk';
          c.time = tb - BONK_FREEZE;
          c.clipB = undefined;
          c.blend = 0;
        }
        c.eyes = undefined;
        const big = tb < 0.08 ? 1 + 0.4 * smooth01(tb / 0.08) : tb < 0.16 ? 1.4 - 0.1 * smooth01((tb - 0.08) / 0.08) : tb < 1.25 ? 1.3 : 1.3 - 0.3 * smooth01((tb - 1.25) / 0.25);
        c.scale *= big;
        if (tb > 0.08 && tb < 0.38) c.y += 0.3 * this.kh * Math.sin((Math.PI * (tb - 0.08)) / 0.3);
        if (off.home) c.y += 0.5 * this.kh * Math.min(smooth01(tb / 0.1), smooth01((BONK_HOLD - tb) / 0.25));
        if (!off.halo && tb >= 0.95) {
          off.halo = true;
          this.fxAt('fx.sparkle', c.x, c.y + this.kh * 1.05 * big, c.z, 0xffe07a, Math.max(this.kh, 0.85));
        }
      } else if (this.time < off.wideUntil && L[i] === 0 && D[i] === 0) {
        // standing near a bonk: wide eyes for a moment
        c.eyes = EYES.wide;
      } else if (L[i] > 0) {
        if (L[i] > this.maxLift) this.maxLift = L[i];
        c.y += L[i] * 0.62 * this.kh;
        c.clipB = 'pounce';
        c.timeB = 0.1;
        c.blend = Math.min(1, L[i] * 1.6);
        c.eyes = EYES.happy;
        // the start of a hop: now and then a little heart over the two of them
        if (off.lift === 0 && this.time > this.boopAt && Math.random() < 0.3 && this.tier !== 'low' && !this.reducedMotion) {
          this.boopAt = this.time + 0.6;
          this.fxAt('fx.heart', c.x, c.y + this.kh * 1.3, c.z, 0xff9ec8, this.kh * 0.55);
        }
      } else if (D[i] > 0) {
        c.clipB = 'droop';
        c.timeB = 0.8;
        c.blend = Math.min(1, D[i] * 1.8);
        if (D[i] > 0.25) c.eyes = EYES.happy;
      }
      off.lift = L[i];
      // the turn: eased toward the way it faces now, never faster than a kitten turns (as in the Playroom)
      if (fresh) off.sy = c.yaw;
      else {
        const dy = angleTo(off.sy, c.yaw);
        off.sy += Math.sign(dy) * Math.min(Math.abs(dy) * Math.min(1, dt * 14), 12 * dt);
      }
      off.sf = this.pileFrame;
      c.yaw = off.sy;
      this.beans.set(nk++, c);
    }
    // the check: two kittens on the ground closer than 70% of a kitten's width, neither one hopping
    for (let i = 0; i < n && !overlap; i++) {
      if (M[i] <= 0 || L[i] > 0) continue;
      for (let j = i + 1; j < n; j++) {
        if (M[j] <= 0 || L[j] > 0) continue;
        if (hyp(X[j] - X[i], Z[j] - Z[i]) < S * 0.7) {
          overlap = true;
          break;
        }
      }
    }
    if (n > 1) {
      this.crowdStats.frames++;
      if (overlap) this.crowdStats.overlaps++;
    }
    if (this.overlapStats.on && n > 1) {
      const st = this.overlapStats;
      const kh = this.kh;
      st.frames++;
      for (let i = 0; i < n; i++) {
        if (C[i].y > 0.05 || L[i] > 0) continue;
        for (let j = i + 1; j < n; j++) {
          if (C[j].y > 0.05 || L[j] > 0) continue;
          // two bonking heads together are meant to touch
          if (now - O[i].bonkAt < BONK_HOLD && now - O[j].bonkAt < BONK_HOLD) continue;
          const d = hyp(C[j].x - C[i].x, C[j].z - C[i].z);
          if (d < 0.5 * kh) st.squish++;
          if (d < 0.3 * kh) {
            st.headOn++;
            // what they were doing: on the move (V) or standing, free to shuffle (M 1) or held (eating, at a basket)
            const what = (k: number) => (M[k] <= 0 ? 'fixed' : V[k] ? 'moving' : M[k] >= 1 ? 'standing' : 'held');
            const key = 'play ' + [what(i), what(j)].sort().join('+') + (V[i] && V[j] ? (this.sameWay(C[i].yaw, C[j].yaw) ? ' same way' : ' crossing') : '');
            st.win.set(key, (st.win.get(key) ?? 0) + 1);
          }
        }
      }
    }
    return nk;
  }

  /**
   * Head bonks (owner, 2026-11-27: "I'm not seeing them bonk heads at all. They should do it sometimes"; the beat is
   * Fable's, docs/09_JUICE_CHECKLIST.md "Head bonk"). Two kittens on the move that meet head on (1 in 3), or one
   * walking into a kitten that waits there with time to spare (1 in 6): eyes go wide as they close in, then a bonk,
   * both pushed back a little, dazed, and on they go, stepping round each other. At most one every 2.5 s, one per
   * kitten every 4 s, and one for certain when 20 s have passed without. Only kittens the director can hold for it
   * (Director.hold: walking home or off, or running to food it would wait at anyway): nothing hurries afterwards.
   * Also moves the kittens in or just after a bonk (crowdX/Z and the crowd states).
   */
  private bonks(n: number, now: number, S: number, dt: number): void {
    const X = this.crowdX;
    const Z = this.crowdZ;
    const M = this.crowdMob;
    const C = this.crowd;
    const O = this.crowdOffs;
    const K = this.crowdK;
    // in a bonk: pushed back 0.3 kitten heights (0.08 to 0.38 s, easing out), forward again as it sets off, then half a
    // spacing to its own right while it passes the one it bonked
    // The step drawn follows that at SHUFFLE_PACE at most, and fades where there is no room or the kitten is in the air
    // (jumping into its basket): it used to switch off in one frame.
    const cap = SHUFFLE_PACE * this.kh * dt;
    for (let i = 0; i < n; i++) {
      const o = O[i];
      const tb = now - o.bonkAt;
      const c = C[i];
      let ox = 0;
      let oz = 0;
      if (tb >= 0 && tb < BONK_HOLD + BONK_PASS && o.slide && M[i] > 0) {
        const u = tb < BONK_HOLD ? Math.min(1, Math.max(0, (tb - 0.08) / 0.3)) : 0;
        const back = tb < BONK_HOLD ? 1 - (1 - u) * (1 - u) : Math.max(0, 1 - (tb - BONK_HOLD) / 0.2);
        ox = o.rx * 0.3 * this.kh * back;
        oz = o.rz * 0.3 * this.kh * back;
        if (tb >= BONK_HOLD) {
          // to its right as it faced the other one (its heading now would swing the step across when its way turns)
          const r = Math.max(0, Math.min(1, (tb - BONK_HOLD) / 0.2, (BONK_HOLD + BONK_PASS - tb) / 0.2)) * 0.5 * S;
          ox += Math.cos(o.yaw) * r;
          oz -= Math.sin(o.yaw) * r;
        }
        if (this.room(c.x + ox, c.z + oz) < KITTEN_RADIUS * this.kh * 0.62) ox = oz = 0;
      }
      let sx = ox - o.bx;
      let sz = oz - o.bz;
      const sm = hyp(sx, sz);
      if (sm > cap) {
        sx *= cap / sm;
        sz *= cap / sm;
      }
      const f = this.paceRoom(o, sx, sz, dt);
      o.bx += sx * f;
      o.bz += sz * f;
      if (Math.abs(o.bx) + Math.abs(o.bz) < 1e-4) continue;
      c.x += o.bx;
      c.z += o.bz;
      X[i] = c.x;
      Z[i] = c.z;
    }
    if (this.bonkHeart.at <= now) {
      this.bonkHeart.at = Infinity;
      this.fxAt('fx.heart', this.bonkHeart.x, this.bonkHeart.y, this.bonkHeart.z, 0xff9ec8, this.kh * 0.55);
    }
    if (!this.dir || this.reducedMotion || this.mode !== 'play') return;
    // behind the quota (or no bonk yet 6 s into the level: the first falls in its first 20 s), and far behind; quota
    // bonks wait for a calmer moment (at most 14 kittens out) and the nearer half of the board unless far behind
    const behind = this.bonkBehind();
    const eaten = 1 - this.dir.viewBlocks / Math.max(1, this.levelBlocks);
    const far = this.levelBonks < this.bonksDue() - 1 || (this.levelBonks === 0 && this.time - this.levelAt > 20) || eaten > 0.9;
    let out = 0;
    for (let i = 0; i < n; i++) if (M[i] > 0) out++;
    const calm = far || out <= 14;
    for (let i = 0; i < n; i++) {
      if (M[i] <= 0 || now - O[i].bonkAt < BONK_HOLD + BONK_PASS) continue;
      for (let j = i + 1; j < n; j++) {
        if (M[j] <= 0 || now - O[j].bonkAt < BONK_HOLD + BONK_PASS) continue;
        const oi = O[i];
        const oj = O[j];
        const d = hyp(X[j] - X[i], Z[j] - Z[i]);
        if (d > 1.6 * S) {
          if (oi.plan === K[j]) oi.plan = oj.plan = null;
          continue;
        }
        // behind the quota: two basket-mates on the move (setting off together, or on their way home) that touch bonk
        // too, out on the board where it shows (the owner saw none: every one was the in-basket fallback below, hidden
        // in the pile)
        let kind = this.bonkKind(i, j, d);
        if (!kind && d < S && this.crowdB[i] === this.crowdB[j] && behind && this.onTheMove(K[i], now) && this.onTheMove(K[j], now)) kind = 3;
        if (!kind) continue;
        if (oi.plan !== K[j]) {
          // the dice: once per meeting
          if (oi.rolled === K[j] && this.time - oi.rolledAt < 3) continue;
          // two bonks at least 1.2 s apart (owner, 2026-11-28: "Lots of bonking may happen and that's fine"); behind
          // the quota 1 s, no dice, in a calm moment near the camera
          if (this.time - this.bonkLast < (behind ? 1 : 1.2) || this.time < oi.next - (behind ? 2 : 0) || this.time < oj.next - (behind ? 2 : 0)) continue;
          if (behind && !far && (!calm || (Z[i] + Z[j]) / 2 < LAYOUT.pictureZ)) continue;
          // only a pair that can stop for it (checked again at the touch)
          if (!this.canBonk(i, now) || !this.canBonk(j, now)) continue;
          oi.rolled = K[j];
          oj.rolled = K[i];
          oi.rolledAt = oj.rolledAt = this.time;
          // most meetings bonk: four in five head-on, one in two a walker into a waiting kitten
          if (!behind && Math.random() >= (kind === 1 ? 0.8 : 0.55)) continue;
          oi.plan = K[j];
          oj.plan = K[i];
        }
        if (d >= S) {
          // closing in: eyes wide
          C[i].eyes = EYES.wide;
          C[j].eyes = EYES.wide;
        } else if (this.canBonk(i, now) && this.canBonk(j, now)) {
          this.startBonk(i, j, now);
          this.startBonk(j, i, now);
          this.bonkLast = this.time;
          this.levelBonks++;
          this.onBonk?.();
          this.mamaBonk();
          this.heartAfterBonk(i, j, now);
        } else oi.plan = oj.plan = null;
      }
    }
    // still behind the quota: a kitten that has just jumped back into its basket bumps heads with a basket-mate that is
    // at home (both sit still for the whole bonk: nothing is held or hurried); not for the early first bonk, which the
    // board gets first, until 20 s have gone by
    if ((far || this.levelBonks < this.bonksDue()) && calm && this.time - this.bonkLast >= 2) {
      for (let i = 0; i < n; i++) {
        const ki = K[i];
        const b = this.crowdB[i];
        if (!ki || !b || now - O[i].bonkAt < BONK_HOLD + BONK_PASS || !this.justHome(ki, now) || !this.stillFor(ki, now)) continue;
        let mate = -1;
        for (let j = 0; j < n; j++) {
          if (j === i || this.crowdB[j] !== b || !K[j] || now - O[j].bonkAt < BONK_HOLD + BONK_PASS) continue;
          if (this.atHome(K[j], now) && this.stillFor(K[j], now)) {
            mate = j;
            break;
          }
        }
        if (mate < 0) continue;
        this.startBonk(i, mate, now);
        this.startBonk(mate, i, now);
        this.bonkLast = this.time;
        this.levelBonks++;
        this.onBonk?.();
        this.mamaBonk();
        this.heartAfterBonk(i, mate, now);
        break;
      }
    }
    this.bonkPrev = now;
  }

  /** Behind the level's bonk quota, or no bonk yet 6 s into the level (Fable: the first falls in its first 20 s). */
  private bonkBehind(): boolean {
    return this.levelBonks < this.bonksDue() || (this.levelBonks === 0 && this.time - this.levelAt > 6);
  }

  /** A heart over crowd kittens i and j, 1.3 s after their touch (Fable: always), above the lift of an in-basket bonk. */
  private heartAfterBonk(i: number, j: number, now: number): void {
    this.bonkHeart.at = now + 1.3;
    this.bonkHeart.x = (this.crowdX[i] + this.crowdX[j]) / 2;
    this.bonkHeart.y = Math.max(this.crowd[i].y, this.crowd[j].y) + this.kh * (this.crowdOffs[i].home ? 2.1 : 1.6);
    this.bonkHeart.z = (this.crowdZ[i] + this.crowdZ[j]) / 2;
  }

  /** The kitten is running to food or walking home now (a run or back piece under way). */
  private onTheMove(k: VKitten, now: number): boolean {
    for (let j = k.segs.length - 1; j >= 0; j--) {
      const g = k.segs[j];
      if (g.t0 <= now && now < g.t1) return g.k === 'back' || g.k === 'run';
    }
    return false;
  }

  /** The kitten's jump into its basket ended since the last bonk check. */
  private justHome(k: VKitten, now: number): boolean {
    for (let j = k.segs.length - 1; j >= 0; j--) {
      const g = k.segs[j];
      if (g.t1 > now) {
        if (g.t0 <= now) return false;
        continue;
      }
      return g.k === 'hopin' && g.t1 > this.bonkPrev;
    }
    return false;
  }

  /** Nothing starts for this kitten during a bonk from now. */
  private stillFor(k: VKitten, now: number): boolean {
    return !k.segs.some((g) => g.t1 > now && g.t0 < now + BONK_HOLD + 0.2);
  }

  /**
   * Which kind of bonk crowd kittens i and j (d apart) may have: 1 both on the move and heading at each other, 2 one of
   * them on the move straight at the other, which waits there with time to spare; 0 none.
   */
  private bonkKind(i: number, j: number, d: number): number {
    const V = this.crowdMove;
    const C = this.crowd;
    const dx = (this.crowdX[j] - this.crowdX[i]) / Math.max(1e-6, d);
    const dz = (this.crowdZ[j] - this.crowdZ[i]) / Math.max(1e-6, d);
    if (V[i] && V[j]) return Math.cos(C[i].yaw - C[j].yaw) < -0.5 && this.facing(i, dx, dz) && this.facing(j, -dx, -dz) ? 1 : 0;
    const w = V[i] ? i : V[j] ? j : -1;
    if (w < 0) return 0;
    const s = w === i ? j : i;
    return this.crowdMob[s] === 1 && this.crowdSlack[s] >= BONK_HOLD + 0.15 && (w === i ? this.facing(i, dx, dz) : this.facing(j, -dx, -dz)) ? 2 : 0;
  }

  /** Crowd kitten k heads within 60 degrees of the direction (dx, dz) (a unit vector). */
  private facing(k: number, dx: number, dz: number): boolean {
    return Math.sin(this.crowd[k].yaw) * dx + Math.cos(this.crowd[k].yaw) * dz > 0.5;
  }

  /** Crowd kitten i can stop for a bonk now: it is not walking, or the director can hold its walk. */
  private canBonk(i: number, now: number): boolean {
    return !this.crowdMove[i] || (this.dir?.canHold(this.crowdB[i], this.crowdI[i], now, BONK_HOLD) ?? false);
  }

  /** Crowd kitten a bonks kitten b: the director holds it (when walking), and the stars pop over its head. */
  private startBonk(a: number, b: number, now: number): void {
    const o = this.crowdOffs[a];
    const walking = this.crowdMove[a] === 1;
    if (walking) this.dir!.hold(this.crowdB[a], this.crowdI[a], now, BONK_HOLD);
    const dx = this.crowdX[a] - this.crowdX[b];
    const dz = this.crowdZ[a] - this.crowdZ[b];
    const d = Math.max(1e-6, hyp(dx, dz));
    o.bonkAt = now;
    o.rx = dx / d;
    o.rz = dz / d;
    // a waiting kitten that was bumped does not slide
    o.slide = walking ? 1 : 0;
    o.yaw = Math.atan2(-dx, -dz);
    o.plan = null;
    o.pass = this.crowdK[b];
    o.next = this.time + 3;
    const c = this.crowd[a];
    o.fClip = c.clip;
    o.fTime = c.time;
    o.fClipB = c.clipB;
    o.fTimeB = c.timeB ?? 0;
    o.fBlend = c.blend ?? 0;
    o.home = this.atHome(this.crowdK[a], now);
    o.halo = false;
    this.fxAt('fx.bonk', c.x, c.y + this.kh * 1.05 * 1.3 + (o.home ? 0.5 * this.kh : 0), c.z, 0xffe07a, Math.max(this.kh, 0.85));
    // the kittens standing close by look round, eyes wide
    for (let i = 0; i < this.lastCrowd; i++) {
      if (i === a || i === b || this.crowdMove[i]) continue;
      if (hyp(this.crowdX[i] - c.x, this.crowdZ[i] - c.z) < 2.5 * this.kh) this.crowdOffs[i].wideUntil = this.time + 0.6;
    }
  }

  /**
   * How much of a shift step (sx, sz) a kitten may take this frame (0..1) without being drawn moving faster than
   * PACE_SLACK x its top pace, given how far it moves already (o.vx, o.vz), which then includes the step. A step to the
   * side of a run costs little speed, one along it a lot.
   */
  private paceRoom(o: CrowdOff, sx: number, sz: number, dt: number): number {
    const lim = PACE_SLACK * TUNING.runPace * this.kh * dt * (this.dir?.speed ?? 1);
    const ss = sx * sx + sz * sz;
    if (ss < 1e-12) return 1;
    const vs = o.vx * sx + o.vz * sz;
    const vv = o.vx * o.vx + o.vz * o.vz;
    let f = 1;
    if (vv + 2 * vs + ss > lim * lim) {
      const disc = vs * vs - ss * (vv - lim * lim);
      f = disc < 0 ? 0 : Math.max(0, Math.min(1, (-vs + Math.sqrt(disc)) / ss));
    }
    // held back by one ahead: it slows, at most to a stop, never walks backwards with its legs running forward
    if (vs < 0 && vv > 1e-10) f = Math.min(f, vv / -vs);
    o.vx += sx * f;
    o.vz += sz * f;
    return f;
  }

  /** Two headings (yaw, atan2(dx, dz)) less than 60 degrees apart. */
  private sameWay(a: number, b: number): boolean {
    return Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) > 0.5;
  }

  /** Crowd kittens i and j, closer than S and going the same way: each steps half the gap out to its own side. */
  private sideBySide(i: number, j: number, S: number): void {
    const X = this.crowdX;
    const Z = this.crowdZ;
    const dx = X[j] - X[i];
    const dz = Z[j] - Z[i];
    const d = hyp(dx, dz);
    if (d >= S) return;
    // square to their mean heading; j goes to the side it is already on (or by number when exactly in line)
    const yaw = Math.atan2(Math.sin(this.crowd[i].yaw) + Math.sin(this.crowd[j].yaw), Math.cos(this.crowd[i].yaw) + Math.cos(this.crowd[j].yaw));
    let px = Math.cos(yaw);
    let pz = -Math.sin(yaw);
    const side = dx * px + dz * pz;
    if (side < 0 || (Math.abs(side) < 1e-4 && this.crowdKey[i] > this.crowdKey[j])) {
      px = -px;
      pz = -pz;
    }
    // how far apart they are across: open that up to a whole spacing, half each
    const o = (Math.sqrt(Math.max(0, S * S - (d * d - side * side))) - Math.abs(side)) * 0.5;
    if (o <= 0) return;
    // no room side by side (between blocks, along a wall), or their ways cross at a narrow angle (closing in across,
    // an X): the one behind falls in behind the other instead, a step back along its way (as in the Playroom, never
    // one through the other); the one ahead keeps its pace
    const base = KITTEN_RADIUS * this.kh * 0.62;
    const vi = this.crowdOff.get(this.crowdK[i]);
    const vj = this.crowdOff.get(this.crowdK[j]);
    const closing = vi && vj ? (vj.vx - vi.vx) * px + (vj.vz - vi.vz) * pz < -0.002 : false;
    if (closing || this.room(X[i] - px * o, Z[i] - pz * o) < base || this.room(X[j] + px * o, Z[j] + pz * o) < base) {
      const hx = Math.sin(yaw);
      const hz = Math.cos(yaw);
      const along = dx * hx + dz * hz; // > 0: j is ahead
      const gap = Math.sqrt(Math.max(0, S * S - side * side)) - Math.abs(along);
      if (gap > 0) this.nudge(along >= 0 ? i : j, -hx * gap, -hz * gap);
      return;
    }
    this.nudge(i, -px * o, -pz * o);
    this.nudge(j, px * o, pz * o);
  }

  /**
   * Moves crowd kitten i by (dx, dz) unless that brings it closer to the food than it may be; blocked, it tries a
   * little to either side, then square to either side.
   */
  private nudge(i: number, dx: number, dz: number): void {
    // it may come a little closer to the food than a full-size kitten could: it squeezes smaller there (squeeze())
    const base = Math.max(KITTEN_RADIUS * this.kh * 0.62, Math.min(this.room(this.crowdX[i], this.crowdZ[i]), KITTEN_RADIUS * this.kh));
    for (const t of NUDGE_TURNS) {
      const cs = Math.cos(t);
      const sn = Math.sin(t);
      const x = this.crowdX[i] + dx * cs - dz * sn;
      const z = this.crowdZ[i] + dx * sn + dz * cs;
      if (this.room(x, z) < base) continue;
      this.crowdX[i] = x;
      this.crowdZ[i] = z;
      return;
    }
  }

  // ---- the frame ------------------------------------------------------------------------------------

  frame(time: number, dt: number): void {
    this.time = time;
    this.nameCount = 0;
    // basket piles settle once a frame (settlePile)
    this.pileFrame++;
    this.pileDt = dt;
    this.vfx.update(time);
    const lv = this.level;
    const ctrl = this.ctrl;
    const dir = this.dir;
    const now = dir?.now ?? 0;
    let nb = 0;
    let nk = 0;
    let nc = 0;
    this.badges.begin();
    // (a level sets these again; elsewhere none are drawn)
    this.cushions.count = 0;
    this.toys.count = 0;
    this.toys.bubbles = 0;
    this.toys.bowls = 0;
    this.toys.mouse = false;
    this.toys.boxes = 0;
    this.toys.music = false;
    let nh = 0;

    if (lv && ctrl && dir && (this.mode === 'play' || this.mode === 'win' || this.mode === 'jam')) {
      const lanes = lv.lanes.length;
      // ---- cushions ----
      const slots = ctrl.slots;
      const free = ctrl.free;
      for (let i = 0; i < slots; i++) {
        this.slotPos(i, slots, v);
        // a basket sits on it (a queued one waiting in front does not count)
        let busy = false;
        for (const b of dir.baskets) if (b.slot === i && now >= b.landAt && (now < b.goneAt || this.staysAtWin(b))) busy = true;
        let glow = busy ? CUSHION_STATE.busy : free === 1 ? CUSHION_STATE.last : CUSHION_STATE.free;
        if (this.time - this.cushionFlash < 0.4 && !busy) glow = CUSHION_STATE.last;
        if (!busy && free === 1 && this.mode === 'play') glow = (Math.sin(this.time * 6) > 0 ? CUSHION_STATE.last : CUSHION_STATE.free);
        this.cushions.set(i, v.x, 0, v.z, glow, busy ? 0.72 : 1);
      }
      this.cushions.count = slots;

      // ---- baskets on cushions (and hopping there, and leaving) ----
      this.wallN = 0;
      for (const b of dir.baskets) {
        if (now >= b.goneAt || this.wallN >= 16) continue;
        const p = this.basketPos(b, now, this.bpos);
        if (!p.on || p.y > 0.3) continue;
        this.walls[this.wallN * 2] = p.x;
        this.walls[this.wallN * 2 + 1] = p.z;
        this.wallN++;
      }
      for (const b of dir.baskets) {
        // a basket that left early stays in this loop while its kittens trot off the table after it
        if (now >= b.goneAt && now >= b.offAt && !this.staysAtWin(b)) continue;
        const p = this.basketPos(b, now, this.bpos);
        if (p.on) this.baskets.set(nb++, p.x, p.y, p.z, b.color, p.squash);
        const left = b.cap - b.popped;
        const waiting = !b.full && now >= b.homeAt;
        if (p.on && now >= b.landAt - 0.05 && !(this.mode === 'win' && now >= b.leaveAt)) {
          // the badge bounces when the basket lands (juice 7) and pops a little with every bite (juice 16)
          const lu = (now - b.landAt) / 0.3;
          const pu = (this.time - (this.badgePop.get(b.id) ?? -10)) / 0.15;
          const size = 0.44 * (1 + (lu >= 0 && lu < 1 ? 0.3 * Math.sin(Math.PI * lu) : 0) + (pu >= 0 && pu < 1 ? 0.14 * Math.sin(Math.PI * pu) : 0));
          if (left > 0) this.badges.basket(p.x, p.y + 0.5, p.z + 0.95, left, b.color, size);
          else this.badges.basket(p.x, p.y + 0.5, p.z + 0.95, 0, b.color, size, 1, 'tick');
        }
        if (waiting && this.mode !== 'win') this.badges.waiting(p.x + 0.55, 1.5 + BASKET_FLOOR, p.z - 0.9, b.color, 0.34);
        if (b.lane >= 0 && b.qi >= 0) this.cushionKey[b.slot] = this.basketKey(b);
        if (p.on) nk = this.drawDozers(b, p, nk, nc);
        b.kittens.forEach((k, i) => {
          // gone off to the win's zoomies (startCelebration)
          if (this.mode === 'win' && this.joined.has(k)) return;
          const cs = this.crowd[nc] ?? (this.crowd[nc] = { x: 0, y: 0, z: 0, yaw: 0, scale: 1, color: 1, clip: 'idle', time: 0 });
          if (nk + nc < this.beans.capacity && this.sampleKitten(b, i, k, now, cs) && this.poppedIn(k, cs)) {
            this.crowdK[nc] = k;
            this.nameTag(k, b, i, cs, p.x, p.z);
            if (nc >= this.crowdMob.length) this.growCrowd();
            this.crowdMove[nc] = this.moving ? 1 : 0;
            this.crowdKey[nc] = b.id * 16 + i;
            this.crowdB[nc] = b;
            this.crowdI[nc] = i;
            this.crowdSlack[nc] = this.slack;
            this.crowdMob[nc++] = this.mob;
          }
          // forget old timeline pieces, but never the last one that has ended: a kitten waiting out on the board is
          // drawn where that one left it (owner: "sometimes kittens disappear and re-appear if they are waiting")
          while (k.segs.length > 1 && k.segs[1].t1 < now - 1) k.segs.shift();
        });
      }
      nk = this.spread(nc, nk, dt, now);
      this.lastCrowd = nc;
      nk = this.drawGhosts(nk);
      // for the checks (tools/bonk_probe.ts): the kittens drawn out on the board this frame, and where
      this.outNow.clear();
      for (let j = 0; j < nc; j++) {
        const k = this.crowdK[j];
        if (!k) continue;
        if (!this.atHome(k, now)) {
          this.outNow.add(k);
          this.outX.set(k, this.crowdX[j]);
        }
        const p = this.drawnAt.get(k) ?? [0, 0, 0];
        p[0] = this.crowdX[j];
        p[1] = this.crowdZ[j];
        p[2] = this.pileFrame;
        this.drawnAt.set(k, p);
      }
      const rs = this.rimStats;
      if (rs) {
        for (let i = 0; i < nc; i++) {
          const c = this.crowd[i];
          for (const b of dir.baskets) {
            const p = this.basketPos(b, now, this.bpos);
            if (!p.on || Math.abs(hyp(c.x - p.x, c.z - p.z) - BASKET_WALL) > KITTEN_RADIUS * this.kh * 0.5) continue;
            rs.over++;
            const dip = p.y + BASKET_RIM - c.y;
            if (dip > 0.02) {
              rs.low++;
              rs.deepest = Math.max(rs.deepest, dip / this.kh);
            }
          }
        }
      }

      // ---- lanes (the rules ran ahead: the front basket is already the next one) ----
      for (let lane = 0; lane < lanes; lane++) {
        const head = ctrl.state.head[lane];
        if (head !== this.heads[lane]) {
          if (head > this.heads[lane]) this.slide[lane] = Math.min(3, this.slide[lane] + (head - this.heads[lane]));
          else this.slide[lane] = 0;
          this.heads[lane] = head;
        }
        this.slide[lane] = Math.max(0, this.slide[lane] - dt * (this.slide[lane] > 1.2 ? 6 : 4.5));
        const q = ctrl.state.geo.lanes[lane];
        for (let r = 0; r < LANE_ROWS + 1 && head + r < q.length; r++) {
          const bk = q[head + r];
          const s = this.slide[lane];
          const over = s > 0 ? Math.sin(s * Math.PI) * 0.08 : 0;
          laneToWorld(lane, lanes, r + s - over, v);
          if (r >= LANE_ROWS && s < 0.05) break;
          let x = v.x;
          let y = 0;
          let squash = 1;
          if (r === 0) {
            const pt = this.time - this.press.at;
            if (this.press.lane === lane && pt < 0.2) squash = 1 - 0.08 * Math.sin((pt / 0.2) * Math.PI);
            const st = this.time - this.shake.at;
            if (this.shake.lane === lane && st < 0.3) x += Math.sin(st * 42) * 0.18 * (1 - st / 0.3);
            const ht = this.time - this.hintAt;
            // a hint: one hop (Mama's: three, a little smaller each)
            const hops = this.hintHops;
            if (this.hintLane === lane && ht < 0.5 * hops) y = Math.abs(Math.sin((ht / 0.5) * Math.PI)) * 0.35 * (1 - Math.floor(ht / 0.5) * 0.25);
          }
          // a sleepy basket (docs/02 section 2.10): how many more baskets it sleeps through
          const nap = bk.nap ? (r === 0 ? ctrl.napLeft(lane) : Math.max(0, bk.nap - ctrl.state.taps)) : 0;
          const rec = bk.nap ? this.napRecord(lane, head + r, nap, r === 0, x, v.z) : null;
          const turned = rec ? this.time - rec.turnAt : 0;
          const stir = nap > 0 && r === 0 && this.grumble.lane === lane ? (this.time - this.grumble.at) / 0.9 : 1;
          if (stir < 1) x += Math.sin(stir * 14) * 0.05 * (1 - stir);
          this.baskets.set(nb++, x, y, v.z, bk.color, squash);
          const peeked = r === 0 && lane === this.peekLane;
          this.badges.basket(x, y + 0.5, v.z + 0.95, bk.cap, bk.color, 0.44, r < LANE_ROWS ? 1 : 0.5, peeked ? (this.peekWait ? 'hourglass' : 'tick') : undefined);
          if (nap > 0 && rec) {
            const pu = (this.time - rec.at) / 0.25;
            // (at its right shoulder: over the middle it hid the number of the basket in front of it)
            this.badges.nap(x + 0.84, y + 0.95, v.z - 0.12, nap, 0.42 * (1 + (pu >= 0 && pu < 1 ? 0.35 * Math.sin(Math.PI * pu) : 0) + (stir < 1 ? 0.2 * Math.sin(Math.PI * stir) : 0)), r < LANE_ROWS ? 1 : 0.5);
          }
          // the whole pile (Fable: dozers below, the ones that sit up on top); all of it goes out once tapped (a peek
          // turns them all round)
          const n = pileShown(bk.cap, this.kh);
          const eaters = pileEaters(bk.cap, this.kh);
          const awake = pileAwake(bk.cap, this.kh);
          for (let k = 0; k < n && nk < this.beans.capacity; k++) {
            const ps = pileSeat(k, n, this.kh);
            const cs = this.cs;
            cs.x = x + ps.x;
            cs.y = y + ps.y * squash;
            cs.z = v.z + ps.z;
            cs.yaw = peeked && k >= n - eaters ? Math.PI : ps.yaw;
            cs.scale = this.kh;
            cs.color = bk.color;
            this.wear(cs, this.poolSlot(bk.color, lane * 64 + head + r, k));
            // a new chapter: the kittens wave (hop) from their baskets while the camera glides in (juice 51)
            const waving = nap === 0 && this.time - this.introAt < 2.2;
            cs.clip = this.mode === 'win' || waving ? 'hop_joy' : peeked && k >= n - eaters ? 'idle' : pileClip(k, n, awake);
            cs.time = this.time + ps.phase + (head + r) * 0.21 + lane * 0.5;
            if (waving) cs.time = (cs.time % 0.5);
            cs.full = 0;
            // now and then a blink (juice 2)
            cs.eyes = (cs.time * 0.71 + k * 1.3) % 3.7 < 0.13 ? 2 : undefined;
            cs.blend = 0;
            cs.clipB = undefined;
            if (rec && this.mode !== 'win' && this.napPose(cs, nap > 0, turned - (nap > 0 ? 0.05 : 0.07) * (n - 1 - k), stir)) {
              // asleep, falling asleep or waking up
            } else if (r === 0 && lane === this.yawnLane && k === n - 1 && this.time - this.yawnedAt < 1.6) {
              // nobody has played for a while: the one on top yawns
              cs.clip = 'yawn';
              cs.time = this.time - this.yawnedAt;
              cs.yaw = 0;
              cs.eyes = undefined;
            } else if (this.mode === 'play' && !waving && !(peeked && k >= n - eaters)) this.stir(cs, k * 3 + lane * 17 + (head + r) * 5);
            this.beans.set(nk++, cs);
          }
        }
      }

      // ---- peek: the blocks it would eat twinkle ----
      if (this.peekLane >= 0 && this.time - this.peekSpark > 0.45) {
        this.peekSpark = this.time;
        const step = Math.max(1, Math.ceil(this.peekCells.length / 60));
        for (let i = 0; i < this.peekCells.length; i += 2 * step) this.fxAtCell('fx.sparkle', this.peekCells[i], this.peekCells[i + 1], 0xffffff, 0.8);
      }

      this.rewindYarn();
      // ---- the win: zoomies, then a cuddle pile ----
      if (this.mode === 'win') nk = this.celebrate(nk);
      this.cs.dress = 0;
      this.cs.seed = undefined;
    } else if (this.mode === 'playroom' && this.playroom) {
      nk = this.roomScene(nk);
      // the room's baskets: a bounce when one lands, a little one when a kitten lands in it
      const rt = this.playroom.time;
      let nx = 0;
      for (const b of this.playroom.baskets) {
        const u = rt - b.at;
        const w = rt - b.bumpAt;
        const squash = 1 + (u < 1.5 ? 0.2 * Math.exp(-6 * u) * Math.cos(14 * u) : 0) + (w < 1 ? 0.07 * Math.exp(-8 * w) * Math.cos(16 * w) : 0);
        // a cardboard box (docs/13 phase 3): drops in with a pop, a wobble when a kitten lands in it
        if (b.box) this.toys.setBox(nx++, b.x, b.z, 0, squash, backOut(u / 0.3));
        else this.baskets.set(nb++, b.x, 0, b.z, b.color, squash);
      }
      // someone at the door: a parcel that rocks now and then, two eyes over its rim; tapped, it jumps and someone leaps out
      const door = this.playroom.door;
      if (door) {
        const u = rt - door.at;
        const o = rt - door.openAt;
        const beat = u % 1.7;
        const rock = o < 0 && beat < 0.55 && !this.reducedMotion ? Math.sin(beat * 23) * 0.12 * (1 - beat / 0.55) : 0;
        const squash = o >= 0 ? 1 - 0.3 * Math.sin(Math.PI * Math.min(1, o / DOOR_LEAP)) : 1 + (u < 1.5 ? 0.2 * Math.exp(-6 * u) * Math.cos(14 * u) : 0);
        this.toys.setBox(nx++, door.x, door.z, rock, squash, 0.8 * (door.out ? 1 - smooth01((o - DOOR_LEAP - 0.2) / 0.5) : backOut(u / 0.3)));
        if (!door.out && nk < this.beans.capacity) {
          // it ducks, peeks, ducks
          const cs = this.cs;
          const peek = Math.min(smooth01((beat - 0.5) / 0.25), smooth01((1.7 - beat) / 0.2));
          cs.x = door.x;
          cs.z = door.z;
          cs.y = -0.52 * this.playroom.kh + (o >= 0 ? -0.1 : 0.34 * this.playroom.kh * peek);
          cs.yaw = 0;
          cs.scale = this.playroom.kh * backOut(u / 0.3);
          cs.color = FRIEND_COLOR + door.k;
          cs.seed = POOL + door.k;
          cs.full = 0;
          cs.eyes = EYES.wide;
          cs.clip = 'idle';
          cs.time = this.time;
          cs.clipB = undefined;
          cs.blend = 0;
          this.beans.set(nk++, cs);
          cs.seed = undefined;
        }
      }
      this.toys.boxes = nx;
      const m = this.playroom.music;
      if (m) {
        // the music box: while it plays the crank turns and the dancer spins, both slowing as the spring runs down at
        // the end; notes rise from it
        const u = rt - m.at;
        const on = this.playroom.musicOn;
        const left = on ? Math.min(1, (LULLABY - (rt - m.playAt)) / 3) : 0;
        this.musicCrank += dt * 3.2 * left;
        this.musicSpin += dt * 1.9 * left;
        const squash = 1 + (u < 1.2 ? 0.16 * Math.exp(-6 * u) * Math.cos(15 * u) : 0) + (on ? 0.012 * Math.sin(rt * 10.7) : 0);
        this.toys.setMusic(m.x, m.z, 0, squash, 1.35 * backOut(u / 0.3), this.musicCrank, this.musicSpin);
        this.toys.music = true;
        if (on && !this.reducedMotion && this.time - this.noteAt > 0.62) {
          this.noteAt = this.time;
          this.fxAt('fx.note', m.x + (Math.random() - 0.5) * 0.5, 0.75, m.z, [0xff8fbd, 0xffd27a, 0x9fd8ff, 0xc4a6ff][Math.floor(this.time * 1.6) % 4], 0.7);
        }
      }
    } else if (this.mode === 'title' || this.mode === 'album') {
      if (this.mode === 'title') this.baskets.set(nb++, 0, 0, TITLE_Z, 10, 1 + 0.02 * Math.sin(this.time * 1.3), 2.6);
      nh = this.titleScene(dt);
    }
    this.heroes.object3d.visible = nh > 0;
    this.heroes.count = nh;
    if (nh) this.heroes.commit();
    this.baskets.count = nb;
    this.baskets.commit();
    this.cushions.commit();
    this.toys.commit();
    this.beans.count = nk;
    this.beans.commit();

    // ---- Mama ----
    this.mamaFrame(dt);

    this.badges.end();
    this.blocks.update(time);
    this.set?.update(time);
    if (!this.reducedMotion) this.vfx.ambient(this.world, time);

    // ---- camera ----
    if (this.mode === 'win') {
      // the push-in while the cuddle pile forms (3.0 to 4.4 s); with reduced motion a cut, hidden by the interface's
      // cross-fade (juice 33)
      const u = Math.min(1, Math.max(0, (this.time - this.modeAt - 3.0) / 1.4));
      const e = this.reducedMotion ? (this.time - this.modeAt > 2.8 ? 1 : 0) : u * u * (3 - 2 * u);
      pushIn(this.camera, this.aspect, v.set(0, 0, LAYOUT.pictureZ + 1), 0.32 * e);
    } else if (this.mode === 'album') {
      this.albumAngle += dt * 0.25;
      const r = 30;
      this.camera.position.set(Math.sin(this.albumAngle) * r, 26, LAYOUT.pictureZ + Math.cos(this.albumAngle) * r);
      this.camera.lookAt(0, 0, LAYOUT.pictureZ);
      this.camera.fov = 26 / Math.min(1, this.aspect * 1.6);
      this.camera.aspect = this.aspect;
      this.camera.updateProjectionMatrix();
    } else if (this.mode === 'playroom') {
      // the board in the middle of the screen, as wide as in a level, or closer (pinch, the magnifier: up to 3x, and
      // a lower angle up close that shows faces); at nap time it eases in on the pile (2 s)
      frameCamera(this.camera, this.aspect);
      const room = this.playroom;
      const u = room && room.napping && !this.reducedMotion ? Math.min(1, (room.time - room.napAt) / 2) : 0;
      this.napEase += ((u * u * (3 - 2 * u)) - this.napEase) * Math.min(1, dt * 3);
      const e = this.napEase;
      const k = this.reducedMotion ? 1 : Math.min(1, dt * 8);
      this.camZoom += (this.roomZoom - this.camZoom) * k;
      this.camFx += (this.roomFx - this.camFx) * k;
      this.camFz += (this.roomFz - this.camFz) * k;
      const zoom = Math.max(this.camZoom, 1 + 0.43 * e);
      const p = THREE.MathUtils.degToRad(LAYOUT.pitchDeg - 8 * e - 6 * (zoom - 1));
      const d = LAYOUT.distance / zoom;
      v.set(this.camFx + ((room?.napX ?? 0) - this.camFx) * e, 0, this.camFz + ((room?.napZ ?? LAYOUT.pictureZ) - this.camFz) * e);
      this.camera.position.set(v.x, v.y + d * Math.sin(p), v.z + d * Math.cos(p));
      this.camera.lookAt(v);
      this.camera.near = d * 0.35;
      this.camera.far = d + 64;
      this.camera.updateProjectionMatrix();
    } else if (this.time - this.introAt < 1.8 && !this.reducedMotion) {
      // a new chapter: the camera glides down from Mama to the board (juice 51)
      const u = (this.time - this.introAt) / 1.8;
      const e = 1 - (1 - u) * (1 - u) * (1 - u);
      pushIn(this.camera, this.aspect, v.copy(LAYOUT.mama), 0.6 * (1 - e));
    } else frameCamera(this.camera, this.aspect);
    // a close look for checks (tools and the emulator set it; never the game)
    if (this.debugCam) {
      pushIn(this.camera, this.aspect, this.debugCam.focus, this.debugCam.amount);
      this.camera.near = 0.05;
      this.camera.updateProjectionMatrix();
    }

    // the table is painted once and only looked up (ground.ts); round the album's sculpture the camera never rests
    this.ground.update(this.renderer, this.camera, dt, this.mode === 'album');
    this.look.render(this.scene, this.camera, time);
    // a photo: the picture just drawn, small, as a JPEG (no interface on it)
    if (this.shotCb) {
      const cb = this.shotCb;
      this.shotCb = null;
      const src = this.renderer.domElement;
      const c = document.createElement('canvas');
      c.width = 540;
      c.height = Math.round((540 * src.height) / Math.max(1, src.width));
      c.getContext('2d')?.drawImage(src, 0, 0, c.width, c.height);
      cb(c.toDataURL('image/jpeg', 0.82));
    }
  }

  /**
   * The win (Fable's beat, docs/09_JUICE_CHECKLIST.md "Cuddle pile"; owner, 2026-11-27: "more of a kitten cuddle pile,
   * where they are all touching to stay warm and cozy ... allow 1-2 secs transition"). The kittens of the level race
   * round the board, wind inward and slow to a sleepy walk, then snuggle down into a heap in the middle, touching, and
   * fall asleep; the inner ones first.
   */
  private startCelebration(): void {
    if (!this.level) return;
    const colours = new Set<number>();
    for (const lane of this.level.lanes) for (const [letter] of lane) colours.add('.ROYGTBVPNWKC'.indexOf(letter));
    const list = [...colours];
    const kh = this.kh;
    // small kittens race a smaller ring (Fable: the ellipse scales by min(1, kh / 0.8))
    const ring = Math.min(1, kh / 0.8);
    const rm = this.reducedMotion;
    // the win's kittens run excited, faster than in play (still well under the zoomies)
    const pace = WIN_RUN * TUNING.runPace * kh;
    this.celebrants = [];
    this.hoppers.clear();
    this.winSeats.clear();
    this.winJumped = false;
    this.winOX.fill(0);
    this.winOZ.fill(0);
    this.winLastAt = this.time;
    this.joined = new WeakSet();
    const cz0 = LAYOUT.pictureZ + 0.8;
    const dir = this.dir;
    this.winNow = dir?.now ?? Infinity;
    // How many (owner, 2026-11-28: "Does the kitten snuggle pile scale like the pixel art resolution too? 40 kittens at
    // max seems low"): every kitten of the level, as many as its baskets showed in the lanes, as long as they fit one
    // heap of the same size on screen (6.5 units across, inside the win camera's 9.5): smaller kittens on bigger
    // pictures, so more of them, about 75 at the largest kittens and 300 at the smallest. At most 300 (120 on LOW;
    // play draws up to about 280 at once), never fewer than four of each colour up to 30 (18 on LOW).
    const all: number[] = [];
    for (const lane of this.level.lanes) for (const [letter, size] of lane) for (let j = 0, m = pileShown(size, kh); j < m; j++) all.push('.ROYGTBVPNWKC'.indexOf(letter));
    const least = Math.min(this.tier === 'low' ? 18 : 30, list.length * 4);
    const fits = Math.floor((3.25 / (0.372 * kh)) ** 2);
    const cap = Math.max(least, Math.min(this.tier === 'low' ? 120 : 300, fits, all.length));
    // a bigger crowd races on more rings, added outside the three there were; rings at least 0.75 of a kitten apart (at
    // the top and bottom, where z is squashed, two kittens side by side on them still keep 0.6 of one apart)
    const lanes = Math.max(3, Math.min(5, Math.ceil(cap / 60)));
    const outerR = (5.4 + (lanes - 1) * 0.6) * ring;
    const gapR = Math.max(0.6 * ring, 0.75 * kh);
    const radii = Array.from({ length: lanes }, (_, k) => outerR - (lanes - 1 - k) * gapR);
    // Who takes part (docs/09 "Bowl kittens join the pile"). First every kitten still out on the board (owner,
    // 2026-11-27: "some kittens are still running back to their bowl ... they should join the circle too"): it runs from
    // where it is to the nearest point of the circle. Then kittens from the bowls that stay, evenly from the bowls, from
    // the top of each pile down (owner: "any cat still in a bowl can jump out and join the circle and cuddle pile").
    // The rest of the level's kittens run in from the sides, in the level's own colours.
    const out: { color: number; x: number; z: number; slot: number }[] = [];
    const bowls: { b: VBasket; x: number; n: number; seats: { seat: number; k?: VKitten; ki: number; asleep: boolean; land: number }[] }[] = [];
    if (dir) {
      const s = this.cs;
      for (const b of dir.baskets) {
        if (dir.now >= b.goneAt && dir.now >= b.offAt) continue;
        const bp = this.basketPos(b, dir.now, this.bpos);
        const bx = bp.x;
        const e = b.kittens.length;
        const n = Math.max(e, pileShown(b.cap, kh));
        const home: { seat: number; k?: VKitten; ki: number; asleep: boolean; land: number }[] = [];
        const on = bp.on;
        b.kittens.forEach((k, ki) => {
          if (!this.sampleKitten(b, ki, k, dir.now, s)) return;
          // jumping into a bowl that stays: it lands first, then hops out with the others (owner: "some kitties never
          // get out of their bowls")
          const hop = k.segs.find((g) => g.k === 'hopin' && g.t0 <= dir.now && dir.now < g.t1);
          if (on && hop && this.staysAtWin(b)) {
            home.push({ seat: n - e + ki, k, ki, asleep: false, land: hop.t1 - dir.now });
            return;
          }
          if (on && hyp(s.x - bx, s.z - this.bpos.z) <= BASKET_WALL) {
            // in or at its basket: one at home in a bowl that stays may jump out and join
            if (this.staysAtWin(b) && this.atHome(k, dir.now)) home.push({ seat: n - e + ki, k, ki, asleep: s.clip === 'curl_sleep', land: 0 });
            return;
          }
          out.push({ color: b.color, x: s.x, z: s.z, slot: this.poolSlot(b.color, this.basketKey(b), n - e + ki) });
          this.joined.add(k);
        });
        if (!on || !this.staysAtWin(b)) continue;
        home.sort((p, q) => q.seat - p.seat);
        for (let i = n - e - 1; i >= 0; i--) home.push({ seat: i, ki: -1, asleep: true, land: 0 });
        bowls.push({ b, x: bx, n, seats: home });
      }
    }
    bowls.sort((p, q) => p.x - q.x);
    let room = Math.max(0, cap - out.length);
    const picks: { seat: number; k?: VKitten; ki: number; asleep: boolean; land: number }[][] = bowls.map(() => []);
    for (let row = 0; room > 0; row++) {
      let any = false;
      for (let i = 0; i < bowls.length && room > 0; i++) {
        const c = bowls[i].seats[row];
        if (!c) continue;
        picks[i].push(c);
        room--;
        any = true;
      }
      if (!any) break;
    }
    const n = room;
    // ---- the run-in (src/game/gather.ts; owner, 2026-11-29: "no clipping collisions at the end finishing the level
    // getting in position to do the zoomies"): a place on the rings for every kitten, all standing on their places
    // before the rings race off together, so nobody crosses a ring that is racing; each way in planned clear of every
    // other kitten all along, waiting where it must. First the kittens out on the board, then the bowl kittens (over
    // the wall on the side of their places, one after another), then the rest in from the sides, straight across to
    // the places nearest the middle first (so nobody passes one already standing)
    const hops = picks.reduce((sum, p) => sum + p.length, 0);
    const spots = ringSpots(out.length + hops + n, radii, cz0);
    const G = new Gather(spots, 0.65 * kh, pace);
    // the bowls that stay: nobody's way in goes through one (a bowl kitten's own: only out of it)
    const stay: VBasket[] = [];
    if (dir) for (const b of dir.baskets) if (this.staysAtWin(b) && this.basketPos(b, dir.now, this.bpos).on) stay.push(b);
    const stayAt = stay.map((b) => {
      const p = this.basketPos(b, dir!.now, this.bpos);
      return [p.x, p.z];
    });
    const clearOfBowls = (x0: number, z0: number, q: number, own?: VBasket): boolean => {
      const dx = spots[q].x - x0;
      const dz = spots[q].z - z0;
      const L2 = Math.max(1e-9, dx * dx + dz * dz);
      for (let k = 0; k < stay.length; k++) {
        if (stay[k] === own) continue;
        const [bx, bz] = stayAt[k];
        const u = Math.max(0, Math.min(1, ((bx - x0) * dx + (bz - z0) * dz) / L2));
        if (hyp(x0 + dx * u - bx, z0 + dz * u - bz) < BASKET_WALL + 0.4 * kh) return false;
      }
      return true;
    };
    // (the places kept for a bowl's kittens are not anyone else's)
    const kept = new Set<number>();
    const nearest = (x: number, z: number, k: number): number[] => {
      const ids: number[] = [];
      for (let q = 0; q < spots.length; q++) if (!G.taken[q] && !kept.has(q)) ids.push(q);
      ids.sort((p, q) => hyp(spots[p].x - x, spots[p].z - z) - hyp(spots[q].x - x, spots[q].z - z));
      return ids.slice(0, k);
    };
    // (no clear way at all, which is rare: straight in all the same; the nudge in winFlush eases it round the others)
    const anyway = (q: number, x0: number, z0: number, hold: number, t0: number): Run => ({ spot: q, hold, t0, x0, z0, t1: t0 + hyp(spots[q].x - x0, spots[q].z - z0) / pace });
    // a kitten still jumping into its bowl as the win begins (it lands, then jumps out with the others): nobody's way
    // in goes where it is on the way in
    if (dir) {
      bowls.forEach((bw, bi) => {
        const bp = this.basketPos(bw.b, dir.now, this.bpos);
        const bx = bp.x;
        const bz = bp.z;
        for (const pk of picks[bi]) {
          if (!pk.k || pk.land <= 0 || !this.sampleKitten(bw.b, pk.ki, pk.k, dir.now, this.cs)) continue;
          G.block(this.cs.x, this.cs.z, bx, bz, 0, pk.land);
        }
      });
    }
    // each bowl's places first: the ones nearest it, kept for its kittens (nobody else stands in front of a bowl)
    const mine = bowls.map((bw, bi) => {
      if (!picks[bi].length) return [];
      const bp = this.basketPos(bw.b, dir!.now, this.bpos);
      const ids = nearest(bp.x, bp.z, picks[bi].length);
      for (const q of ids) kept.add(q);
      return ids;
    });
    // the kittens out on the board: from where each stands (eager, waiting there while its way is not clear) to a
    // place near it, the places paired as the shortest moves overall (so their ways do not cross), the longest way
    // planned first (the others do not stand in its way yet)
    const outRuns: Run[] = [];
    if (out.length) {
      const cand = [...new Set(out.flatMap((o) => nearest(o.x, o.z, 6)))];
      if (cand.length < out.length) {
        const cx = out.reduce((sum, o) => sum + o.x, 0) / out.length;
        const cz = out.reduce((sum, o) => sum + o.z, 0) / out.length;
        for (const q of nearest(cx, cz, out.length * 2)) if (!cand.includes(q)) cand.push(q);
      }
      const pair = hungarian(out.length, cand.length, (k, y) => (spots[cand[y]].x - out[k].x) ** 2 + (spots[cand[y]].z - out[k].z) ** 2);
      const len = out.map((o, k) => hyp(spots[cand[pair[k]]].x - o.x, spots[cand[pair[k]]].z - o.z));
      for (const k of out.map((_, k) => k).sort((p, q) => len[q] - len[p])) {
        const o = out[k];
        let run = clearOfBowls(o.x, o.z, cand[pair[k]]) ? G.plan(cand[pair[k]], o.x, o.z, 0, 0, 3.0) : null;
        // (else the nearest places; else further, waiting longer; else close by but never through)
        for (const [count, until, room] of [[16, 3.0, 1], [48, 3.2, 1], [48, 3.2, 0.55]]) {
          for (const q of run ? [] : nearest(o.x, o.z, count)) {
            const other = clearOfBowls(o.x, o.z, q) ? G.plan(q, o.x, o.z, 0, 0, until, room) : null;
            if (other && (!run || other.t1 < run.t1)) run = other;
          }
        }
        run ??= anyway(G.taken[cand[pair[k]]] ? nearest(o.x, o.z, 1)[0] : cand[pair[k]], o.x, o.z, 0, 0);
        G.add(run);
        outRuns[k] = run;
      }
    }
    // the bowl kittens: awake at 0.15 s, then one after another over the wall on the side of their places, the top of
    // each pile first; the bowls' places taken the farthest up the table first, all bowls together (so nobody passes
    // one already standing)
    const hopRuns: { bi: number; pk: (typeof picks)[number][number]; run: Run; go: number; pts: number[] }[] = [];
    const queue: { bi: number; q: number }[] = [];
    const at = bowls.map((bw) => {
      const bp = this.basketPos(bw.b, dir!.now, this.bpos);
      return [bp.x, bp.z];
    });
    mine.forEach((ids, bi) => {
      for (const q of ids) queue.push({ bi, q });
      if (ids.length) this.winSeats.set(bowls[bi].b.id, new Array<number>(bowls[bi].n).fill(-1));
    });
    queue.sort((p, q) => spots[p.q].z - spots[q.q].z);
    const nextOf = bowls.map(() => 0);
    const lastGo = bowls.map(() => -Infinity);
    const rF = BASKET_WALL + WALL_FOOT * kh;
    const rW = BASKET_WALL + 0.1 * kh;
    for (const { bi, q: target } of queue) {
      const bw = bowls[bi];
      const pk = picks[bi][nextOf[bi]++];
      const [bx, bz] = at[bi];
      const ps = pileSeat(pk.seat, bw.n, kh);
      const sx = bx + ps.x;
      const sz = bz + ps.z;
      // (one still jumping in lands first, and takes a breath)
      const from = rm ? Math.max(2.8, pk.land) : Math.max(0.2 + 0.05 * bi, pk.land + 0.15, lastGo[bi] + 0.08);
      // straight from its seat to its place: over the wall, landing at its foot on that line; its run is planned from
      // where it clears the wall (the end of the jump is low over the table)
      const runTo = (q: number, plan: boolean, until = 2.6, room = 1) => {
        const wu = crossAt(bx, bz, sx, sz, spots[q].x, spots[q].z, rW);
        const lead = (wu * hyp(spots[q].x - sx, spots[q].z - sz)) / pace;
        const x0 = sx + (spots[q].x - sx) * wu;
        const z0 = sz + (spots[q].z - sz) * wu;
        const run = !plan ? anyway(q, x0, z0, Infinity, from + lead) : clearOfBowls(x0, z0, q, bw.b) ? G.plan(q, x0, z0, Infinity, from + lead, until, room) : null;
        const fu = crossAt(bx, bz, sx, sz, spots[q].x, spots[q].z, rF);
        return run ? { run, lead, fx: sx + (spots[q].x - sx) * fu, fz: sz + (spots[q].z - sz) * fu } : null;
      };
      // its place; else another of its bowl's still free; else the nearest free ones
      let best = rm ? null : runTo(target, true);
      // (else further, waiting longer; else close by but never through)
      for (const [cands, until, room] of best || rm ? [] : ([[mine[bi].filter((q) => !G.taken[q]), 2.6, 1], [nearest(bx, bz, 24), 2.6, 1], [nearest(bx, bz, 48), 3.2, 1], [nearest(bx, bz, 48), 3.2, 0.55]] as [number[], number, number][])) {
        for (const q of cands) {
          const got = runTo(q, true, until, room);
          if (got && (!best || got.run.t1 < best.run.t1)) best = got;
        }
        if (best) break;
      }
      best ??= runTo(G.taken[target] ? (mine[bi].find((q) => !G.taken[q]) ?? nearest(bx, bz, 1)[0]) : target, false)!;
      G.add(best.run);
      const go = best.run.t0 - best.lead;
      lastGo[bi] = go;
      this.winSeats.get(bw.b.id)![pk.seat] = go;
      const sp = spots[best.run.spot];
      hopRuns.push({ bi, pk, run: best.run, go, pts: [sx, sz, best.fx, best.fz, sp.x, sp.z] });
    }
    // (a bowl's places it did not use are free again)
    kept.clear();
    // the rest of the level's kittens in from the sides, off screen at the depth of their places and straight across,
    // the places nearest the middle first; a place that cannot be reached clear by 2.2 s (or by when the last of the
    // others is in) stays empty
    let others = 2.2;
    for (const run of G.runs) others = Math.min(3.0, Math.max(others, run.t1));
    const sideRuns: Run[] = [];
    const rest: number[] = [];
    for (let q = 0; q < spots.length; q++) if (!G.taken[q]) rest.push(q);
    rest.sort((p, q) => Math.abs(spots[p].x) - Math.abs(spots[q].x));
    for (const q of rest) {
      const sp = spots[q];
      const side = sp.x > 1e-6 ? 1 : sp.x < -1e-6 ? -1 : q % 2 ? 1 : -1;
      const run = clearOfBowls(side * this.sideOff(sp.z), sp.z, q) ? G.plan(q, side * this.sideOff(sp.z), sp.z, Infinity, 0, others) : null;
      if (!run) continue;
      G.add(run);
      sideRuns.push(run);
    }
    // the rings race off together a beat after the last one is on its place (with reduced motion, by 2.8 s: the cut)
    let go = 0.6;
    for (const run of outRuns) go = Math.max(go, run.t1 + 0.12);
    for (const run of sideRuns) go = Math.max(go, run.t1 + 0.12);
    if (!rm) for (const h of hopRuns) go = Math.max(go, h.run.t1 + 0.12);
    if (rm) go = Math.min(go, 2.8);
    this.zoomEnd = go + ZOOM_DUR;
    // from the sides first (by place, so the colours mix round the rings), then the board's, then the bowls'
    sideRuns.sort((p, q) => p.spot - q.spot);
    sideRuns.forEach((run, i) => {
      // the level's colours, as many of each as its baskets had, well mixed round the rings
      const col = all.length ? all[Math.floor(((i * 0.618034) % 1) * all.length)] : list[i % list.length];
      const sp = spots[run.spot];
      // friends who live in the Playroom come to the party too, spread among the others
      const every = Math.max(2, Math.floor(sideRuns.length / Math.max(1, this.guests.length)));
      const g = i % every === 1 ? this.guests[(i - 1) / every] : undefined;
      const c = celebrant(g === undefined ? col : FRIEND_COLOR + g, sp.a, sp.r, i);
      c.slot = g === undefined ? this.poolSlot(col, 8192 + i, 0) : POOL + g;
      c.run = run;
      c.enter = go;
      this.celebrants.push(c);
    });
    out.forEach((o, k) => {
      const run = outRuns[k];
      const sp = spots[run.spot];
      const c = celebrant(o.color, sp.a, sp.r, this.celebrants.length);
      c.slot = o.slot;
      c.sx = o.x;
      c.sz = o.z;
      c.run = run;
      c.enter = go;
      this.celebrants.push(c);
    });
    for (const h of hopRuns) {
      const bw = bowls[h.bi];
      const sp = spots[h.run.spot];
      const c = celebrant(bw.b.color, sp.a, sp.r, this.celebrants.length);
      c.slot = this.poolSlot(bw.b.color, this.basketKey(bw.b), h.pk.seat);
      c.run = h.run;
      c.enter = go;
      this.hoppers.set(c, { b: bw.b, seat: h.pk.seat, n: bw.n, go: h.go, pts: h.pts, len: pathLength(h.pts), asleep: h.pk.asleep, jumped: false, k: h.pk.k, ki: h.pk.ki, land: h.pk.land });
      if (h.pk.k) this.joined.add(h.pk.k);
      this.celebrants.push(c);
    }
    planPile(this.celebrants, kh, cz0, this.zoomEnd);
    this.pileHeart = false;
    this.nextZzz = 5.0;
  }


  /**
   * How far out to the side a kitten at depth z is off the screen: the play camera's view there (it keeps its
   * horizontal field of view on every screen; the win's push-in starts at 3 s) and a little more than half a kitten.
   */
  private sideOff(z: number): number {
    const depth = LAYOUT.distance - (z - LAYOUT.target.z) * Math.cos(THREE.MathUtils.degToRad(LAYOUT.pitchDeg));
    return depth * Math.tan(THREE.MathUtils.degToRad(LAYOUT.hFovDeg / 2)) + 0.6 * this.kh;
  }

  /** Eager for the off (the win's run-in): a happy bounce or a wiggle, over and over. */
  private eagerClip(i: number): CritterState['clip'] {
    return i % 2 ? 'hop_joy' : 'wiggle';
  }
  private eagerTime(i: number): number {
    return (this.time * (i % 2 ? 1 : 1.4) + i * 0.17) % (i % 2 ? 0.5 : 0.36);
  }

  /** the heart over the pile, and the next little Z over a sleeper (seconds since the win) */
  private pileHeart = false;
  private nextZzz = 5.0;

  /** When the last kitten of the win's pile has curled up (seconds since the win). */
  get pileDone(): number {
    let d = 0;
    for (const c of this.celebrants) d = Math.max(d, c.D);
    return this.zoomEnd + d + WALK + 1;
  }

  /** kittens that left the board's business to join the win's zoomies (not drawn with their baskets any more) */
  private joined = new WeakSet<VKitten>();

  private celebrate(nk: number): number {
    const t = this.time - this.modeAt;
    const kh = this.kh;
    const cz0 = LAYOUT.pictureZ + 0.8;
    const rm = this.reducedMotion;
    const slow = rm ? 0.35 : 1;
    const scamper = this.beans.clips.scamper?.duration ?? 0.32;
    const waddle = this.beans.clips.waddle?.duration ?? 0.6;
    const stats = this.overlapStats.on;
    const ZE = this.zoomEnd;
    this.winSize(this.celebrants.length);
    let drawn = 0;
    for (let i = 0; i < this.celebrants.length && i < this.beans.capacity - nk; i++) {
      const c = this.celebrants[i];
      const cs = this.cs;
      drawn = i + 1;
      // which part of the dance: 0 out of a bowl, 2 the run-in (on its way or on its place), 3 zoomies, 4 winding in
      // (and waiting its turn to walk in), 5 the sleepy walk, 6 in the heap, 7 not yet in from the side (off screen)
      const k = this.hoppers.get(c);
      const rn = c.run;
      this.winPart[i] = k && (rm ? t < 2.8 : t < k.go + k.len / (WIN_RUN * TUNING.runPace * kh)) ? 0 : t < enterTime(c) ? (rn && t < rn.t0 && t < rn.hold ? 7 : 2) : t < (rm ? 2.8 : ZE) ? 3 : t < ZE + c.D ? 4 : t < ZE + c.D + WALK ? 5 : 6;
      this.winStill[i] = (this.winPart[i] === 2 && (!rn || t >= rn.t1 || t < rn.t0)) || (this.winPart[i] === 4 && t >= ZE + c.Dw) ? 1 : 0;
      cs.color = c.color;
      this.wear(cs, c.slot ?? -1);
      cs.scale = kh;
      cs.full = 1;
      cs.eyes = undefined;
      cs.blend = 0;
      cs.clipB = undefined;
      cs.y = 0;
      // a bowl kitten: in its bowl, then over the wall and away to its place on the rings
      const h = this.hoppers.get(c);
      if (h && (rm ? t < 2.8 : t < h.go + h.len / (WIN_RUN * TUNING.runPace * kh))) {
        this.hopOut(c, h, t, i, cs);
        this.winHold(i, cs);
        continue;
      }
      const enter = enterTime(c);
      // reduced motion: slow laps, then (behind the cross-fade at 2.8 s) the finished pile
      const T0 = rm ? 2.8 : ZE + c.D + WALK;
      const T1 = rm ? 2.8 : T0 + 1;
      if (t < enter) {
        // the run-in (gather.ts): waiting to set off (off screen at the side, or eager where it stood on the board), on
        // its way straight in at an excited run, then on its place, eager for the off, facing the way its ring will race
        const px = Math.cos(c.a) * c.r;
        const pz = cz0 + Math.sin(c.a) * c.r * 0.8;
        const x0 = rn ? rn.x0 : px;
        const z0 = rn ? rn.z0 : pz;
        const way = Math.atan2(px - x0, pz - z0);
        const len = hyp(px - x0, pz - z0);
        if (rn && t < rn.t1) {
          const u = t < rn.t0 ? 0 : (t - rn.t0) / Math.max(1e-6, rn.t1 - rn.t0);
          cs.x = x0 + (px - x0) * u;
          cs.z = z0 + (pz - z0) * u;
          cs.yaw = way;
          if (t < rn.t0 && t >= rn.hold) {
            cs.clip = this.eagerClip(i);
            cs.time = this.eagerTime(i);
            cs.eyes = EYES.happy;
          } else {
            cs.clip = 'scamper';
            cs.time = ((u * len) / (TUNING.stride * kh)) * scamper + i * 0.13;
          }
        } else {
          cs.x = px;
          cs.z = pz;
          const since = rn ? t - rn.t1 : 1;
          const race = Math.atan2(-Math.sin(c.a), Math.cos(c.a) * 0.8);
          cs.yaw = way + angleTo(way, race) * smooth01(since / 0.35);
          cs.clip = this.eagerClip(i);
          cs.time = this.eagerTime(i);
          cs.eyes = EYES.happy;
          if (since < 0.16) {
            cs.clipB = 'scamper';
            cs.timeB = (len / (TUNING.stride * kh)) * scamper + i * 0.13;
            cs.blend = 1 - since / 0.16;
          }
        }
      } else if (t < (rm ? 2.8 : ZE)) {
        // zoomies: every ring off together, up to speed over ZOOM_EASE, out of the eager wait
        const z = t - enter;
        const a = c.a + zoomSpin(z) * slow;
        cs.x = Math.cos(a) * c.r;
        cs.z = cz0 + Math.sin(a) * c.r * 0.8;
        cs.y = Math.abs(Math.sin(this.time * 9 + i)) * 0.12 * Math.min(1, z / ZOOM_EASE);
        cs.yaw = Math.atan2(-Math.sin(a), Math.cos(a) * 0.8);
        cs.clip = rm ? 'scamper' : 'zoomies';
        cs.time = this.time + i * 0.1;
        if (z < 0.2) {
          cs.clipB = this.eagerClip(i);
          cs.timeB = this.eagerTime(i);
          cs.blend = 1 - z / 0.2;
        }
        if (!rm && this.tier !== 'low' && Math.random() < 0.02) this.fxAt('fx.pawtrail', cs.x, 0.02, cs.z, 0xffffff, 0.6);
      } else if (!rm && t < ZE + c.Dw) {
        // winding in (pile.ts): the rings slow to a stop as one while it slides across to where it walks in from, the
        // zoomies blending into a scamper played by the distance covered
        const tw = t - ZE;
        const w = tw / c.Dw;
        windAt(c, w, cz0, this.pt);
        windAt(c, Math.min(1, w + 0.01), cz0, this.dpt);
        cs.x = this.pt[0];
        cs.z = this.pt[1];
        cs.yaw = w < 0.99 ? Math.atan2(this.dpt[0] - this.pt[0], this.dpt[1] - this.pt[1]) : this.windEnd(c, cz0);
        cs.clip = 'scamper';
        cs.time = ((c.L * w * w * (3 - 2 * w)) / (TUNING.stride * kh)) * scamper + i * 0.13;
        if (tw < 0.5) {
          cs.clipB = 'zoomies';
          cs.timeB = this.time + i * 0.1;
          cs.blend = tw < 0.3 ? 1 : 1 - (tw - 0.3) / 0.2;
        }
      } else if (!rm && t < T0) {
        // there: it waits its turn (the heap fills from the middle out), then the last 0.7 kitten heights at a sleepy
        // walk; it turns from the way it came to its spot, then to the way it will lie
        const u = Math.max(0, (t - ZE - c.D) / WALK);
        cs.x = c.ax + (c.px - c.ax) * u;
        cs.z = c.az + (c.pz - c.az) * u;
        const go = Math.atan2(c.px - c.ax, c.pz - c.az);
        const came = this.windEnd(c, cz0);
        cs.yaw = came + angleTo(came, go) * smooth01((t - ZE - c.Dw) / 0.3) + angleTo(go, c.face) * u * u;
        if (u <= 0) {
          cs.clip = 'idle';
          cs.time = this.time + i * 0.13;
          cs.eyes = EYES.sleepy;
          const since = t - ZE - c.Dw;
          if (since < 0.2) {
            cs.clipB = 'scamper';
            cs.timeB = (c.L / (TUNING.stride * kh)) * scamper + i * 0.13;
            cs.blend = 1 - since / 0.2;
          }
          this.winHold(i, cs);
          continue;
        }
        cs.clip = 'waddle';
        cs.time = ((WALK_FROM * u) / (TUNING.stride * 0.6)) * waddle + i * 0.2;
        cs.eyes = EYES.sleepy;
      } else {
        cs.x = c.px;
        cs.z = c.pz;
        cs.yaw = c.face;
        if (c.awake && !rm) {
          // one in five stays awake, cuddled in
          cs.clip = 'waddle';
          cs.time = i * 0.2;
          cs.clipB = 'cuddle';
          cs.timeB = this.time + i * 0.31;
          cs.blend = Math.min(1, (t - T0) / 0.4);
          cs.eyes = EYES.happy;
          cs.y = c.lift;
        } else if (t < T1) {
          // kneads, yawns, sinks and curls up; the heap rises a little in the middle
          const u = t - T0;
          cs.clip = 'snuggle';
          cs.time = u;
          cs.y = c.lift * u * u * (3 - 2 * u);
        } else {
          cs.clip = 'curl_sleep';
          cs.time = (t - T1) * c.sleepRate;
          cs.y = c.lift;
        }
      }
      this.winHold(i, cs);
    }
    nk = this.winFlush(drawn, nk);
    if (stats) this.winOverlaps(drawn);
    // a heart over the middle, then now and then a little Z over a sleeper
    if (!rm && t >= 4.7 && !this.pileHeart) {
      this.pileHeart = true;
      this.fxAt('fx.heart', 0, kh * 1.4, cz0, 0xff9ec8, kh * 0.8);
    }
    if (!rm && t >= this.nextZzz && this.celebrants.length) {
      this.nextZzz = t + 1.2;
      const c = this.celebrants[Math.floor(Math.random() * this.celebrants.length)];
      if (!c.awake && t > ZE + c.D + WALK + 1) this.fxAt('fx.zzz', c.px, kh * 0.9 + c.lift, c.pz, 0xffffff, 0.8);
    }
    return nk;
  }

  private dpt = [0, 0, 0, 0];

  /** The way celebrant c is heading as its wind in ends. */
  private windEnd(c: Celebrant, cz0: number): number {
    windAt(c, 0.98, cz0, this.pt);
    const x = this.pt[0];
    const z = this.pt[1];
    windAt(c, 1, cz0, this.pt);
    return Math.atan2(this.pt[0] - x, this.pt[1] - z);
  }

  /** the win's kittens this frame: their planned states, where they are drawn, in which part, their eased offsets */
  private winCs: CritterState[] = [];
  private winOX = new Float32Array(0);
  private winOZ = new Float32Array(0);
  private winW = new Float32Array(0);
  /** where each was planned last frame (its own pace: a nudge never adds to it) */
  private winBX = new Float32Array(0);
  private winBZ = new Float32Array(0);
  private winLastAt = 0;
  private winHash = new Map<number, number[]>();

  private winSize(m: number): void {
    if (this.winPX.length >= m) return;
    const grow = <T extends Float32Array | Uint8Array>(a: T, b: T): T => {
      b.set(a);
      return b;
    };
    this.winPX = grow(this.winPX, new Float32Array(m));
    this.winPZ = grow(this.winPZ, new Float32Array(m));
    this.winPY = grow(this.winPY, new Float32Array(m));
    this.winPart = grow(this.winPart, new Uint8Array(m));
    this.winStill = grow(this.winStill, new Uint8Array(m));
    this.winOX = grow(this.winOX, new Float32Array(m));
    this.winOZ = grow(this.winOZ, new Float32Array(m));
    this.winW = grow(this.winW, new Float32Array(m));
    this.winBX = grow(this.winBX, new Float32Array(m));
    this.winBZ = grow(this.winBZ, new Float32Array(m));
  }

  /** Holds celebrant i's planned state for this frame (drawn by winFlush). */
  private winHold(i: number, cs: CritterState): void {
    const h = this.winCs[i] ?? (this.winCs[i] = { ...cs });
    Object.assign(h, cs);
  }

  /**
   * The win's kittens drawn (from `nk`), spread apart first where they would still squish (their ways are planned
   * clear: gather.ts, pile.ts; this is the net under that): a few passes over the pairs on the ground that are closer
   * than 0.45 of a kitten (0.4 against one walking into or lying in the heap: they press in there; planned neighbours
   * pass 0.57 apart and more, and nudging those only pushed one into the next); one lying in the heap does not move
   * (the rest give way), one on its sleepy walk hardly. Each one's offset from its planned place eases toward where the
   * passes put it, never faster than a crowd shuffle; in the heap it eases back to none, so the heap ends as planned.
   * Returns the new kitten count.
   */
  private winFlush(m: number, nk: number): number {
    const kh = this.kh;
    const dt = Math.min(0.05, Math.max(0, this.time - this.winLastAt));
    this.winLastAt = this.time;
    const X = this.winPX;
    const Z = this.winPZ;
    const W = this.winW;
    const P = this.winPart;
    const S = 0.45 * kh;
    const near = 0.4 * kh;
    for (let i = 0; i < m; i++) {
      const c = this.winCs[i];
      X[i] = c.x + this.winOX[i];
      Z[i] = c.z + this.winOZ[i];
      this.winPY[i] = c.y;
      // anyone in the air (a bowl kitten in its bowl or over its wall too) or not yet in from the side: left be; in the
      // heap, on the sleepy walk and standing still in the run-in: they stay (the others go round them)
      W[i] = P[i] === 7 || c.y > 0.15 ? -1 : P[i] === 6 || P[i] === 5 || this.winStill[i] ? 0 : P[i] === 1 ? 0.3 : 1;
    }
    if (!this.reducedMotion) {
      const H = this.winHash;
      for (const list of H.values()) list.length = 0;
      const key = (x: number, z: number) => Math.floor(x / S) * 4096 + Math.floor(z / S);
      for (let i = 0; i < m; i++) {
        if (W[i] < 0) continue;
        const k = key(X[i], Z[i]);
        let list = H.get(k);
        if (!list) H.set(k, (list = []));
        list.push(i);
      }
      for (let it = 0; it < 4; it++) {
        for (let i = 0; i < m; i++) {
          if (W[i] < 0) continue;
          const kx = Math.floor(X[i] / S);
          const kz = Math.floor(Z[i] / S);
          for (let a = kx - 1; a <= kx + 1; a++) {
            for (let b = kz - 1; b <= kz + 1; b++) {
              const list = H.get(a * 4096 + b);
              if (!list) continue;
              for (const j of list) {
                if (j <= i || W[j] < 0) continue;
                const wi = W[i];
                const wj = W[j];
                if (wi + wj <= 0) continue; // two in the heap: their own spots
                // against one lying in the heap or waiting at its edge: closer (they press in); two walking in: apart
                const min = P[i] === 6 || P[j] === 6 || P[i] === 1 || P[j] === 1 ? near : S;
                let dx = X[j] - X[i];
                let dz = Z[j] - Z[i];
                let d = hyp(dx, dz);
                if (d >= min) continue;
                if (d < 1e-4) {
                  dx = Math.cos(i * 2.4 + j);
                  dz = Math.sin(i * 2.4 + j);
                  d = 1;
                }
                const o = min - Math.min(d, min);
                const fi = wi / (wi + wj);
                X[i] -= (dx / d) * o * fi;
                Z[i] -= (dz / d) * o * fi;
                X[j] += (dx / d) * o * (1 - fi);
                Z[j] += (dz / d) * o * (1 - fi);
              }
            }
          }
        }
      }
    }
    const a = 1 - Math.exp(-dt * 22);
    const t = this.time - this.modeAt;
    for (let i = 0; i < m; i++) {
      const c = this.winCs[i];
      const cel = this.celebrants[i];
      // where the passes put it (none in the heap or out of a bowl), at most a kitten's spacing off its planned place;
      // on its sleepy walk less and less, so it lies down on its own spot
      const w = (t - this.zoomEnd) / cel.Dw;
      const keep = P[i] === 5 ? 0 : P[i] === 4 && w > 0.88 ? Math.max(0, (1 - w) / 0.12) : 1;
      let tx = W[i] > 0 ? (X[i] - c.x) * keep : 0;
      let tz = W[i] > 0 ? (Z[i] - c.z) * keep : 0;
      // racing round (in, the zoomies, winding in): gentler, so it never goes faster than a kitten runs
      const cap = SHUFFLE_PACE * kh * dt * (P[i] >= 2 && P[i] <= 4 ? 0.5 : 1);
      const tm = hyp(tx, tz);
      if (tm > S) {
        tx *= S / tm;
        tz *= S / tm;
      }
      let sx = (tx - this.winOX[i]) * a;
      let sz = (tz - this.winOZ[i]) * a;
      const sm = hyp(sx, sz);
      if (sm > cap) {
        sx *= cap / sm;
        sz *= cap / sm;
      }
      // a nudge forward along its own way never takes it past the zoomies' top speed (back or aside is fine)
      const bx = c.x - this.winBX[i];
      const bz = c.z - this.winBZ[i];
      this.winBX[i] = c.x;
      this.winBZ[i] = c.z;
      const bm = hyp(bx, bz);
      if (bm > 1e-5 && bm < 1) {
        const ahead = (sx * bx + sz * bz) / bm;
        const room = Math.max(0, WIN_TOP * dt - bm);
        if (ahead > room) {
          sx -= ((ahead - room) * bx) / bm;
          sz -= ((ahead - room) * bz) / bm;
        }
      }
      this.winOX[i] += sx;
      this.winOZ[i] += sz;
      c.x += this.winOX[i];
      c.z += this.winOZ[i];
      X[i] = c.x;
      Z[i] = c.z;
      this.beans.set(nk++, c);
    }
    return nk;
  }

  /**
   * The win's collision check (overlapStats): pairs on the ground head-on and squished, by the later part of the two
   * ('hop' when one of them is a bowl kitten on its way out); and kitten frames on the ground inside a bowl that stays
   * ('<part> in a bowl': through its wall).
   */
  private winOverlaps(m: number): void {
    const names = ['hop', 'wait', 'enter', 'zoomies', 'wind', 'walk', 'pile', 'away'];
    const W = this.overlapStats.win;
    const kh = this.kh;
    const dir = this.dir;
    W.set('frames', (W.get('frames') ?? 0) + 1);
    // on the ground (a bowl kitten in its bowl is on its floor or the pile, over the wall in the air) and on screen (the
    // win camera shows about 9.5 across round the heap)
    const seen = (i: number) => this.winPart[i] !== 7 && this.winPY[i] <= 0.15 && Math.abs(this.winPX[i]) <= 5 && Math.abs(this.winPZ[i] - LAYOUT.pictureZ - 0.8) <= 6.5;
    for (let i = 0; i < m; i++) {
      if (!seen(i)) continue;
      if (dir) {
        for (const b of dir.baskets) {
          if (!this.staysAtWin(b) || !this.basketPos(b, dir.now, this.bpos).on) continue;
          if (hyp(this.winPX[i] - this.bpos.x, this.winPZ[i] - this.bpos.z) < BASKET_WALL + 0.1 * kh) {
            const key = names[this.winPart[i]] + ' in a bowl';
            W.set(key, (W.get(key) ?? 0) + 1);
          }
        }
      }
      for (let j = i + 1; j < m; j++) {
        if (!seen(j)) continue;
        const d = hyp(this.winPX[j] - this.winPX[i], this.winPZ[j] - this.winPZ[i]);
        if (d >= 0.5 * kh) continue;
        const pile = this.winPart[i] === 6 && this.winPart[j] === 6;
        const key = pile ? 'pile' : this.winPart[i] === 0 || this.winPart[j] === 0 ? 'hop' : names[Math.max(this.winPart[i], this.winPart[j])];
        W.set(key + ' squish', (W.get(key + ' squish') ?? 0) + 1);
        if (d < 0.3 * kh) W.set(key + ' head-on', (W.get(key + ' head-on') ?? 0) + 1);
      }
    }
  }

  /**
   * A bowl kitten at a win, before it reaches the ring or the pile (docs/09 "Bowl kittens join the pile"): asleep where
   * it sits; from 0.15 s awake, eyes wide, turning to the way out; at its time over the wall with the game's wall jump,
   * then on at a kitten's pace.
   */
  private hopOut(c: Celebrant, h: Hopper, t: number, i: number, cs: CritterState): void {
    const kh = this.kh;
    const bp = this.basketPos(h.b, this.dir?.now ?? 0, this.bpos);
    const ps = pileSeat(h.seat, h.n, kh);
    const restY = this.pileShow.get(h.b.id * 16 + h.seat) ?? ps.y;
    if (h.k && t < h.land) {
      // still on its way in: the director's jump, as it was drawn before the win
      this.sampleKitten(h.b, h.ki, h.k, this.dir?.now ?? 0, cs);
      cs.full = 1;
      return;
    }
    if (this.reducedMotion || t < h.go) {
      cs.x = bp.x + ps.x;
      cs.z = bp.z + ps.z;
      cs.y = bp.y + restY * bp.squash;
      const w = this.reducedMotion ? 0 : Math.max(0, Math.min(1, (t - 0.15) / 0.25));
      const way = Math.atan2(h.pts[2] - h.pts[0], h.pts[3] - h.pts[1]);
      cs.yaw = ps.yaw + angleTo(ps.yaw, way) * w;
      cs.clip = 'idle';
      cs.time = this.time + i * 0.13;
      cs.clipB = h.asleep ? 'curl_sleep' : pileClip(h.seat, h.n, h.b.kittens.length);
      cs.timeB = this.time + ps.phase + h.b.id * 0.21;
      cs.blend = 1 - w;
      cs.eyes = w > 0.4 ? EYES.wide : undefined;
      return;
    }
    if (!h.jumped) {
      h.jumped = true;
      this.onWinJump?.(!this.winJumped);
      this.winJumped = true;
    }
    const d = Math.min(h.len, (t - h.go) * WIN_RUN * TUNING.runPace * kh);
    alongPath(h.pts, d / Math.max(1e-6, h.len), this.pt);
    cs.x = this.pt[0];
    cs.z = this.pt[1];
    cs.yaw = this.pt[2];
    // the wall jump of the game (Stage.sampleKitten, 'run'): k by its distance from the bowl's middle, 1 on its seat,
    // 0 at the foot of the wall
    const r0 = hyp(ps.x, ps.z);
    const span = Math.max(1e-3, BASKET_WALL + WALL_FOOT * kh - r0);
    const k = 1 - (hyp(cs.x - bp.x, cs.z - bp.z) - r0) / span;
    if (k > 0 && d < hyp(h.pts[2] - h.pts[0], h.pts[3] - h.pts[1]) + 1e-6) {
      const band = WALL_BAND * kh;
      const ka = 1 - (BASKET_WALL + band - r0) / span;
      const kb = 1 - (BASKET_WALL - band - r0) / span;
      cs.y = bp.y + wallJump(Math.min(1, k), ka, kb, restY * bp.squash, kh, 0);
    }
    cs.clip = 'scamper';
    cs.time = (d / (TUNING.stride * kh)) * (this.beans.clips.scamper?.duration ?? 0.32) + i * 0.13;
  }

  /** Who sleeps on the title and in the album: friends who have moved in, the flavours for the rest (main.ts). */
  setCast(friends: readonly number[]): void {
    this.cast = CAST.map((color, i) => (i < friends.length ? { color: FRIEND_COLOR + friends[i], slot: POOL + friends[i] } : { color, slot: -1 }));
  }

  /** Kitten i of the title or the album (asleep until something happens). */
  private actor(i: number): Actor {
    let a = this.actors[i];
    if (!a) {
      const s = this.titleSpot(i, this.mode === 'album' ? 10 : 7);
      a = this.actors[i] = { p: posed('curl_sleep', -i * 0.7), steps: [], k: 0, until: Infinity, yaw: Math.atan2(-s.x, 4), walk: 0 };
    }
    return a;
  }

  /** Kitten i does `steps`, one after another (asleep it gets up first), then lies down again. */
  private act(i: number, steps: readonly Step[]): void {
    const a = this.actor(i);
    a.steps = steps;
    a.k = 0;
    this.stepOn(a);
  }

  private stepOn(a: Actor): void {
    const s = a.steps[a.k];
    if (!s) a.steps = [];
    a.until = this.time + poseTo(a.p, s ? s[0] : 'curl_sleep', this.time, a.p.clip === 'zoomies') + (s ? s[1] : Infinity);
  }

  /** Is kitten i asleep (nothing on, nobody asked it)? */
  private asleep(i: number): boolean {
    const a = this.actor(i);
    return !a.steps.length && !a.p.via && this.chase?.i !== i;
  }

  /**
   * Title and album: kittens asleep in a basket and round it; poked, one gets up, does something, sits a while and lies
   * down again, every change joined (pose.ts). Drawn with the finely modelled kitten: here they are large.
   */
  private titleScene(dt: number): number {
    const album = this.mode === 'album';
    const n = album ? 10 : 7;
    const t = this.time;
    const cs = this.cs;
    // now and then one wakes by itself
    if (t > this.nextStir) {
      this.nextStir = t + 3 + Math.random() * 4;
      const j = Math.floor(Math.random() * n);
      if (this.asleep(j)) this.act(j, STIRS[Math.floor(Math.random() * STIRS.length)]);
    }
    for (let i = 0; i < n; i++) {
      const a = this.actor(i);
      const p = a.p;
      const s = this.titleSpot(i, n);
      if (poseStep(p, t) && p.clip === 'curl_sleep') this.fxAt('fx.zzz', s.x, s.basket ? 1.5 : 1.0, s.z, 0xffffff, 1);
      if (a.steps.length && t >= a.until) {
        a.k++;
        this.stepOn(a);
      }
      const who = this.cast[i % this.cast.length];
      cs.x = s.x;
      cs.z = s.z;
      cs.y = s.basket ? BASKET_FLOOR * 2.6 * 0.8 : 0;
      cs.scale = album ? 1.0 : TITLE_KH;
      cs.color = who.color;
      cs.seed = who.slot >= 0 ? who.slot : i;
      cs.full = 0.6;
      cs.eyes = undefined;
      // awake it turns to the player (in the album: to the camera that goes round)
      let yaw = album ? this.albumAngle : 0;
      if (this.chase?.i === i) yaw = this.titleChase(this.chase, a, cs);
      else if (p.clip === 'zoomies' && !p.via) {
        // a quick little loop round its own spot
        const ang = Math.min(1, (t - p.clipAt) / 1.4) * Math.PI * 2;
        cs.x += Math.sin(ang) * 0.38;
        cs.z += (1 - Math.cos(ang)) * 0.3;
        yaw = ang + Math.PI / 2;
      }
      // lying down, lying there and just getting up it does not turn
      if (!(p.via === 'snuggle' || (p.via === 'get_up' && t - p.viaAt < 0.45) || (!p.via && p.clip === 'curl_sleep'))) {
        const d = angleTo(a.yaw, yaw);
        a.yaw += Math.sign(d) * Math.min(Math.abs(d) * Math.min(1, dt * 10), 10 * dt);
      }
      cs.yaw = a.yaw;
      const q = poseAt(p, t);
      cs.clip = q.clip;
      cs.time = q.clip === 'scamper' || q.clip === 'waddle' ? a.walk : t - q.at;
      cs.blend = q.blend;
      cs.clipB = q.blend ? q.clipB : undefined;
      cs.timeB = q.clipB === 'scamper' || q.clipB === 'waddle' ? a.walk : t - q.atB;
      this.heroes.set(i, cs);
    }
    cs.seed = undefined;
    return n;
  }

  /** The kitten after the treat goes over into `clip` (`again`: over and over). */
  private chaseTo(p: Posed, clip: string, again = false): void {
    if (p.clip !== clip || (again && this.time - p.clipAt >= clipLength(clip))) poseTo(p, clip, this.time);
  }

  /**
   * The treat on the title, at this.time: up and a hop for joy, over at a trot (round the basket), pounce, nibble, a
   * happy hop, a waddle back, a sit. Places the kitten in cs; returns the way it faces.
   */
  private titleChase(c: Chase, a: Actor, cs: CritterState): number {
    let u = this.time - c.at;
    const p = a.p;
    const sx = c.pts[c.pts.length - 2];
    const sz = c.pts[c.pts.length - 1];
    // the treat twinkles until it is eaten
    if (u < c.wake + c.run + 0.26 && this.time > c.spark) {
      c.spark = this.time + 0.3;
      this.fxAt('fx.sparkle', c.tx, 0.15, c.tz, 0xffe08a, 0.7);
    }
    cs.y = 0;
    if (u < c.wake) return Math.atan2(c.tx - cs.x, c.tz - cs.z);
    u -= c.wake;
    if (u < c.run) {
      this.chaseTo(p, 'scamper');
      alongPath(c.pts, u / c.run, this.pt);
      cs.x = this.pt[0];
      cs.z = this.pt[1];
      a.walk = ((u * TITLE_TROT) / (TUNING.stride * TITLE_KH)) * clipLength('scamper');
      return this.pt[2];
    }
    u -= c.run;
    const face = Math.atan2(c.tx - sx, c.tz - sz);
    if (u < 0.26 + c.eat + c.joy) {
      cs.x = sx;
      cs.z = sz;
      if (u < 0.26) this.chaseTo(p, 'pounce');
      else if (u < 0.26 + c.eat) {
        this.chaseTo(p, 'nibble');
        if (!c.crumbs) {
          c.crumbs = true;
          this.fxAt('fx.crumbs', c.tx, 0.1, c.tz, 0xe8b878, 0.8);
        }
      } else {
        this.chaseTo(p, 'hop_joy', true);
        cs.full = 0.9;
        if (!c.heart) {
          c.heart = true;
          this.fxAt('fx.heart', sx, 1.1, sz, 0xff7fb0, 1);
        }
      }
      return face;
    }
    u -= 0.26 + c.eat + c.joy;
    cs.full = 0.9;
    if (u < c.walk) {
      // the same way back
      this.chaseTo(p, 'waddle');
      alongPath(c.pts, 1 - u / c.walk, this.pt);
      cs.x = this.pt[0];
      cs.z = this.pt[1];
      a.walk = ((u * TITLE_WADDLE) / (TUNING.stride * 0.6 * TITLE_KH)) * clipLength('waddle');
      return this.pt[2] + Math.PI;
    }
    // home, on its own spot: it washes, sits a while and goes back to sleep
    this.chase = null;
    this.act(c.i, [['groom', 2.9], ['loaf', 2.5]]);
    return 0;
  }

  /** Title: the finger poked kitten i. It reacts (each poke the next reaction); returns the sound to play. */
  pokeTitle(i: number): string {
    // mid-zoomies, or after the treat, it finishes that first (cut short, it was back on its spot in a blink)
    if (this.chase?.i === i || this.actor(i).p.clip === 'zoomies') return 'vox.chirp';
    const n = (this.tPokes[i] = (this.tPokes[i] ?? -1) + 1);
    const list = i < 3 ? POKES.filter((p) => p.basket) : POKES;
    const p = list[n % list.length];
    this.act(i, p.steps);
    const s = this.titleSpot(i, 7);
    this.fxAt(p.fx, s.x, 1.0, s.z, p.color, 1);
    this.watch(s.x);
    return p.sound;
  }

  /** Title: a tap on the basket wakes the kitten in it. */
  wakeTitle(): void {
    this.act(0, [['stretch', 0.9], ['look_up', 1.3], ['loaf', 2]]);
    this.watch(0);
  }

  /**
   * Title: a treat where the finger touched the floor. The nearest kitten round the basket perks up, trots over (round
   * the basket and its friends, never through them) and eats it. Returns when it pounces and when it has eaten, or
   * null (a treat is already out, or the finger was on the basket).
   */
  dropTreat(cssX: number, cssY: number, cssW: number, cssH: number): { arrive: number; eaten: number } | null {
    if (this.mode !== 'title' || this.chase) return null;
    const p = this.ray(cssX, cssY, cssW, cssH, 0);
    if (!p) return null;
    const tx = Math.max(-5, Math.min(5, p.x));
    const tz = Math.max(TITLE_Z - 2.6, Math.min(TITLE_Z + 3.2, p.z));
    if (hyp(tx, tz - TITLE_Z) < TITLE_BASKET_R + 0.3) return null;
    // the nearest kitten round the basket, and where it stands to eat (just short of the treat, on its own side)
    let best = -1;
    let bd = Infinity;
    for (let i = 3; i < 7; i++) {
      const s = this.titleSpot(i, 7);
      const d = hyp(s.x - tx, s.z - tz);
      if (d < bd && this.actor(i).p.clip !== 'zoomies') {
        bd = d;
        best = i;
      }
    }
    if (best < 0) return null;
    const { x: kx, z: kz } = this.titleSpot(best, 7);
    const reach = 0.55;
    const sx = bd > reach ? tx + ((kx - tx) / bd) * reach : kx;
    const sz = bd > reach ? tz + ((kz - tz) / bd) * reach : kz;
    // round the basket and the other kittens: a waypoint beside anything the straight line would cross
    const obstacles: [number, number, number][] = [[0, TITLE_Z, TITLE_BASKET_R + KITTEN_RADIUS * TITLE_KH]];
    for (let j = 3; j < 7; j++) {
      if (j === best) continue;
      const s = this.titleSpot(j, 7);
      obstacles.push([s.x, s.z, 2 * KITTEN_RADIUS * TITLE_KH + 0.1]);
    }
    const pts = [kx, kz, sx, sz];
    for (let pass = 0; pass < 3; pass++) {
      let changed = false;
      for (let i = 0; i + 3 < pts.length && !changed; i += 2) {
        for (const [ox, oz, r] of obstacles) {
          const [ax, az, bx, bz] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
          const lx = bx - ax;
          const lz = bz - az;
          const l2 = lx * lx + lz * lz || 1;
          const f = Math.max(0, Math.min(1, ((ox - ax) * lx + (oz - az) * lz) / l2));
          const cx = ax + lx * f;
          const cz = az + lz * f;
          const d = hyp(cx - ox, cz - oz);
          if (d >= r || f <= 0.02 || f >= 0.98) continue;
          // step round it on the side the line already passes
          let nx = cx - ox;
          let nz = cz - oz;
          if (d < 1e-4) {
            nx = -lz;
            nz = lx;
          }
          const nl = hyp(nx, nz) || 1;
          pts.splice(i + 2, 0, ox + (nx / nl) * r * 1.2, oz + (nz / nl) * r * 1.2);
          changed = true;
          break;
        }
      }
      if (!changed) break;
    }
    const len = pathLength(pts);
    // asleep it gets up first, then a hop for joy
    const a = this.actor(best);
    a.steps = [];
    a.until = Infinity;
    const wake = poseTo(a.p, 'hop_joy', this.time) + 0.5;
    this.chase = {
      i: best, tx, tz, pts, at: this.time, wake, run: Math.max(0.3, len / TITLE_TROT), eat: 1.2, joy: 1.0,
      walk: Math.max(0.5, len / TITLE_WADDLE), spark: 0, crumbs: false, heart: false,
    };
    this.fxAt('fx.tap', tx, 0.05, tz, 0xffffff, 0.8);
    this.watch(tx);
    const c = this.chase;
    return { arrive: c.wake + c.run, eaten: c.wake + c.run + 0.26 + c.eat };
  }

  /** Album / title helper: which sleeping kitten is under the finger. */
  // ---- the Playroom (docs/12_PLAYROOM.md) ----------------------------------------------------------

  /** Shows the room: its table in the world's look, its snacks, its kittens. */
  showRoom(room: Room, world: number, again = false): void {
    this.playroom = room;
    // a new visit: the camera eases in on the whole table; again (a change of graphics): it stays where it was
    if (!again) {
      this.roomZoom = 1;
      this.camZoom = this.reducedMotion ? 1 : 0.8;
      this.roomFx = this.camFx = 0;
      this.roomFz = this.camFz = LAYOUT.pictureZ + 0.9;
    }
    this.ctrl = null;
    this.dir = null;
    this.level = { n: 0, id: 'room', name: 'Playroom', world, w: room.w, h: room.h, rows: room.rows(), materials: room.materials, lanes: [], solution: [] } as unknown as LevelData;
    this.applyWorld(world);
    this.roomPicture();
    this.ground.setPicture(this.blocks.w, this.blocks.h, this.blocks.cell, this.blocks.occupancy);
    this.ground.setTray(0);
    this.ground.setLanes(0);
    this.kh = room.kh;
    this.setMode('playroom');
  }

  /** Leaves the room (the title takes the stage). */
  hideRoom(): void {
    this.playroom = null;
  }

  /** The room's snacks laid out again; the cells `fresh` (a snack that just landed) drop in. */
  roomPicture(fresh?: number[]): void {
    const room = this.playroom;
    if (!room || !this.level) return;
    const rows = room.rows();
    this.level.rows = rows;
    this.level.materials = room.materials as LevelData['materials'];
    this.blocks.setPicture(rows, room.materials as LevelData['materials'], { time: this.time, cvd: this.cvd });
    this.blocks.setSymbols(this.symbols);
    this.roomVersion = room.gridVersion;
    if (fresh && !this.reducedMotion) fresh.forEach((i, k) => this.blocks.restore(i % room.w, Math.floor(i / room.w), this.time + Math.min(0.25, k * 0.003)));
  }

  /** A snack crumbles away (the oldest of seven): its blocks pop, crumbs fly. */
  roomCrumble(cells: number[]): void {
    const room = this.playroom;
    if (!room || !this.level) return;
    cells.forEach((i, k) => {
      const x = i % room.w;
      const y = Math.floor(i / room.w);
      this.blocks.pop(x, y, this.time + k * 0.004);
      if (k % 6 === 0) this.fxAtCell('fx.crumbs', x, y, 0xe8c9a0, 0.8);
    });
  }

  private shotCb: ((url: string) => void) | null = null;
  /** A photo of the next frame (the scene only), as a data URL. */
  snapshot(cb: (url: string) => void): void {
    this.shotCb = cb;
  }

  /** The Playroom's camera: zoom 1 (the whole table) to 3, looking at (fx, fz), kept over the table. */
  roomView(zoom: number, fx: number, fz: number): void {
    this.roomZoom = Math.max(1, Math.min(3, zoom));
    const k = 1 - 1 / this.roomZoom;
    const cz = LAYOUT.pictureZ + 0.9;
    this.roomFx = Math.max(-5 * k, Math.min(5 * k, fx));
    this.roomFz = Math.max(cz - 5.5 * k, Math.min(cz + 4.5 * k, fz));
  }

  /** A point on the table under the finger (at kitten height), or null. */
  tablePoint(cssX: number, cssY: number, cssW: number, cssH: number): { x: number; z: number } | null {
    const p = this.ray(cssX, cssY, cssW, cssH, 0.22);
    return p ? { x: p.x, z: p.z } : null;
  }

  /**
   * Seconds into a room kitten's clip that began at `at`: the scamper and the waddle by the distance covered (the feet
   * never slide), loops out of step with each other.
   */
  private roomClipTime(p: Pet, clip: string, at: number, scamper: number, waddle: number): number {
    const kh = this.playroom!.kh;
    if (clip === 'scamper') return (p.dist / (TUNING.stride * kh)) * scamper + (p.id % 7) * 0.05;
    if (clip === 'waddle') return (p.dist / (TUNING.stride * 0.6 * kh)) * waddle;
    return this.playroom!.time - at + (this.beans.clips[clip]?.loop ? (p.id % 13) * 0.29 : 0);
  }

  /** The room's kittens, the yarn ball, the bubbles and the wand's sparkles. */
  private roomScene(nk: number): number {
    const room = this.playroom!;
    this.beans.size = this.camZoom > 1.7 ? 'close' : 'normal';
    if (room.gridVersion !== this.roomVersion) this.roomPicture();
    const kh = room.kh;
    const scamper = this.beans.clips.scamper?.duration ?? 0.32;
    const waddle = this.beans.clips.waddle?.duration ?? 0.6;
    const cs = this.cs;
    for (const p of room.kittens) {
      if (nk >= this.beans.capacity) break;
      cs.x = p.x;
      cs.y = p.y;
      cs.z = p.z;
      cs.yaw = p.yaw;
      // its favourite snack: the happy dance's spin, once round (docs/13 phase 4)
      if (p.act === 'eat' && p.clip === 'hop_joy' && room.time - p.favAt < 0.9) cs.yaw += Math.PI * 2 * smooth01((room.time - p.favAt) / 0.9);
      // listening to the music box: a slow sway, side to side (a dozer is still)
      if (p.act === 'listen' && p.clip !== 'doze' && !this.reducedMotion) cs.yaw += 0.17 * Math.sin(room.time * 2.35 + p.id * 1.3);
      cs.scale = kh;
      cs.color = p.color;
      cs.dress = p.dress;
      cs.tint = p.tint;
      const du = (room.time - p.dressAt) / 0.32;
      cs.grow = du >= 1 ? 1 : p.dress ? backOut(du) : 1 - smooth01(du);
      if (!p.dress && du < 1) cs.dress = p.dressWas;
      cs.full = Math.min(1, p.tummy / TUMMY);
      cs.eyes = p.eyes >= 0 ? p.eyes : undefined;
      cs.seed = p.slot;
      // a change of clip cross-fades from the one it left; between two poses plays the clip that joins them (pose.ts)
      const q = poseAt(p, room.time);
      cs.clip = q.clip;
      cs.time = this.roomClipTime(p, q.clip, q.at, scamper, waddle);
      cs.blend = q.blend;
      cs.clipB = q.blend ? q.clipB : undefined;
      if (q.blend) cs.timeB = this.roomClipTime(p, q.clipB, q.atB, scamper, waddle);
      this.beans.set(nk++, cs);
    }
    // the shared state is used for the level's kittens too: nobody else wears anything
    cs.seed = undefined;
    cs.dress = 0;
    cs.tint = 0;
    cs.grow = 1;
    const b = room.ball;
    if (b && b.kind === BALL_MOUSE) {
      // the wind-up mouse: a waddle while it runs, a hop and a squash when a kitten bats it
      const sp = hyp(b.vx, b.vz);
      const u = room.time - b.batAt;
      const hop = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) * 0.16 : 0;
      const squash = 1 + (u < 0.8 ? 0.22 * Math.exp(-6 * u) * Math.cos(16 * u) : 0);
      this.toys.setMouse(b.x, b.z, b.head, hop, Math.sin(room.time * 32) * 0.1 * Math.min(1, sp / 2.5), b.spin, squash, 1.25 * backOut((room.time - b.at) / 0.3));
      this.toys.mouse = true;
    } else if (b) {
      this.toys.setColor(0xf29bc4);
      const r = 0.17 * backOut((room.time - b.at) / 0.3);
      const sp = hyp(b.vx, b.vz);
      // it rolls about the axis across its way
      this.toys.setYarn(0, b.x, r, b.z, r, sp > 1e-3 ? b.vz / sp : 1, sp > 1e-3 ? -b.vx / sp : 0, b.spin);
      this.toys.count = 1;
    }
    let nb = 0;
    // a bubble grows as it is blown, with a little wobble of overshoot
    for (const q of room.bubbles) this.toys.setBubble(nb++, q.x, q.y, q.z, q.r * (0.25 + 0.75 * backOut((room.time - q.at) / 0.35)), q.id);
    this.toys.bubbles = nb;
    // milk bowls: a bounce when one lands or is filled again
    let nw = 0;
    for (const w of room.bowls) {
      const u = room.time - w.at;
      this.toys.setBowl(nw++, w.x, w.z, BOWL_R, BOWL_TINTS[w.color], w.milk, 1 + (u < 1.2 ? 0.18 * Math.exp(-6 * u) * Math.cos(15 * u) : 0));
    }
    this.toys.bowls = nw;
    if (room.wand && this.time - this.wandFxAt > 0.05) {
      this.wandFxAt = this.time;
      this.fxAt('fx.sparkle', room.wand.x, 0.3, room.wand.z, 0xfff1a6, 0.55);
    }
    return nk;
  }

  pickTitleKitten(cssX: number, cssY: number, cssW: number, cssH: number): number {
    const p = this.ray(cssX, cssY, cssW, cssH, 0.3);
    if (!p) return -1;
    const n = this.mode === 'album' ? 10 : 7;
    for (let i = 0; i < n; i++) {
      const s = this.titleSpot(i, n);
      if (hyp(p.x - s.x, p.z - s.z) < 0.9) return i;
    }
    return -1;
  }

  /** Where sleeping kitten i sits: title = three in the big basket, the rest curled up around it; album = a ring round the sculpture. */
  private titleSpot(i: number, n: number): { x: number; z: number; basket: boolean } {
    const s = this.spot; // one object, used again (no allocation per frame)
    s.basket = this.mode !== 'album' && i < 3;
    if (this.mode === 'album') {
      const a = (i / n) * Math.PI * 2 + 0.4;
      s.x = Math.cos(a) * 6.2;
      s.z = LAYOUT.pictureZ + Math.sin(a) * 6.2 * 0.8;
    } else if (i < 3) {
      s.x = (i - 1) * 0.62;
      s.z = TITLE_Z + (i === 1 ? -0.25 : 0.15);
    } else {
      const a = Math.PI * (0.12 + ((i - 3) / Math.max(1, n - 4)) * 0.76);
      s.x = Math.cos(a) * 2.5;
      s.z = TITLE_Z + 0.5 + Math.sin(a) * 1.3;
    }
    return s;
  }

  /** Shows a picture alone (title backdrop, album sculpture). */
  showPicture(level: LevelData | null, mode: 'title' | 'album'): void {
    this.level = level;
    this.ctrl = null;
    this.dir = null;
    if (level) {
      this.applyWorld(level.world);
      this.blocks.setPicture(level.rows, level.materials, { time: this.time, dropIn: mode === 'album' && !this.reducedMotion, cvd: this.cvd });
      this.ground.setPicture(this.blocks.w, this.blocks.h, this.blocks.cell, this.blocks.occupancy);
    } else {
      this.blocks.setPicture(['.'], {}, { time: -10 });
      this.ground.setPicture(1, 1, 1, this.blocks.occupancy);
    }
    this.ground.setTray(0);
    this.ground.setLanes(0);
    if (this.mode !== mode) {
      this.actors = [];
      this.chase = null;
    }
    this.setMode(mode);
    this.albumAngle = 0;
  }

  /** Sad kitten for the jam (juice 38): one of the waiting kittens does the sad mew. */
  pickSad(): void {
    this.sad = 0;
  }

  info(): { draws: number; tris: number } {
    const i = this.renderer.info.render;
    return { draws: i.calls, tris: i.triangles };
  }

  dispose(): void {
    this.disposeSystems();
  }
}
