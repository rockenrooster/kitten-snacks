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

// Owner, 2026-11-27: "on level complete, any cat still in a bowl can jump out and join the circle and cuddle pile"
// (docs/09 "Bowl kittens join the pile").
test('the win: kittens jump out of the bowls and join, nobody is drawn twice or lost, bowls stay, all end up in the pile', async () => {
  const headless = '../tools/headless.mjs';
  await import(headless);
  const { checkLevel } = await import('../tools/bonk_probe.ts');
  // (since every kitten of a bowl goes out to eat, owner 2026-11-28, a level can end with none at home to jump out)
  let joined = 0;
  for (const n of [1, 5, 101]) {
    const w = checkLevel(n, { win: true }).win!;
    assert.ok(w, `level ${n}: no win`);
    joined += w.join;
    assert.equal(w.countOff, 0, `level ${n}: ${w.countOff} kittens drawn more (or fewer) at the win than before it`);
    assert.equal(w.jumps, 0, `level ${n}: a kitten of the win moved ${w.maxStep.toFixed(2)} in one frame`);
    assert.equal(w.unsettled, 0, `level ${n}: ${w.unsettled} kittens not on their pile spot at the end`);
    assert.equal(w.bowlMoved, 0, `level ${n}: a bowl slid off at the win`);
    assert.equal(w.left, 0, `level ${n}: ${w.left} kittens still in a bowl 3 s into the win`);
  }
  assert.ok(joined > 0, 'no kitten jumped out of a bowl to join the win');
});
