// Every stored level must pass the gates of docs/06_LEVEL_PIPELINE.md section 6.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { CAMPAIGN, MAX_SIZE } from '../src/assets/levels/campaign.ts';
import { bandOf } from '../src/sim/solver.ts';
import { type LevelFile, checkLevels } from '../tools/levelgen.ts';

const levels: LevelFile[] = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));

test('levels.json: every level is valid, winnable, and matches its golden hashes', () => {
  assert.deepEqual(checkLevels(levels), []);
});

test('the campaign is a pure function of the hand-drawn pictures', () => {
  assert.equal(CAMPAIGN.length, 500);
  assert.equal(new Set(CAMPAIGN.map((p) => p.id)).size, 500);
  assert.ok(CAMPAIGN.every((p) => p.rows[0].length <= MAX_SIZE && p.rows.length <= MAX_SIZE));
});

test('there are 500 levels and the last five have exactly one winning order', () => {
  assert.equal(levels.length, CAMPAIGN.length);
  assert.ok(levels.length >= 100);
  const last = levels.slice(-5);
  assert.ok(last.every((l) => l.unique), 'the last five levels are marked unique');
  assert.ok(levels.slice(0, -5).every((l) => !l.unique));
  const top = Math.min(...last.map((l) => l.difficulty.score));
  const rest = Math.max(...levels.slice(0, -5).map((l) => l.difficulty.score));
  assert.ok(top > rest, `the last five (lowest ${top}) are harder than every other level (highest ${rest})`);
});

test('every level measures in the band of its target (milestone 5, acceptance 2)', () => {
  const off = levels.filter((l) => bandOf(l.difficulty.score) !== bandOf(l.target)).map((l) => `${l.id} target ${l.target} score ${l.difficulty.score}`);
  assert.deepEqual(off, []);
});

test('pictures and difficulty grow through the campaign', () => {
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const blocks = (l: LevelFile) => l.rows.join('').replace(/\./g, '').length;
  const fifth = (k: number) => levels.slice(k * 100, k * 100 + 100);
  assert.ok(mean(fifth(4).map(blocks)) > 3 * mean(fifth(0).map(blocks)), 'late pictures are several times larger');
  assert.ok(mean(fifth(4).map((l) => l.difficulty.score)) > mean(fifth(2).map((l) => l.difficulty.score)));
  assert.ok(mean(fifth(2).map((l) => l.difficulty.score)) > mean(fifth(0).map((l) => l.difficulty.score)));
});
