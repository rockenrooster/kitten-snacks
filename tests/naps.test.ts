// Sleepy baskets (docs/02_GAME_DESIGN.md section 2.10; review, 2026-12-22: nothing new came after level 11): a basket with
// a nap cannot be sent out until that many others have gone.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { napsMatter } from '../src/sim/generator.ts';
import { type LevelDef, canTap, clone, createState, napLeft, status, tap, validateLevel, waiting } from '../src/sim/rules.ts';
import { replay, solve } from '../src/sim/solver.ts';
import { type LevelData, toLevelDef } from '../src/game/levels.ts';
import { Controller } from '../src/game/controller.ts';

const R = 1;
const B = 6;
/** three lanes over a row of red and blue; [colour, blocks, nap] */
const level = (lanes: [number, number, number?][][], slots = 3): LevelDef => {
  const all = lanes.flat();
  const cells = all.flatMap(([color, cap]) => new Array<number>(cap).fill(color));
  return { id: 't', w: cells.length, h: 1, cells, lanes: lanes.map((l) => l.map(([color, cap, nap]) => (nap ? { color, cap, nap } : { color, cap }))), slots };
};

test('a sleepy basket counts down as others go, refuses a tap until then, and wakes on time', () => {
  const lv = level([[[R, 1, 2]], [[B, 1], [B, 1]], [[R, 1]]]);
  assert.deepEqual(validateLevel(lv), []);
  const s = createState(lv);
  assert.equal(napLeft(s, 0), 2);
  assert.equal(canTap(s, 0), false);
  assert.equal(canTap(s, 1), true);
  tap(s, 1);
  assert.equal(napLeft(s, 0), 1);
  assert.equal(canTap(s, 0), false);
  tap(s, 2);
  assert.equal(napLeft(s, 0), 0, 'two have gone: awake');
  assert.equal(canTap(s, 0), true);
});

test('there is always something to tap: when every front basket sleeps, the one with the least left to sleep wakes', () => {
  const lv = level([[[R, 1, 5]], [[B, 1, 3]], [[R, 1, 4]]]);
  const s = createState(lv);
  assert.deepEqual([0, 1, 2].map((l) => canTap(s, l)), [false, true, false]);
  assert.equal(status(s), 'playing');
  tap(s, 1);
  assert.deepEqual([0, 1, 2].map((l) => canTap(s, l)), [false, false, true]);
  tap(s, 2);
  assert.equal(tap(s, 0), 'won');
  // tied: all of them
  const t = createState(level([[[R, 1, 5]], [[B, 1, 5]]]));
  assert.deepEqual([0, 1].map((l) => canTap(t, l)), [true, true]);
});

test('a nap is a whole number, and never on a basket that could not be asleep (validateLevel)', () => {
  assert.ok(validateLevel(level([[[R, 1, -2]], [[B, 1]]])).length > 0, 'a negative nap');
  assert.ok(validateLevel(level([[[R, 1, 1.5]], [[B, 1]]])).length > 0, 'half a nap');
});

test('the solver and the controller play by it: only winnable orders, peek on a sleeper, a rewind puts it back to sleep', () => {
  const LEVELS = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8')) as LevelData[];
  const lv = LEVELS.find((l) => l.n === 41)!;
  const def = toLevelDef(lv);
  const naps = def.lanes.flat().filter((b) => b.nap);
  assert.ok(naps.length > 0, 'level 41 has a sleepy basket');
  const s = solve(def);
  assert.ok(s.solvable);
  assert.equal(status(replay(def, s.solution)!), 'won');
  const c = new Controller(lv);
  const lane = def.lanes.findIndex((l) => l[0].nap);
  if (lane >= 0) {
    assert.ok(c.napLeft(lane) > 0);
    assert.equal(c.tap(lane), null, 'a sleeper went out');
    assert.ok(c.peek(lane), 'no peek on a sleeper');
  }
  const first = lv.solution[0];
  const before = def.lanes.map((_, l) => c.napLeft(l));
  c.tap(first);
  c.rewind();
  assert.deepEqual(def.lanes.map((_, l) => c.napLeft(l)), before, 'the rewind did not put it back to sleep');
});

test('levels 41 to 60 have them, one at first, up to three, and in most of them they matter (the plain level has an easier way)', () => {
  const LEVELS = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8')) as LevelData[];
  let matter = 0;
  for (const lv of LEVELS) {
    const def = toLevelDef(lv);
    const n = def.lanes.flat().filter((b) => b.nap).length;
    if (lv.n < 41 || lv.n > 60) {
      assert.equal(n, 0, `${lv.id} has ${n} sleepy baskets`);
      continue;
    }
    assert.ok(n >= 1 && n <= 3, `${lv.id} has ${n} sleepy baskets`);
    if (lv.n <= 43) assert.equal(n, 1, `${lv.id}: the first ones have a single one`);
    if (napsMatter(def)) matter++;
    // no sleeper ever leaves nothing to tap on the way to the win
    const s = createState(def);
    for (const l of lv.solution) {
      assert.ok(canTap(s, l), `${lv.id}: the stored order taps a sleeper`);
      tap(s, l);
      assert.ok(status(s) !== 'playing' || def.lanes.some((_, k) => canTap(s, k)), `${lv.id}: nothing to tap`);
    }
    assert.equal(status(s), 'won');
    assert.ok(waiting(clone(s)) >= 0);
  }
  assert.ok(matter >= 15, `only in ${matter} of 20 levels does a sleepy basket change anything`);
});
