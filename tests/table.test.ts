// The painted table (src/assets/art/ground.ts; review, 2026-12-22: worked out anew for every pixel of every frame, the
// table alone took a phone from 60 frames a second to 43). The real stage plays a level headless (nothing is drawn, the
// bookkeeping is the game's): the whole table is painted once, and after that only the cells round an eaten block.
// And every music file the game may play is there.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { MUSIC, SOUNDS } from '../src/assets/audio/manifest.ts';

test('the table is painted once a level, then only where a block was eaten; again for a new picture, never in the album', async () => {
  const headless = '../tools/headless.mjs'; // sets Node up to run the stage (no types: a loader script)
  await import(headless);
  const { ASSETS } = await import('../src/assets/registry.ts');
  const { Controller } = await import('../src/game/controller.ts');
  const { Director } = await import('../src/game/director.ts');
  const { Stage } = await import('../src/game/stage.ts');
  type Lv = { w: number; h: number; lanes: unknown[]; solution: number[]; rows: string[] };
  const renderer = new Proxy(
    { extensions: { has: () => false, get: () => null }, capabilities: { isWebGL2: true, maxTextureSize: 4096 }, info: { render: { calls: 0, triangles: 0 } }, autoClear: true, domElement: {} },
    { get: (t: Record<string | symbol, unknown>, k) => (k in t ? t[k] : () => {}) },
  );
  const st = new Stage(renderer as never, 'low');
  st.setSize(390, 844, 1);
  const paint = (st as unknown as { ground: { stats: { paints: number; patches: number; now: string; w: number; h: number } } }).ground.stats;
  const levels = ASSETS['level.data'] as unknown as Lv[];
  const play = (n: number) => {
    const lv = levels[n - 1];
    const c = new Controller(lv as never);
    const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
    st.load(lv as never, c, d, false);
    const before = { ...paint };
    let t = st.time;
    let last = -10;
    let next = 0;
    let popped = 0;
    let live = 0;
    const events: { type: string; x: number; y: number; color: number; magic?: boolean }[] = [];
    while ((next < lv.solution.length || d.busy) && t < st.time + 400) {
      t += 1 / 60;
      if (c.status === 'playing' && t - last >= 0.6 && d.freeCushions() > 0 && next < lv.solution.length && c.canTap(lv.solution[next])) {
        d.play(c.tap(lv.solution[next])!);
        next++;
        last = t;
      }
      events.length = 0;
      d.update(1 / 60, events as never);
      for (const e of events) if (e.type === 'pop') {
        st.pop(e.x, e.y, e.color, 'frosting', !!e.magic);
        popped++;
      }
      st.frame(t, 1 / 60);
      if (paint.now !== 'painted') live++;
    }
    return { paints: paint.paints - before.paints, patches: paint.patches - before.patches, popped, live, blocks: lv.rows.join('').replace(/\./g, '').length };
  };
  for (const n of [8, 47]) {
    const r = play(n);
    assert.equal(r.popped, r.blocks, `level ${n}: ${r.popped} of ${r.blocks} blocks eaten`);
    assert.equal(r.paints, 1, `level ${n}: the whole table was painted ${r.paints} times`);
    assert.equal(r.patches, r.blocks, `level ${n}: ${r.patches} cells repainted for ${r.blocks} blocks`);
    assert.equal(r.live, 0, `level ${n}: ${r.live} frames in full`);
  }
  // about as fine as the screen, no finer than it needs to be
  assert.ok(paint.w > 390 && paint.w < 390 * 2 && paint.h > 700 && paint.h < 844 * 2.2, `painted ${paint.w} x ${paint.h}`);
  // the album's camera never rests: in full
  const was = paint.paints;
  st.showPicture(levels[2] as never, 'album');
  for (let i = 0; i < 30; i++) st.frame(st.time + 1 / 60, 1 / 60);
  assert.equal(paint.now, 'live');
  assert.equal(paint.paints, was);
  st.showPicture(null, 'title');
  st.frame(st.time + 1 / 60, 1 / 60);
  assert.equal(paint.now, 'painted');
  assert.equal(paint.paints, was + 1);
});

test('every sound and every part of the music has its file; the parts of a world can follow one another', () => {
  const there = new Set(fs.readdirSync(new URL('../public/audio/', import.meta.url)));
  for (const s of SOUNDS) for (const f of s.files) assert.ok(there.has(f), `${s.id}: no ${f}`);
  for (const m of MUSIC) {
    assert.ok(m.parts.length >= 4, `world ${m.world} has ${m.parts.length} parts`);
    assert.equal(new Set(m.parts.map((p) => p.stems.lead)).size, m.parts.length, `world ${m.world}: two parts with one melody`);
    for (const p of m.parts) for (const f of Object.values(p.stems)) assert.ok(there.has(f), `world ${m.world} ${p.id}: no ${f}`);
  }
});
