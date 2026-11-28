/**
 * The kitten check (owner, 2026-11-27: "I want them to bonk minimum 3 times per level"; "sometimes kittens disappear and
 * re-appear if they are waiting for something"). Plays levels the way a player does (a tap as soon as a cushion is free
 * on screen, at most one every `gap` seconds, following the stored solution) through the real controller, director and
 * stage (no renderer: tools/headless.mjs), 60 frames a second, and counts per level: head bonks, kittens that vanish
 * while out on the board, and kittens that jump (move more than 0.6 units in one frame: faster than any kitten runs).
 *   node --import ./tools/headless.mjs tools/bonk_probe.ts [every nth level = 25] [tap gap s = 0.6] [first level = 1]
 * tests/kittens.test.ts runs a few levels of it in `npm test`.
 */
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ASSETS } from '../src/assets/registry.ts';
import { Controller } from '../src/game/controller.ts';
import { Director, type VKitten } from '../src/game/director.ts';
import type { LevelData } from '../src/game/levels.ts';
import { Stage } from '../src/game/stage.ts';

export const LEVELS = ASSETS['level.data'] as unknown as LevelData[];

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
  won: boolean;
  notes: string[];
}

let stage: Stage | null = null;
let bonks = 0;

/** A stage with a renderer that draws nothing. */
function headlessStage(): Stage {
  if (stage) return stage;
  const renderer = new Proxy(
    { extensions: { has: () => false, get: () => null }, capabilities: { isWebGL2: true, maxTextureSize: 4096 }, info: { render: { calls: 0, triangles: 0 } }, autoClear: true, domElement: {} },
    { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : () => {}) },
  ) as unknown as THREE.WebGLRenderer;
  stage = new Stage(renderer, 'low');
  stage.setSize(390, 844, 1);
  stage.onBonk = () => bonks++;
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
  const lv = LEVELS[n - 1];
  const c = new Controller(lv);
  const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
  d.speed = play.speed ?? 1;
  // the stage is shared: its render clock runs on from the last level, as the game's does
  const t0 = (st as unknown as { time: number }).time;
  st.load(lv, c, d, false);
  bonks = 0;
  st.crowdStats.frames = 0;
  st.crowdStats.overlaps = 0;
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
    d.update(dt, events as never);
    for (const e of events) {
      if (e.type === 'pop') st.pop(e.x!, e.y!, e.color!, 'frosting', !!e.magic);
      if (e.type === 'clear' && cleared < 0) cleared = t;
    }
    if (d.now >= rebuildAt) {
      rebuildAt = Infinity;
      st.build('mid');
      st.load(lv, c, d, false);
      const blocks = (st as unknown as { blocks: { has(x: number, y: number): boolean } }).blocks;
      for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) if (blocks.has(x, y) && d.cellPop[y * lv.w + x] <= d.now) stale++;
    }
    st.frame(t0 + t, dt);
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
    if (cleared >= 0 && t > cleared + 0.5) break;
  }
  const close = st.crowdStats.overlaps / Math.max(1, st.crowdStats.frames);
  return { n, bonks, seconds: Math.round(t), vanished, hidden, jumps, stale, close, won: c.status === 'won', notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const every = Number(process.argv[2] ?? 25);
  const gap = Number(process.argv[3] ?? 0.6);
  const first = Number(process.argv[4] ?? 1);
  // extra: speed=2 rebuild=12 cushion=8 whistle=10 (director seconds)
  const opt = Object.fromEntries(process.argv.slice(5).map((a) => a.split('=')).map(([k, v]) => [k, Number(v)]));
  const play: Play = { gap, speed: opt.speed, rebuildAt: opt.rebuild, cushionAt: opt.cushion, whistleAt: opt.whistle };
  const rows: Check[] = [];
  for (let n = first; n <= LEVELS.length; n += every) {
    const r = checkLevel(n, play);
    rows.push(r);
    const lv = LEVELS[n - 1];
    console.log(`L${String(n).padStart(3, '0')} ${lv.w}x${lv.h}  ${String(r.seconds).padStart(4)} s  bonks ${String(r.bonks).padStart(3)}  close ${(100 * r.close).toFixed(1).padStart(4)}%  vanished ${r.vanished}  hidden ${r.hidden}  jumps ${r.jumps}${r.stale ? '  stale ' + r.stale : ''}${r.won ? '' : '  NOT WON'}`);
    for (const note of r.notes) console.log('   ' + note);
  }
  const few = rows.filter((r) => r.bonks < 3);
  const sorted = rows.map((r) => r.bonks).sort((a, b) => a - b);
  const close = rows.map((r) => r.close).sort((a, b) => a - b);
  console.log(`${rows.length} levels: two kittens close in ${(100 * close[rows.length >> 1]).toFixed(1)}% of busy frames (median level), ${(100 * close[rows.length - 1]).toFixed(1)}% at most`);
  console.log(`${rows.length} levels: bonks min ${sorted[0]}, median ${sorted[rows.length >> 1]}; under 3: ${few.length} (${few.map((r) => r.n).join(', ')}); vanishing ${rows.reduce((a, r) => a + r.vanished, 0)}; hidden ${rows.reduce((a, r) => a + r.hidden, 0)}; stale ${rows.reduce((a, r) => a + r.stale, 0)}; jumping ${rows.reduce((a, r) => a + r.jumps, 0)}; not won ${rows.filter((r) => !r.won).length}`);
}
