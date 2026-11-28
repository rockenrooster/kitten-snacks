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
  jumps: number;
  /** blocks drawn that the kittens had already eaten (after the graphics change) */
  stale: number;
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

/**
 * Plays level n to its win and counts. `rebuildAt` (director seconds): the graphics setting changes then, as in the
 * game (Stage.build and load again, main.ts setTier), and the eaten blocks are checked to stay gone.
 */
export function checkLevel(n: number, gap = 0.6, rebuildAt = Infinity): Check {
  const st = headlessStage();
  const lv = LEVELS[n - 1];
  const c = new Controller(lv);
  const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
  st.load(lv, c, d, false);
  bonks = 0;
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
    if (next < lv.solution.length && t - lastTap >= gap && d.freeCushions() > 0 && c.canTap(lv.solution[next])) {
      d.play(c.tap(lv.solution[next])!);
      next++;
      lastTap = t;
    }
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
    st.frame(t, dt);
    // out on the board one frame, not drawn the next while still out by its timeline: it vanished
    const drawn = st.debugOut();
    for (const k of seen) if (!drawn.has(k) && st.debugStillOut(k)) vanished++;
    seen.clear();
    for (const k of drawn) seen.add(k);
    // drawn in this frame and the one before, more than 0.6 units apart: it jumped
    for (const b of d.baskets) {
      for (const k of b.kittens) {
        const p = st.debugDrawn(k);
        if (!p || p[2] !== st.debugFrame) {
          last.delete(k);
          continue;
        }
        const q = last.get(k);
        if (q && Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.6 && st.mode === 'play') {
          jumps++;
          if (notes.length < 3) notes.push(`jump at ${d.now.toFixed(2)} s (${doing(k, d.now - dt)} -> ${doing(k, d.now)}): ${q.map((v) => v.toFixed(2))} -> ${p[0].toFixed(2)},${p[1].toFixed(2)}; ${k.segs.slice(-4).map((g) => `${g.k}[${g.t0.toFixed(2)}-${g.t1.toFixed(2)}]`).join(' ')}`);
        }
        last.set(k, [p[0], p[1]]);
      }
    }
    if (cleared >= 0 && t > cleared + 0.5) break;
  }
  return { n, bonks, seconds: Math.round(t), vanished, jumps, stale, won: c.status === 'won', notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const every = Number(process.argv[2] ?? 25);
  const gap = Number(process.argv[3] ?? 0.6);
  const first = Number(process.argv[4] ?? 1);
  const rows: Check[] = [];
  for (let n = first; n <= LEVELS.length; n += every) {
    const r = checkLevel(n, gap);
    rows.push(r);
    const lv = LEVELS[n - 1];
    console.log(`L${String(n).padStart(3, '0')} ${lv.w}x${lv.h}  ${String(r.seconds).padStart(4)} s  bonks ${String(r.bonks).padStart(3)}  vanished ${r.vanished}  jumps ${r.jumps}${r.won ? '' : '  NOT WON'}`);
    for (const note of r.notes) console.log('   ' + note);
  }
  const few = rows.filter((r) => r.bonks < 3);
  const sorted = rows.map((r) => r.bonks).sort((a, b) => a - b);
  console.log(`${rows.length} levels: bonks min ${sorted[0]}, median ${sorted[rows.length >> 1]}; under 3: ${few.length} (${few.map((r) => r.n).join(', ')}); vanishing ${rows.reduce((a, r) => a + r.vanished, 0)}; jumping ${rows.reduce((a, r) => a + r.jumps, 0)}; not won ${rows.filter((r) => !r.won).length}`);
}
