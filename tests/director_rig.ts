/**
 * What the director's tests share (not a test itself): a level with its controller, a director and a fake view, and the
 * two promises checked on every one of the 500 levels. Those two took six minutes one level after another; now
 * `everyLevel` spreads them over worker threads (this same file, run as a worker).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Controller } from '../src/game/controller.ts';
import { type DirEvent, Director } from '../src/game/director.ts';
import type { LevelData } from '../src/game/levels.ts';
import { pathLength } from '../src/game/paths.ts';
import { TUNING } from '../src/game/tuning.ts';

export const LEVELS: LevelData[] = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));

/** A level, its controller, a director, and a fake view: the set of blocks on screen, changed only by pop events. */
export function rig(lv: LevelData) {
  const c = new Controller(lv);
  const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
  d.record = true;
  const view = new Set<number>();
  for (let i = 0; i < lv.w * lv.h; i++) if (c.def.cells[i]) view.add(i);
  const pops = new Map<number, number>();
  const apply = (ev: DirEvent[]) => {
    for (const e of ev) {
      if (e.type !== 'pop') continue;
      const i = e.y * lv.w + e.x;
      assert.ok(view.has(i), `bite ${e.gid} pops a block that is not there`);
      view.delete(i);
      pops.set(e.gid, (pops.get(e.gid) ?? 0) + 1);
    }
  };
  const sameAsRules = () => {
    const { cells, geo } = c.state;
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
      const has = cells[(y + 1) * geo.pw + x + 1] !== 0;
      if (has !== view.has(y * lv.w + x)) return false;
    }
    return true;
  };
  return { c, d, view, pops, apply, sameAsRules };
}

/** Counts a check brings home (added up over all levels). */
type Counts = Record<string, number>;

export const CHECKS: Record<string, (lv: LevelData) => Counts> = {
  /** The stored solution wins through controller and director; every bite pops once, never before its cause. */
  solution(lv) {
    const r = rig(lv);
    for (const lane of lv.solution) {
      const m = r.c.tap(lane);
      assert.ok(m, `${lv.id}: tap ${lane} refused`);
      r.d.play(m);
      // let a little of this settle play before the next tap (baskets leave early, their kittens trot off)
      r.apply(r.d.update(0.05));
    }
    assert.equal(r.c.status, 'won', `${lv.id} not won`);
    const ev = r.d.drain();
    r.apply(ev);
    assert.ok(ev.some((e) => e.type === 'clear'), `${lv.id}: no clear event`);
    assert.equal(r.view.size, 0, `${lv.id}: blocks left on screen`);
    assert.equal(r.d.viewBlocks, 0);
    for (const [gid, n] of r.pops) assert.equal(n, 1, `${lv.id}: bite ${gid} popped ${n} times`);
    const popAt = new Map(r.d.log.map((l) => [l.gid, l.pop]));
    for (const l of r.d.log) {
      const cause = popAt.get(l.gcause);
      if (l.gcause >= 0 && cause !== undefined) assert.ok(l.bite >= cause - 1e-9, `${lv.id}: bite ${l.gid} starts at ${l.bite} before its cause pops at ${cause}`);
    }
    return { bites: r.d.log.length };
  },

  /** However fast the player taps: no kitten faster than a kitten, no two baskets on one cushion. */
  pace(lv) {
    let segs = 0;
    let offs = 0;
    const r = rig(lv);
    const d = r.d;
    // every tap of the solution 20 ms after the last: the fastest a thumb goes
    for (const lane of lv.solution) {
      d.play(r.c.tap(lane)!);
      r.apply(d.update(0.02));
    }
    r.apply(d.drain());
    assert.equal(r.view.size, 0, `${lv.id}: blocks left on screen`);
    for (const b of d.baskets) {
      b.kittens.forEach((k) => {
        for (const sg of k.segs) {
          if (sg.k !== 'run' && sg.k !== 'back' && sg.k !== 'off') continue;
          const len = pathLength(d.fullPath(sg));
          const pace = sg.k === 'run' ? TUNING.runPace : TUNING.waddlePace;
          const v = len / (d.kittenH * Math.max(1e-9, sg.t1 - sg.t0));
          assert.ok(len < 1e-6 || v <= pace * (1 + 1e-6), `${lv.id}: a kitten ${sg.k}s at ${v.toFixed(2)} kitten heights per second (top pace ${pace})`);
          segs++;
          if (sg.k === 'off') offs++;
        }
      });
      // a basket lands only once the one before it on the cushion has started to leave
      for (const o of d.baskets) {
        if (o === b || o.slot !== b.slot || o.landAt > b.landAt) continue;
        assert.ok(o.leaveAt <= b.landAt + 1e-9, `${lv.id}: baskets ${o.id} and ${b.id} sit on cushion ${b.slot} at once`);
      }
    }
    return { segs, offs };
  },
};

/**
 * Runs a check on every level, a third of the machine's threads side by side. The levels are dealt out like cards (the
 * last ones are the longest). Throws the first failure; returns the counts added up and how many levels were checked.
 */
export async function everyLevel(check: keyof typeof CHECKS & string): Promise<Counts> {
  const n = Math.max(2, Math.min(10, Math.floor(os.cpus().length / 3)));
  const all: Counts = { levels: 0 };
  await Promise.all(Array.from({ length: n }, (_, i) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { check, i, n } });
    w.on('message', (m: { counts?: Counts; error?: string }) => {
      if (m.error) fail(new assert.AssertionError({ message: m.error }));
      else for (const [k, v] of Object.entries(m.counts!)) all[k] = (all[k] ?? 0) + v;
    });
    w.on('error', fail);
    w.on('exit', (code) => (code ? fail(new Error(`worker ${i} stopped with ${code}`)) : done()));
  })));
  return all;
}

if (!isMainThread && workerData?.check) {
  const { check, i, n } = workerData as { check: string; i: number; n: number };
  const sum: Counts = { levels: 0 };
  try {
    for (let k = i; k < LEVELS.length; k += n) {
      for (const [key, v] of Object.entries(CHECKS[check](LEVELS[k]))) sum[key] = (sum[key] ?? 0) + v;
      sum.levels++;
    }
    parentPort!.postMessage({ counts: sum });
  } catch (e) {
    parentPort!.postMessage({ error: String((e as Error).message ?? e) });
  }
}
