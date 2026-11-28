// Rules, generator and solver checks. Run: npm test  (node --test, no framework)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generate, toLevel, tune } from '../src/sim/generator.ts';
import { mulberry32 } from '../src/sim/rng.ts';
import { type Bite, type LevelDef, addSlot, canTap, createState, hashState, status, tap, validateLevel, waiting, whistle } from '../src/sim/rules.ts';
import { measure, minSlots, playRandom, replay, solve } from '../src/sim/solver.ts';

const LETTERS = '.ROYGTBVPNWKC';
const R = 1;
const B = 6;
const pic = (rows: string[]) => ({ w: rows[0].length, h: rows.length, cells: rows.flatMap((r) => [...r].map((ch) => LETTERS.indexOf(ch))) });
const level = (rows: string[], lanes: [number, number][][], slots: number): LevelDef => ({
  id: 't',
  ...pic(rows),
  lanes: lanes.map((l) => l.map(([color, cap]) => ({ color, cap }))),
  slots,
});
const xy = (b: Bite[]) => b.map((v) => `${LETTERS[v.color]}${v.x},${v.y}`).join(' ');

test('a buried block is out of reach until a neighbour is eaten; eating order is near row first, middle out', () => {
  const lv = level(['RRR', 'RBR', 'RRR'], [[[B, 1]], [[R, 8]]], 2);
  const s = createState(lv);
  const b1: Bite[] = [];
  assert.equal(tap(s, 0, b1), 'playing');
  assert.equal(b1.length, 0, 'blue is buried: its basket waits');
  assert.equal(waiting(s), 1);
  const b2: Bite[] = [];
  assert.equal(tap(s, 1, b2), 'won');
  assert.equal(xy(b2), 'R1,2 B1,1 R0,2 R2,2 R0,1 R2,1 R1,0 R0,0 R2,0');
  assert.equal(b2[1].cause, 0, 'the blue block was uncovered by the first red bite');
  assert.equal(b2[1].last, true);
  assert.equal(b2[0].cause, -1);
  assert.equal(s.peak, 1);
});

test('all slots waiting = jammed', () => {
  const s = createState(level(['RRR', 'RBR', 'RRR'], [[[B, 1]], [[R, 8]]], 1));
  assert.equal(tap(s, 0), 'jammed');
  assert.equal(canTap(s, 1), false);
});

test('the basket tapped first eats first', () => {
  const lv = level(['BBBBB', 'BRRRB', 'BBBBB'], [[[R, 2]], [[R, 1]], [[B, 12]]], 3);
  const s = createState(lv);
  tap(s, 0);
  tap(s, 1);
  const bites: Bite[] = [];
  assert.equal(tap(s, 2, bites), 'won');
  assert.equal(xy(bites.slice(0, 4)), 'B2,2 R2,1 R1,1 R3,1');
  assert.deepEqual(bites.slice(0, 4).map((b) => b.slot), [2, 0, 0, 1]);
  assert.deepEqual(bites.slice(0, 4).map((b) => b.last), [false, false, true, true]);
});

test('an enclosed hole opens only when its wall is breached', () => {
  const lv = level(['RRRRR', 'R...R', 'R.B.R', 'R...R', 'RRRRR'], [[[B, 1]], [[R, 16]]], 2);
  const s = createState(lv);
  const b1: Bite[] = [];
  tap(s, 0, b1);
  assert.equal(b1.length, 0, 'the hole is not the outside');
  const b2: Bite[] = [];
  assert.equal(tap(s, 1, b2), 'won');
  assert.equal(xy(b2.slice(0, 2)), 'R2,4 B2,2');
});

