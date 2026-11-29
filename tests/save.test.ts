// Save data, stars, Treat Jar, boosters (docs/07_MILESTONES.md, milestone 3, acceptance 3 and 5).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { Controller } from '../src/game/controller.ts';
import type { LevelData } from '../src/game/levels.ts';
import { BAK_KEY, SAVE_KEY, boosterKnown, freshSave, introduce, kindness, loadSave, parseSave, recordFail, recordWin, spend, unlockedUpTo, writeSave } from '../src/game/save.ts';
import { TUNING } from '../src/game/tuning.ts';

const LEVELS: LevelData[] = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));
const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

test('a fresh save, a round trip, unknown fields kept, missing fields filled in', () => {
  const st = mem();
  const s = loadSave(st);
  assert.deepEqual(s, freshSave());
  s.jar = 4;
  s.levels.L001 = { stars: 3, peak: 1, clears: 2 };
  (s as Record<string, unknown>).future = { x: 1 };
  writeSave(st, s);
  const back = loadSave(st);
  assert.equal(back.jar, 4);
  assert.deepEqual(back.levels.L001, { stars: 3, peak: 1, clears: 2 });
  assert.deepEqual(back.future, { x: 1 });
  const partial = parseSave('{"v":1,"jar":2}')!;
  assert.equal(partial.jar, 2);
  assert.equal(partial.settings.music, 0.7);
  assert.equal(partial.next, 'L001');
});

test('a broken save falls back to the backup, then to a fresh game, without an error', () => {
  const st = mem();
  const s = freshSave();
  s.jar = 1;
  writeSave(st, s);
  s.jar = 2;
  writeSave(st, s);
  st.setItem(SAVE_KEY, '{"v":1,"jar":');
  assert.equal(loadSave(st).jar, 1, 'the backup is used');
  st.setItem(BAK_KEY, 'not json at all');
  assert.deepEqual(loadSave(st), freshSave());
  for (const junk of ['null', '[]', '{"v":2}', '{"v":1,"levels":"x","boosters":[1],"settings":{"music":"loud","tier":"ultra"}}']) {
    const p = parseSave(junk);
    if (p) {
      assert.equal(p.settings.music, 0.7);
      assert.equal(p.settings.tier, 'auto');
    }
  }
  assert.deepEqual(loadSave(null), freshSave());
});

// Review, 2026-11-28: a full storage must never keep the save itself from being written (photos once filled it).
test('a full storage: no room for the backup, the save is still written; no room for the save, the backup makes way', () => {
  const s = freshSave();
  s.jar = 3;
  // the backup cannot be written: the save still is
  const data = new Map<string, string>([[SAVE_KEY, JSON.stringify(freshSave())]]);
  const noBak = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { if (k === BAK_KEY) throw new Error('quota'); data.set(k, v); } };
  writeSave(noBak, s);
  assert.equal(parseSave(data.get(SAVE_KEY))?.jar, 3);
  // only room for one of the two: the backup is let go and the save written
  const full = new Map<string, string>([[SAVE_KEY, JSON.stringify(freshSave())], [BAK_KEY, 'x'.repeat(10)]]);
  const tight = {
    getItem: (k: string) => full.get(k) ?? null,
    setItem: (k: string, v: string) => { if (k === SAVE_KEY && full.has(BAK_KEY)) throw new Error('quota'); if (k !== BAK_KEY) full.set(k, v); },
    removeItem: (k: string) => full.delete(k),
  };
  s.jar = 4;
  writeSave(tight, s);
  assert.equal(parseSave(full.get(SAVE_KEY))?.jar, 4);
});

test('stars pay treats once; a full jar pays boosters in the cycle Rewind, Cushion, Whistle', () => {
  const s = freshSave();
  let r = recordWin(s, 1, 2, 1, 500);
  assert.equal(r.newStars, 2);
  assert.equal(s.jar, 2);
  assert.equal(s.next, 'L002');
  r = recordWin(s, 1, 2, 1, 500);
  assert.equal(r.newStars, 0, 'replaying pays only stars not earned before');
  r = recordWin(s, 1, 3, 0, 500);
  assert.equal(r.newStars, 1);
  assert.equal(s.levels.L001.stars, 3);
  assert.equal(s.levels.L001.clears, 3);
  const paid: string[] = [];
  for (let n = 2; n <= 7; n++) paid.push(...recordWin(s, n, 3, 0, 500).payouts);
  // 3 + 18 = 21 treats: three full jars of 6, three left
  assert.deepEqual(paid, ['rewind', 'cushion', 'whistle']);
  assert.equal(s.jar, 21 % TUNING.jarSize);
  assert.equal(unlockedUpTo(s, 500), 8);
  assert.equal(s.boosters.rewind, 1);
});

test('booster introductions, spending, the cap of 9, and the kindness rule', () => {
  const s = freshSave();
  assert.equal(introduce(s, 4), null);
  assert.equal(introduce(s, 5), 'rewind');
  assert.equal(introduce(s, 5), null, 'only once');
  assert.equal(s.boosters.rewind, 2);
  assert.ok(boosterKnown(s, 'rewind'));
  assert.ok(!boosterKnown(s, 'whistle'));
  assert.ok(spend(s, 'rewind'));
  assert.ok(spend(s, 'rewind'));
  assert.ok(!spend(s, 'rewind'));
  s.boosters.cushion = 9;
  s.paid = 1;
  s.jar = 5;
  recordWin(s, 3, 1, 0, 500);
  assert.equal(s.boosters.cushion, 9, 'at most 9 of each');
  assert.equal(recordFail(s, 9), 1);
  recordFail(s, 9);
  assert.ok(!kindness(s, 9));
  recordFail(s, 9);
  assert.ok(kindness(s, 9));
  recordWin(s, 9, 1, 0, 500);
  assert.ok(!kindness(s, 9), 'a win resets the count');
});

test('booster rules: rewind chains one tap at a time; the spare cushion once per level; the whistle frees a waiting basket', () => {
  const lv = LEVELS[3];
  const c = new Controller(lv);
  c.tap(lv.solution[0]);
  c.tap(lv.solution[1]);
  assert.ok(c.rewind());
  assert.ok(c.rewind());
  assert.ok(!c.rewind());
  assert.equal(c.taps, 0);
  assert.ok(c.addSlot());
  assert.ok(!c.addSlot());
  assert.equal(c.slots, lv.slots + 1);
  // play until a basket waits, then whistle it
  const d = new Controller(lv);
  for (const lane of lv.solution) {
    d.tap(lane);
    if (d.waitingSlots().length) break;
  }
  const slot = d.waitingSlots()[0];
  if (slot !== undefined) {
    const m = d.whistle(slot)!;
    assert.ok(m.bites.every((b) => b.magic || b.slot !== slot));
    assert.equal(d.state.slots[slot], null);
    assert.equal(d.stars(), d.status === 'won' ? 1 : 0);
  }
});
