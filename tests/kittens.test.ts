// The kitten check on a few levels (tools/bonk_probe.ts runs it on any): the real stage plays them headless.
// Owner, 2026-11-27: "I want them to bonk minimum 3 times per level"; "sometimes kittens disappear and re-appear if
// they are waiting for something"; "changing graphics settings in the middle of a level redraws the whole levels'
// pixel art so the kittens clip through the cake".
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('the stage, played like a player: at least 3 head bonks a level, no kitten vanishes or jumps', async () => {
  const headless = '../tools/headless.mjs'; // sets Node up to run the stage (no types: a loader script)
  await import(headless);
  const { checkLevel } = await import('../tools/bonk_probe.ts');
  for (const n of [1, 5, 20, 101]) {
    // level 20: the graphics setting changes 12 s in
    const r = checkLevel(n, { rebuildAt: n === 20 ? 12 : undefined });
    assert.ok(r.won, `level ${n} not won`);
    assert.ok(r.bonks >= 3, `level ${n}: ${r.bonks} bonks`);
    assert.equal(r.vanished, 0, `level ${n}: kittens vanished`);
    assert.equal(r.hidden, 0, `level ${n}: kittens not drawn: ${r.notes.join('; ')}`);
    assert.equal(r.jumps, 0, `level ${n}: kittens jumped: ${r.notes.join('; ')}`);
    assert.equal(r.stale, 0, `level ${n}: eaten blocks back after the graphics change`);
  }
});
