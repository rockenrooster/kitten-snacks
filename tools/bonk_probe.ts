/**
 * The kitten check (owner, 2026-11-27: "I want them to bonk minimum 3 times per level"; "sometimes kittens disappear and
 * re-appear if they are waiting for something"). Plays levels the way a player does (a tap as soon as a cushion is free
 * on screen, at most one every `gap` seconds, following the stored solution) through the real controller, director and
 * stage (no renderer: tools/headless.mjs), 60 frames a second, and counts per level: head bonks, kittens that vanish
 * while out on the board, and kittens that jump (move more than 0.6 units in one frame: faster than any kitten runs).
 *   node --import ./tools/headless.mjs tools/bonk_probe.ts [every nth level = 25] [tap gap s = 0.6] [first level = 1] [extras]
 * (extras: speed=2 rebuild=12 cushion=8 whistle=10 win=1 overlaps=1)
 * tests/kittens.test.ts runs a few levels of it in `npm test`.
 */
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { pileShown } from '../src/assets/art/layout.ts';
import { ASSETS } from '../src/assets/registry.ts';
import { Controller } from '../src/game/controller.ts';
import { Director, type VKitten } from '../src/game/director.ts';
import type { LevelData } from '../src/game/levels.ts';
import { Stage } from '../src/game/stage.ts';

export const LEVELS = ASSETS['level.data'] as unknown as LevelData[];
/** the daily treats, played as level 10001 .. (collection.ts DAILY_BASE) */
export const DAILY = ASSETS['level.daily'] as unknown as LevelData[];
const levelOf = (n: number): LevelData => (n > 10000 ? DAILY[n - 10001] : LEVELS[n - 1]);

export interface Check {
  n: number;
  bonks: number;
  seconds: number;
  vanished: number;
  /** kitten-frames not drawn while the kitten's basket is on screen */
  hidden: number;
  jumps: number;
  /** blocks drawn that the kittens had already eaten (after the graphics change) */
  stale: number;
  /** of the frames with two or more kittens out, those where two on the ground stand closer than 70% of the spacing,
   * neither hopping (Stage.crowdStats) */
  close: number;
  /** with Play.overlaps: pairs on the ground a frame squished (closer than half a kitten) and head-on (0.3 of one) in
   * play, and in the win per part (Stage.overlapStats) */
  overlap?: { squish: number; headOn: number; win: Record<string, number> };
  won: boolean;
  notes: string[];
  /** the win (Play.win): kittens jumping out of bowls (late: straight to the pile), side-entrants, kittens drawn at the
   * win's first frame against the frame before less the side-entrants (0: nobody drawn twice or lost), steps longer
   * than 0.3 units in one frame (the zoomies' 2.4 radians a second round a 6.6 ring is 0.26) and the longest, kittens not on their pile spot at the end, bowls that moved, kittens still drawn in a bowl that stays 3 s in */
  win?: { join: number; late: number; side: number; out: number; zoomEnd: number; pileDone: number; countOff: number; jumps: number; maxStep: number; unsettled: number; bowlMoved: number; left: number };
}

let stage: Stage | null = null;
let bonks = 0;
/** where each bean slot was drawn this frame (x, z), and the first slot of the win's kittens (Stage.celebrate) */
const slotXZ = new Float64Array(2 * 1024);
let celebrateFrom = -1;

/** Taps the stage's drawing for the win check (again after a rebuild: Stage.build makes new beans). */
function tapStage(st: Stage): void {
  const S = st as unknown as { beans: { set(i: number, c: { x: number; z: number }): void }; celebrate(nk: number): number };
  const set0 = S.beans.set.bind(S.beans);
  S.beans.set = (i, c) => {
    slotXZ[i * 2] = c.x;
    slotXZ[i * 2 + 1] = c.z;
    set0(i, c);
  };
  const P = Object.getPrototypeOf(st) as { celebrate(nk: number): number };
  if (!(S as unknown as { tapped?: boolean }).tapped) {
    (S as unknown as { tapped?: boolean }).tapped = true;
    const cel0 = P.celebrate;
    S.celebrate = function (this: Stage, nk: number) {
      celebrateFrom = nk;
      return cel0.call(this, nk);
    };
  }
}

