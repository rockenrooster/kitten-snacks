// Mama alive (owner, 2026-11-28: "Mama needs a ton more polish and stuff still looks really stiff and lifeless";
// docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 1). The real stage plays level 3 headless: taps for a few seconds, nobody
// plays for a minute, then taps again. Mama does something every few seconds, never jumps between clips (the mix of
// clips she is drawn with changes at most 0.25 a frame), sneezes the butterfly off her nose, dozes off when nobody
// plays and wakes at the next tap.
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('Mama: idles, the butterfly on her nose, a doze and a wake, no pops', async () => {
  const headless = '../tools/headless.mjs'; // sets Node up to run the stage (no types: a loader script)
  await import(headless);
  const { ASSETS } = await import('../src/assets/registry.ts');
  const { Controller } = await import('../src/game/controller.ts');
  const { Director } = await import('../src/game/director.ts');
  const { Stage } = await import('../src/game/stage.ts');
  type Lv = { w: number; h: number; lanes: unknown[]; solution: number[] };
  let seed = 4242;
  const random = Math.random;
  Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  try {
    const renderer = new Proxy(
      { extensions: { has: () => false, get: () => null }, capabilities: { isWebGL2: true, maxTextureSize: 4096 }, info: { render: { calls: 0, triangles: 0 } }, autoClear: true, domElement: {} },
      { get: (t: Record<string | symbol, unknown>, k) => (k in t ? t[k] : () => {}) },
    );
    const st = new Stage(renderer as never, 'low');
    st.setSize(390, 844, 1);
    const S = st as unknown as { mamaClip: string; mamaState: { clip: string; clipB?: string; blend?: number }; mamaNotice(): void };
    let sneezes = 0;
    st.onMamaSneeze = () => sneezes++;
    const lv = (ASSETS['level.data'] as unknown as Lv[])[2];
    const c = new Controller(lv as never);
    const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
    st.load(lv as never, c, d, false);
    const dt = 1 / 60;
    let t = 0, lastTap = -10, next = 0, pops = 0, dozed = -1, woke = -1, prev = new Map<string, number>(), clip = '';
    const did = new Set<string>();
    const events: { type: string; x: number; y: number; color: number; magic?: boolean }[] = [];
    for (let f = 0; f < 60 * 100; f++) {
      t += dt;
      if ((t < 3 || t > 70) && c.status === 'playing' && t - lastTap >= 1.2 && d.freeCushions() > 0 && next < lv.solution.length && c.canTap(lv.solution[next])) {
        d.play(c.tap(lv.solution[next])!);
        st.mamaNotice();
        next++;
        lastTap = t;
      }
      events.length = 0;
      d.update(dt, events as never);
      for (const e of events) if (e.type === 'pop') st.pop(e.x, e.y, e.color, 'frosting', !!e.magic);
      st.frame(t, dt);
      const s = S.mamaState;
      const mix = new Map<string, number>([[s.clip, 1 - (s.blend ?? 0)]]);
      if (s.clipB) mix.set(s.clipB, (mix.get(s.clipB) ?? 0) + (s.blend ?? 0));
      let diff = 0;
      for (const k of new Set([...mix.keys(), ...prev.keys()])) diff += Math.abs((mix.get(k) ?? 0) - (prev.get(k) ?? 0));
      if (f > 0 && diff > 0.25) pops++;
      prev = mix;
      if (S.mamaClip !== clip) {
        clip = S.mamaClip;
        did.add(clip);
        if (clip === 'doze' && dozed < 0) dozed = t;
        if (clip === 'perk' && dozed > 0 && t > 70 && woke < 0) woke = t;
      }
    }
    assert.equal(pops, 0, `Mama's clips jumped ${pops} times`);
    assert.ok(did.size >= 6, `Mama did only ${[...did].join(', ')}`);
    assert.ok(sneezes >= 1, 'no sneeze: the butterfly never sat on her nose');
    assert.ok(dozed > 3 && dozed < 70, `she did not doze off while nobody played (${dozed.toFixed(1)})`);
    assert.ok(woke > 70 && woke < 72.5, `she did not wake at the next tap (${woke.toFixed(1)})`);
  } finally {
    Math.random = random;
  }
});
