// Decorated photos (docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 4): a decoration read back from the save is checked.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRAMES, STICKERS, decoFrom, plain } from '../src/game/decorate.ts';

test('a saved decoration comes back checked: bad frames and stickers dropped, places kept on the photo', () => {
  assert.deepEqual(decoFrom({ frame: 3, stickers: [[1, 0.5, 0.25, 0.2]] }), { frame: 3, stickers: [[1, 0.5, 0.25, 0.2]] });
  const d = decoFrom({ frame: 99, stickers: [[STICKERS.length, 0.5, 0.5, 0], [2, 'x', 0.5, 0], [0, -1, 2, 0.1], 'no', [5, 0.1, 0.1]] });
  assert.equal(d.frame, 0);
  assert.deepEqual(d.stickers, [[0, 0, 1, 0.1]]);
  assert.deepEqual(decoFrom(null), { frame: 0, stickers: [] });
  assert.equal(decoFrom({ frame: FRAMES.length - 1, stickers: Array.from({ length: 60 }, () => [0, 0.5, 0.5, 0]) }).stickers.length, 40);
  assert.ok(plain(undefined) && plain({ frame: 0, stickers: [] }));
  assert.ok(!plain({ frame: 2, stickers: [] }) && !plain({ frame: 0, stickers: [[0, 0.5, 0.5, 0]] }));
});