/** A stage with a renderer that draws nothing. */
function headlessStage(): Stage {
  if (stage) return stage;
  const renderer = new Proxy(
    { extensions: { has: () => false, get: () => null }, capabilities: { isWebGL2: true, maxTextureSize: 4096 }, info: { render: { calls: 0, triangles: 0 } }, autoClear: true, domElement: {} },
    { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : () => {}) },
  ) as unknown as THREE.WebGLRenderer;
  // (TIER=mid or high: the game's crowd sizes there; low by default)
  stage = new Stage(renderer, (process.env.TIER as 'low' | 'mid' | 'high' | undefined) ?? 'low');
  stage.setSize(390, 844, 1);
  stage.onBonk = () => bonks++;
  tapStage(stage);
  return stage;
}

export interface Play {
  /** seconds between taps at least (a tap waits for a free cushion anyway) */
  gap?: number;
  /** the player's 2x */
  speed?: number;
  /** director seconds: the graphics setting changes then, as in the game (Stage.build and load again, main.ts setTier) */
  rebuildAt?: number;
  /** director seconds: the spare cushion booster then (main.ts useBooster) */
  cushionAt?: number;
  /** director seconds: the whistle on the first waiting basket then; the stored solution may no longer fit after it, so
   * the play goes on with any tap the rules allow */
  whistleAt?: number;
  /** go into the win after the last block, as main.ts does, and follow it for 7.5 s */
  win?: boolean;
  /** count overlapping kittens (Stage.overlapStats) */
  overlaps?: boolean;
}

/**
 * Plays level n to its win (or until nothing more happens) and counts. Every kitten of every basket is followed every
 * frame: one not drawn while its basket is on screen is "hidden"; one drawn further from where it was last drawn than
 * it could have gone (0.4 units a frame at 1x) "jumped". The eaten blocks are checked to stay gone after a rebuild.
 */
export function checkLevel(n: number, play: Play = {}): Check {
  // the same dice every run (the stage rolls Math.random for bonks and idles): a case found is a case that repeats
  let seed = n * 7919 + 13;
  const random = Math.random;
  Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  try {
    return playLevel(n, play);
  } finally {
    Math.random = random;
  }
}

