/**
 * Probe: how often two kittens out on the board overlap (centres closer than one kitten width).
 *   node tools/crowd_probe.ts [every nth level] [seconds between taps]
 * Samples every kitten every 1/30 s; counts frames with an overlapping pair, split by both standing still / one moving.
 */
import fs from 'node:fs';
import { Controller } from '../src/game/controller.ts';
import { Director, KITTEN_RADIUS, type Seg } from '../src/game/director.ts';
import { alongPath } from '../src/game/paths.ts';
import type { LevelData } from '../src/game/levels.ts';

const every = Number(process.argv[2] ?? 10);
const gap = Number(process.argv[3] ?? 1);
const levels: LevelData[] = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));
const pt = [0, 0, 0, 0];
let frames = 0;
let still = 0;
let held = 0;
let moving = 0;
const worst: { id: string; t: number; kind: string }[] = [];
levels.forEach((lv, li) => {
  if (li % every) return;
  const c = new Controller(lv);
  const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
  for (const lane of lv.solution) {
    d.play(c.tap(lane)!);
    for (let t = 0; t < gap - 1e-9; t += 0.1) d.update(Math.min(0.1, gap - t));
  }
  const end = d.endTime;
  d.drain();
  const ks = d.baskets.flatMap((b) => b.kittens);
  const minD = 2 * KITTEN_RADIUS * d.kittenH * 0.9;
  const pos = (segs: Seg[], t: number): [number, number, boolean, boolean] | null => {
    let before: Seg | null = null;
    for (const g of segs) {
      if (g.t0 <= t && t < g.t1) {
        if (g.k === 'run' || g.k === 'back' || g.k === 'off') {
          alongPath(g.path ?? [g.fx, g.fz, g.tx, g.tz], (t - g.t0) / (g.t1 - g.t0), pt);
          return pt[1] > 4.3 ? null : [pt[0], pt[1], true, false];
        }
        if (g.k === 'wiggle' || g.k === 'pounce' || g.k === 'nibble' || g.k === 'sit') return [g.tx, g.tz, false, false];
        return null; // in the basket
      }
      if (g.t1 <= t) before = g;
    }
    if (before && (before.k === 'run' || before.k === 'wiggle' || before.k === 'pounce' || before.k === 'nibble' || before.k === 'sit') && segs.some((g) => g.t0 > t)) return [before.tx, before.tz, false, true];
    return null;
  };
  for (let t = 0; t < end; t += 1 / 30) {
    const ps = ks.map((k) => pos(k.segs, t)).filter((p) => p !== null);
    frames++;
    let s = false;
    let h = false;
    let m = false;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      if (Math.hypot(ps[i][0] - ps[j][0], ps[i][1] - ps[j][1]) >= minD) continue;
      if (!ps[i][2] && !ps[j][2]) { if (ps[i][3] || ps[j][3]) h = true; else s = true; }
      else m = true;
    }
    if (s) still++;
    if (h) held++;
    if (m) moving++;
    if (s && worst.length < 8) worst.push({ id: lv.id, t, kind: 'still' });
  }
});
console.log(`frames ${frames}: two kittens eating in one spot ${(100 * still / frames).toFixed(2)}%, one of them waiting there ${(100 * held / frames).toFixed(2)}%, overlap while one walks ${(100 * moving / frames).toFixed(2)}%`);
for (const w of worst) console.log(`  ${w.id} t ${w.t.toFixed(2)}`);
