/**
 * How long playback takes at 1x, over every stored solution.
 *   node tools/settles.ts
 * Settles: each move played to its end before the next tap. Levels: every tap 0.5 s after the last (a quick player),
 * from the first tap to the last block. Nothing is sped up any more (TUNING.runPace), so these are the real lengths.
 */
import fs from 'node:fs';
import { Controller } from '../src/game/controller.ts';
import { Director } from '../src/game/director.ts';
import type { LevelData } from '../src/game/levels.ts';

const levels: LevelData[] = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));
const spans: { id: string; tap: number; span: number; bites: number }[] = [];
const whole: { id: string; t: number }[] = [];
for (const lv of levels) {
  const c = new Controller(lv);
  const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
  d.record = true;
  lv.solution.forEach((lane, i) => {
    const t0 = d.now;
    const m = c.tap(lane)!;
    const n0 = d.log.length;
    d.play(m);
    const mine = d.log.slice(n0);
    spans.push({ id: lv.id, tap: i, span: mine.length ? Math.max(...mine.map((l) => l.pop)) - t0 : 0, bites: mine.length });
    d.drain();
  });
  const c2 = new Controller(lv);
  const d2 = new Director(lv.w, lv.h, c2.def.cells, c2.slots, lv.lanes.length);
  d2.record = true;
  for (const lane of lv.solution) {
    d2.play(c2.tap(lane)!);
    d2.update(0.1);
    d2.update(0.1);
    d2.update(0.1);
    d2.update(0.1);
    d2.update(0.1);
  }
  whole.push({ id: lv.id, t: Math.max(...d2.log.map((l) => l.pop)) });
}
const q = <T>(xs: T[], key: (x: T) => number, p: number) => key(xs[Math.floor((xs.length - 1) * (1 - p))]).toFixed(1);
spans.sort((a, b) => b.span - a.span);
console.log(`moves ${spans.length}: median ${q(spans, (s) => s.span, 0.5)} s, 90% ${q(spans, (s) => s.span, 0.9)} s, 99% ${q(spans, (s) => s.span, 0.99)} s; longest:`);
for (const s of spans.slice(0, 6)) console.log(`  ${s.id} tap ${s.tap}: ${s.span.toFixed(2)} s, ${s.bites} bites`);
whole.sort((a, b) => b.t - a.t);
console.log(`levels ${whole.length} (a tap every 0.5 s): median ${q(whole, (s) => s.t, 0.5)} s, 90% ${q(whole, (s) => s.t, 0.9)} s; longest:`);
for (const s of whole.slice(0, 6)) console.log(`  ${s.id}: ${s.t.toFixed(1)} s`);
