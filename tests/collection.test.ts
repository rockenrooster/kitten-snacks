// Collections, Mama's goals and the daily treat (src/game/collection.ts; docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 5).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { DAILY_BASE, DAILY_COUNT, PER_WORLD, SUBJECTS, collected, dailyFor, dayOf, giveSticker, goalProgress, goalsOf, isDaily, newGoals, newWorldSets, stickersHad, streakToday, subjectsOf, winDaily, worldCount } from '../src/game/collection.ts';
import { freshSave } from '../src/game/save.ts';
import { replay } from '../src/sim/solver.ts';
import { toLevelDef, type LevelData } from '../src/game/levels.ts';

const read = (f: string): LevelData[] => JSON.parse(fs.readFileSync(new URL(`../src/assets/levels/${f}`, import.meta.url), 'utf8'));
const LEVELS = read('levels.json');

test('the album: every world has 28 subjects, each shown by some level; names are matched whole, the longest first', () => {
  for (let w = 1; w <= 5; w++) {
    const subs = SUBJECTS.filter((s) => s.world === w);
    assert.equal(subs.length, PER_WORLD);
    for (const s of subs) assert.ok(LEVELS.some((l) => l.world === w && subjectsOf(l.name, w).includes(s.name)), `${s.name}: no level shows it`);
  }
  assert.deepEqual(subjectsOf('Churros and Bagel', 1).sort(), ['Bagel', 'Churros']);
  assert.deepEqual(subjectsOf('Giant baguette', 1), ['Baguette']);
  const lemon = SUBJECTS.find((s) => s.name === 'Lemon jelly');
  if (lemon) assert.deepEqual(subjectsOf('Lemon jelly', lemon.world), ['Lemon jelly']);
  // every level of a world cleared: the set is complete, rewarded once (its three stickers)
  const s = freshSave();
  for (const l of LEVELS) if (l.world === 2) s.levels[l.id] = { stars: 1, peak: 0, clears: 1 };
  const got = collected(LEVELS, s.levels);
  assert.equal(worldCount(got, 2), PER_WORLD);
  assert.equal(worldCount(got, 1), 0);
  assert.deepEqual(newWorldSets(s, got), [2]);
  assert.deepEqual(newWorldSets(s, got), []);
  assert.deepEqual(stickersHad(s), [3, 4, 5]);
});

test("Mama's goals: progress from the chapter's records, each met once; stickers given in order, none twice", () => {
  const s = freshSave();
  const [three, clean, last] = goalsOf(1);
  for (let n = 1; n <= 20; n++) s.levels[`L${String(n).padStart(3, '0')}`] = { stars: n <= three.need ? 3 : 2, peak: 0, clears: 1, ...(n <= 3 ? { clean: true } : {}) };
  assert.equal(goalProgress(three, 1, s.levels), three.need);
  assert.equal(goalProgress(clean, 1, s.levels), 3);
  assert.equal(goalProgress(last, 1, s.levels), 0);
  assert.deepEqual(newGoals(s, 1), [0]);
  assert.deepEqual(newGoals(s, 1), []);
  s.levels.L020.stars = 3;
  assert.deepEqual(newGoals(s, 1), [2]);
  assert.equal(giveSticker(s), 0);
  assert.equal(giveSticker(s), 1);
  assert.equal(giveSticker(s, 1), -1);
  for (let i = 0; i < 20; i++) giveSticker(s);
  assert.equal(stickersHad(s).length, 15);
  assert.equal(giveSticker(s), -1);
});

test('the daily treat: one level a day in turn, each one winnable; a streak counts days in a row', () => {
  const daily = read('daily.json');
  assert.equal(daily.length, DAILY_COUNT);
  daily.forEach((l, i) => {
    assert.equal(l.n, DAILY_BASE + 1 + i);
    assert.ok(isDaily(l.n));
    const end = replay(toLevelDef(l), l.solution);
    assert.ok(end && end.blocks === 0, `${l.id}: its stored solution does not win`);
  });
  assert.equal(dayOf(new Date(2026, 0, 1)), 0);
  assert.equal(dayOf(new Date(2026, 0, 2, 23, 59)), 1);
  assert.equal(dailyFor(0), DAILY_BASE + 1);
  assert.equal(dailyFor(DAILY_COUNT + 2), DAILY_BASE + 3);
  const s = freshSave();
  assert.ok(winDaily(s, 10));
  assert.ok(!winDaily(s, 10), 'twice in a day');
  assert.ok(winDaily(s, 11));
  assert.equal(streakToday(s, 11), 2);
  assert.equal(streakToday(s, 12), 2, 'the streak holds through the next day');
  assert.equal(streakToday(s, 13), 0, 'a day missed');
  assert.ok(winDaily(s, 14));
  assert.equal(streakToday(s, 14), 1);
});