function playLevel(n: number, play: Play): Check {
  const gap = play.gap ?? 0.6;
  let rebuildAt = play.rebuildAt ?? Infinity;
  let cushionAt = play.cushionAt ?? Infinity;
  let whistleAt = play.whistleAt ?? Infinity;
  const st = headlessStage();
  const lv = levelOf(n);
  const c = new Controller(lv);
  const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
  d.speed = play.speed ?? 1;
  // the stage is shared: its render clock runs on from the last level, as the game's does
  const t0 = (st as unknown as { time: number }).time;
  st.load(lv, c, d, false);
  bonks = 0;
  st.crowdStats.frames = 0;
  st.crowdStats.overlaps = 0;
  st.overlapStats.on = !!play.overlaps;
  st.overlapStats.frames = 0;
  st.overlapStats.squish = 0;
  st.overlapStats.headOn = 0;
  st.overlapStats.win.clear();
  let hidden = 0;
  let idle = 0;
  const lastAt = new Map<VKitten, number>();
  const bpos = { x: 0, y: 0, z: 0, on: false, squash: 1 };
  const basketPos = (st as unknown as { basketPos(b: unknown, t: number, out: typeof bpos): typeof bpos }).basketPos.bind(st);
  const atHome = (st as unknown as { atHome(k: VKitten, t: number): boolean }).atHome.bind(st);
  let t = 0;
  let lastTap = -10;
  let next = 0;
  let cleared = -1;
  const dt = 1 / 60;
  const seen = new Set<VKitten>();
  const last = new Map<VKitten, [number, number]>();
  let vanished = 0;
  let jumps = 0;
  let stale = 0;
  let win: Check['win'];
  let winBefore = 0;
  let winFrames = 0;
  const winPos: number[] = [];
  const bowlAt = new Map<number, number[]>();
  const onBefore = new Set<(typeof d.baskets)[number]>();
  const notes: string[] = [];
  const events: { type: string; x?: number; y?: number; color?: number; magic?: boolean }[] = [];
  const doing = (k: VKitten, at: number) => k.segs.find((g) => g.t0 <= at && at < g.t1)?.k ?? (k.segs.some((g) => g.t0 > at) ? 'between' : 'home');
  for (let f = 0; f < 60 * 900; f++) {
    t += dt;
    if (c.status === 'playing' && t - lastTap >= gap && d.freeCushions() > 0) {
      // the stored solution; after a whistle, any lane the rules allow
      let lane = next < lv.solution.length && c.canTap(lv.solution[next]) ? lv.solution[next] : -1;
      if (lane < 0 && play.whistleAt !== undefined && whistleAt === Infinity) for (let l = 0; l < lv.lanes.length && lane < 0; l++) if (c.canTap(l)) lane = l;
      if (lane >= 0) {
        d.play(c.tap(lane)!);
        next++;
        lastTap = t;
      }
    }
    if (d.now >= cushionAt) {
      cushionAt = Infinity;
      if (c.addSlot()) {
        d.setSlots(c.slots);
        st.setSlots(c.slots);
      }
    }
    if (d.now >= whistleAt && c.waitingSlots().length) {
      whistleAt = Infinity;
      const m = c.whistle(c.waitingSlots()[0]);
      if (m) d.play(m);
    }
    idle = d.busy || c.status === 'playing' ? 0 : idle + 1;
    if (idle > 600) break;
    events.length = 0;
    const prevNow = d.now;
    d.update(dt, events as never);
    for (const e of events) {
      if (e.type === 'pop') st.pop(e.x!, e.y!, e.color!, 'frosting', !!e.magic);
      if (e.type === 'clear' && cleared < 0) cleared = t;
    }
    if (play.win && cleared >= 0 && st.mode !== 'win') {
      // main.ts onWin: the stage's win begins in the frame of the last block
      winBefore = (st as unknown as { beans: { count: number } }).beans.count;
      onBefore.clear();
      // the bowls drawn in the frame before (at its time)
      for (const b of d.baskets) if (basketPos(b, prevNow, bpos).on) onBefore.add(b);
      st.setMode('win');
      const W = st as unknown as { celebrants: { sx?: number; px: number; pz: number }[]; hoppers: Map<unknown, { late: boolean; b: { id: number } }> };
      win = { join: W.hoppers.size, late: [...W.hoppers.values()].filter((h) => h.late).length, side: W.celebrants.filter((cc) => cc.sx === undefined && !W.hoppers.has(cc)).length, out: W.celebrants.filter((cc) => cc.sx !== undefined).length, zoomEnd: st.zoomEnd, pileDone: st.pileDone, countOff: 0, jumps: 0, maxStep: 0, unsettled: 0, bowlMoved: 0, left: -1 };
      winFrames = 0;
      for (const b of d.baskets) if (st.staysAtWin(b)) {
        const p = basketPos(b, d.now, bpos);
        bowlAt.set(b.id, [p.x, p.z]);
      }
    }
    if (d.now >= rebuildAt) {
      rebuildAt = Infinity;
      st.build('mid');
      tapStage(st);
      st.load(lv, c, d, false);
      const blocks = (st as unknown as { blocks: { has(x: number, y: number): boolean } }).blocks;
      for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) if (blocks.has(x, y) && d.cellPop[y * lv.w + x] <= d.now) stale++;
    }
    celebrateFrom = -1;
    st.frame(t0 + t, dt);
    if (win && st.mode === 'win') {
      // every kitten of the win: never further than a kitten goes in one frame; the bowls stay where they were
      const W = st as unknown as { celebrants: { px: number; pz: number }[]; beans: { count: number } };
      const m = W.celebrants.length;
      if (winFrames === 0) {
        // a bowl that was already sliding off may leave the table in this very frame, with its whole pile
        let gone = 0;
        const kh = (st as unknown as { kh: number }).kh;
        for (const b of onBefore) if (!basketPos(b, d.now, bpos).on) gone += Math.max(b.kittens.length, pileShown(b.cap, kh));
        win.countOff = W.beans.count - (winBefore - gone) - win.side;
      }
      if (celebrateFrom >= 0) {
        for (let i = 0; i < m; i++) {
          const x = slotXZ[(celebrateFrom + i) * 2];
          const z = slotXZ[(celebrateFrom + i) * 2 + 1];
          if (winFrames > 0) {
            const step = Math.hypot(x - winPos[i * 2], z - winPos[i * 2 + 1]);
            if (step > win.maxStep) win.maxStep = step;
            if (step > 0.3) {
              win.jumps++;
              if (notes.length < 6) notes.push(`win: kitten ${i} moved ${step.toFixed(2)} at ${st.winTime.toFixed(2)} s`);
            }
          }
          winPos[i * 2] = x;
          winPos[i * 2 + 1] = z;
        }
      }
      for (const b of d.baskets) {
        const at = bowlAt.get(b.id);
        if (!at) continue;
        const p = basketPos(b, d.now, bpos);
        if (Math.hypot(p.x - at[0], p.z - at[1]) > 1e-6 || !p.on) win.bowlMoved++;
      }
      if (win.left < 0 && st.winTime >= 3) {
        // every kitten of a bowl that stays has jumped out by now (unless the pile was full)
        const S = st as unknown as { joined: WeakSet<VKitten>; winSeats: Map<number, number[]>; kh: number };
        win.left = 0;
        for (const b of d.baskets) {
          if (!st.staysAtWin(b) || !basketPos(b, d.now, bpos).on) continue;
          const e = b.kittens.length;
          const gone = S.winSeats.get(b.id);
          for (let i = 0; i < Math.max(e, pileShown(b.cap, S.kh)) - e; i++) if (!(gone && gone[i] >= 0)) win.left++;
          for (const k of b.kittens) if (!S.joined.has(k)) win.left++;
        }
      }
      winFrames++;
      if (st.winTime >= 7.4) {
        for (let i = 0; i < m; i++) if (Math.hypot(winPos[i * 2] - W.celebrants[i].px, winPos[i * 2 + 1] - W.celebrants[i].pz) > 1e-3) win.unsettled++;
      }
    }
    // out on the board one frame, not drawn the next while still out by its timeline: it vanished
    const drawn = st.debugOut();
    for (const k of seen) if (!drawn.has(k) && st.debugStillOut(k)) vanished++;
    seen.clear();
    for (const k of drawn) seen.add(k);
    // every kitten: drawn while its basket is on screen, and never further than it could have gone since last drawn
    const reach = 0.4 * d.speed;
    for (const b of d.baskets) {
      const on = st.mode === 'play' && basketPos(b, d.now, bpos).on;
      for (const k of b.kittens) {
        const p = st.debugDrawn(k);
        if (!p || p[2] !== st.debugFrame) {
          if (on && !st.debugGone(k)) {
            hidden++;
            if (notes.length < 6) notes.push(`hidden at ${d.now.toFixed(2)} s (${doing(k, d.now)}) basket ${b.id}`);
          }
          continue;
        }
        const q = last.get(k);
        const frames = st.debugFrame - (lastAt.get(k) ?? st.debugFrame);
        // (one sitting in its basket goes where the basket goes: the basket's quick hop is not a kitten's)
        if (q && st.mode === 'play' && !atHome(k, d.now) && Math.hypot(p[0] - q[0], p[1] - q[1]) > reach * Math.max(1, frames)) {
          jumps++;
          if (notes.length < 6) notes.push(`jump at ${d.now.toFixed(2)} s over ${frames} frames (${doing(k, d.now - dt)} -> ${doing(k, d.now)}): ${q.map((v) => v.toFixed(2))} -> ${p[0].toFixed(2)},${p[1].toFixed(2)}; ${k.segs.slice(-4).map((g) => `${g.k}[${g.t0.toFixed(2)}-${g.t1.toFixed(2)}]`).join(' ')}`);
        }
        last.set(k, [p[0], p[1]]);
        lastAt.set(k, st.debugFrame);
      }
    }
    if (cleared >= 0 && t > cleared + (play.win ? 7.5 : 0.5)) break;
  }
  const close = st.crowdStats.overlaps / Math.max(1, st.crowdStats.frames);
  const os = st.overlapStats;
  const wf = Math.max(1, os.win.get('frames') ?? 0);
  const overlap = os.on ? { squish: os.squish / Math.max(1, os.frames), headOn: os.headOn / Math.max(1, os.frames), win: Object.fromEntries([...os.win].filter(([k]) => k !== 'frames').map(([k, v]) => [k, v / (k.startsWith('play ') ? Math.max(1, os.frames) : wf)])) } : undefined;
  return { n, bonks, seconds: Math.round(t), vanished, hidden, jumps, stale, close, won: c.status === 'won', notes, win, overlap };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const every = Number(process.argv[2] ?? 25);
  const gap = Number(process.argv[3] ?? 0.6);
  const first = Number(process.argv[4] ?? 1);
  // extra: speed=2 rebuild=12 cushion=8 whistle=10 (director seconds)
  const opt = Object.fromEntries(process.argv.slice(5).map((a) => a.split('=')).map(([k, v]) => [k, Number(v)]));
  const play: Play = { gap, speed: opt.speed, rebuildAt: opt.rebuild, cushionAt: opt.cushion, whistleAt: opt.whistle, win: !!opt.win, overlaps: !!opt.overlaps };
  const rows: Check[] = [];
  // daily=1: the daily treats instead (first = 1 is 10001)
  const nums = opt.daily ? DAILY.map((_, i) => 10001 + i) : LEVELS.map((_, i) => i + 1);
  for (let k = first - 1; k < nums.length; k += every) {
    const n = nums[k];
    const r = checkLevel(n, play);
    rows.push(r);
    const lv = levelOf(n);
    console.log(`L${String(n).padStart(3, '0')} ${lv.w}x${lv.h}  ${String(r.seconds).padStart(4)} s  bonks ${String(r.bonks).padStart(3)}  close ${(100 * r.close).toFixed(1).padStart(4)}%  vanished ${r.vanished}  hidden ${r.hidden}  jumps ${r.jumps}${r.stale ? '  stale ' + r.stale : ''}${r.won ? '' : '  NOT WON'}`);
    if (r.win) console.log(`   win: ${r.win.join} out of bowls (${r.win.late} late), ${r.win.side} from the sides, ${r.win.out} from the board; zoomies end ${r.win.zoomEnd.toFixed(2)} s, pile done ${r.win.pileDone.toFixed(2)} s; drawn off by ${r.win.countOff}; steps over 0.3: ${r.win.jumps} (longest ${r.win.maxStep.toFixed(2)}); not on their spot at the end ${r.win.unsettled}; bowl moved ${r.win.bowlMoved}; left in bowls ${r.win.left}`);
    for (const note of r.notes) console.log('   ' + note);
    if (r.overlap) console.log(`   overlaps a frame: play squished ${r.overlap.squish.toFixed(3)} head-on ${r.overlap.headOn.toFixed(3)}${Object.keys(r.overlap.win).length ? '; win ' + Object.entries(r.overlap.win).sort().map(([k, v]) => k + ' ' + v.toFixed(3)).join(', ') : ''}`);
  }
  if (play.win) {
    const w = rows.map((r) => r.win!).filter(Boolean);
    console.log(`${w.length} wins: ${w.reduce((a, x) => a + x.join, 0)} bowl kittens joined (${w.reduce((a, x) => a + x.late, 0)} late); drawn off ${w.filter((x) => x.countOff !== 0).length}; steps over 0.3 ${w.reduce((a, x) => a + x.jumps, 0)} (longest ${Math.max(...w.map((x) => x.maxStep)).toFixed(2)}); unsettled ${w.reduce((a, x) => a + x.unsettled, 0)}; bowls moved ${w.reduce((a, x) => a + x.bowlMoved, 0)}; left in bowls ${w.reduce((a, x) => a + Math.max(0, x.left), 0)}`);
  }
  const few = rows.filter((r) => r.bonks < 3);
  const sorted = rows.map((r) => r.bonks).sort((a, b) => a - b);
  const close = rows.map((r) => r.close).sort((a, b) => a - b);
  console.log(`${rows.length} levels: two kittens close in ${(100 * close[rows.length >> 1]).toFixed(1)}% of busy frames (median level), ${(100 * close[rows.length - 1]).toFixed(1)}% at most`);
  console.log(`${rows.length} levels: bonks min ${sorted[0]}, median ${sorted[rows.length >> 1]}; under 3: ${few.length} (${few.map((r) => r.n).join(', ')}); vanishing ${rows.reduce((a, r) => a + r.vanished, 0)}; hidden ${rows.reduce((a, r) => a + r.hidden, 0)}; stale ${rows.reduce((a, r) => a + r.stale, 0)}; jumping ${rows.reduce((a, r) => a + r.jumps, 0)}; not won ${rows.filter((r) => !r.won).length}`);
}
