// Your kittens in the levels (docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 2): a level kitten is one of the Playroom's
// pool, so it wears what that kitten wears, and a named one shows its name as it first comes out of its bowl. The real
// stage plays level 3 headless with a pool where every kitten is dressed and named, then with an empty pool.
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('level kittens wear their Playroom outfits and show their names; none with an empty pool', async () => {
  const headless = '../tools/headless.mjs'; // sets Node up to run the stage (no types: a loader script)
  await import(headless);
  const { ASSETS } = await import('../src/assets/registry.ts');
  const { Controller } = await import('../src/game/controller.ts');
  const { Director } = await import('../src/game/director.ts');
  const { Stage } = await import('../src/game/stage.ts');
  type Lv = { w: number; h: number; lanes: unknown[]; solution: number[] };
  const renderer = new Proxy(
    { extensions: { has: () => false, get: () => null }, capabilities: { isWebGL2: true, maxTextureSize: 4096 }, info: { render: { calls: 0, triangles: 0 } }, autoClear: true, domElement: {} },
    { get: (t: Record<string | symbol, unknown>, k) => (k in t ? t[k] : () => {}) },
  );
  const st = new Stage(renderer as never, 'low');
  st.setSize(390, 844, 1);
  const beans = (st as unknown as { beans: { set(i: number, c: { dress?: number }): void } }).beans;
  let dressed = 0;
  const set0 = beans.set.bind(beans);
  beans.set = (i, c) => {
    if (c.dress) dressed++;
    set0(i, c);
  };
  const play = (dress: number[], names: string[]) => {
    st.setPool(dress, names);
    const lv = (ASSETS['level.data'] as unknown as Lv[])[2];
    const c = new Controller(lv as never);
    const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
    st.load(lv as never, c, d, false);
    dressed = 0;
    let names0 = 0, t = 0, lastTap = -10, next = 0;
    const events: { type: string; x: number; y: number; color: number; magic?: boolean }[] = [];
    for (let f = 0; f < 60 * 20; f++) {
      t += 1 / 60;
      if (c.status === 'playing' && t - lastTap >= 0.8 && d.freeCushions() > 0 && next < lv.solution.length && c.canTap(lv.solution[next])) {
        d.play(c.tap(lv.solution[next])!);
        next++;
        lastTap = t;
      }
      events.length = 0;
      d.update(1 / 60, events as never);
      for (const e of events) if (e.type === 'pop') st.pop(e.x, e.y, e.color, 'frosting', !!e.magic);
      st.frame(t, 1 / 60);
      names0 = Math.max(names0, st.nameCount);
    }
    return { dressed, names: names0 };
  };
  const full = play(Array.from({ length: 300 }, (_, s) => (1 + (s % 12)) * 8 + (s % 6)), Array.from({ length: 300 }, (_, s) => `Kit${s}`));
  assert.ok(full.dressed > 1000, `only ${full.dressed} kitten frames drawn dressed`);
  assert.ok(full.names >= 1, 'no name shown as a named kitten came out of its bowl');
  const none = play([], []);
  assert.equal(none.dressed, 0, 'kittens dressed with an empty pool');
  assert.equal(none.names, 0, 'names shown with an empty pool');
});