test('Treat Whistle eats buried blocks and frees the slot; Spare Cushion adds a slot', () => {
  const s = createState(level(['RRR', 'RBR', 'RRR'], [[[B, 1]], [[R, 8]]], 1));
  assert.equal(tap(s, 0), 'jammed');
  const t = createState(level(['RRR', 'RBR', 'RRR'], [[[B, 1]], [[R, 8]]], 1));
  tap(t, 0);
  addSlot(t);
  assert.equal(status(t), 'playing');
  assert.equal(tap(t, 1), 'won');
  const bites: Bite[] = [];
  assert.equal(whistle(s, 0, bites), 'playing');
  assert.equal(xy(bites), 'B1,1');
  assert.equal(bites[0].magic, true);
  assert.equal(tap(s, 1), 'won');
});

test('validateLevel: baskets must eat exactly the picture', () => {
  assert.deepEqual(validateLevel(level(['RR'], [[[R, 2]]], 5)), []);
  assert.equal(validateLevel(level(['RR'], [[[R, 3]]], 5)).length, 1);
  assert.equal(validateLevel(level(['RB'], [[[R, 1]]], 5)).length, 1);
});

test('solver: proves the number of slots a level needs', () => {
  const lv = level(['RRR', 'RBR', 'RRR'], [[[B, 1], [R, 8]]], 5);
  const one = solve(lv, { slots: 1 });
  assert.equal(one.solvable, false);
  assert.equal(one.proven, true);
  assert.deepEqual(solve(lv, { slots: 2 }).solution, [0, 0]);
  assert.equal(minSlots(lv), 2);
});

const DONUT = pic([
  '....CCCC....',
  '..CCPPPPCC..',
  '.CPPPWPPPPC.',
  '.CPYPPPPBPC.',
  'CPPPPNNPPPPC',
  'CPBPN..NPYPC',
  'CPPPN..NPPPC',
  'CPPPPNNPPBPC',
  '.CPYPPPPPPC.',
  '.CPPPBPPWPC.',
  '..CCPPPPCC..',
  '....CCCC....',
]);

test('generator: every seed gives a valid level whose intended order wins', () => {
  for (let seed = 1; seed <= 12; seed++) {
    for (const hold of [0, 0.5, 1]) {
      const g = generate(DONUT, { lanes: 3, slots: 5, baskets: 12, hold, seed });
      const lv = toLevel('donut', DONUT, g.lanes, 5);
      assert.deepEqual(validateLevel(lv), []);
      const end = replay(lv, g.solution);
      assert.ok(end && end.blocks === 0, `seed ${seed} hold ${hold}`);
      assert.ok(solve(lv).solvable);
    }
  }
});

test('generator + tune are deterministic and hit a difficulty target', () => {
  const make = () => {
    const g = generate(DONUT, { lanes: 3, slots: 5, baskets: 12, hold: 0.5, seed: 3 });
    return tune(toLevel('donut', DONUT, g.lanes, 5), { target: 45, seed: 3 });
  };
  const a = make();
  const b = make();
  assert.deepEqual(a.level.lanes, b.level.lanes);
  assert.ok(Math.abs(a.difficulty.score - 45) <= 4, `score ${a.difficulty.score}`);
  const sol = solve(a.level);
  assert.ok(sol.solvable);
  // the same taps always give the same states
  const h = (taps: number[]) => {
    const s = createState(a.level);
    return taps.map((l) => (tap(s, l), hashState(s)));
  };
  assert.deepEqual(h(sol.solution), h(sol.solution));
  const d1 = measure(a.level, 7);
  const d2 = measure(a.level, 7);
  assert.deepEqual(d1, d2);
});

test('random play never breaks the invariants', () => {
  const g = generate(DONUT, { lanes: 3, slots: 5, baskets: 14, hold: 0.7, seed: 9 });
  const lv = toLevel('donut', DONUT, g.lanes, 5);
  const baskets = lv.lanes.reduce((n, l) => n + l.length, 0);
  const rng = mulberry32(5);
  for (let i = 0; i < 200; i++) {
    const r = playRandom(lv, rng);
    assert.ok(r.peak <= 5 && r.taps <= baskets);
    assert.ok(!r.won || r.taps === baskets, 'a win uses every basket');
  }
});
