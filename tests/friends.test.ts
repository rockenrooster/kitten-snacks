// The friends and what pays for them (docs/02_GAME_DESIGN.md section 16; the review of 2026-12-22: boosters were full by
// level 36, all pictures found by level 199, and 279 of 300 boosters thrown away).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { FRIENDS, PATTERN } from '../src/assets/friends.ts';
import { newGoals, winDaily } from '../src/game/collection.ts';
import { Controller } from '../src/game/controller.ts';
import { FRIEND_AT, LAST_FRIEND, atTheDoor, friendsIn, letIn, nextFriend, treatsEver } from '../src/game/friends.ts';
import type { LevelData } from '../src/game/levels.ts';
import { addTreats, freshSave, introduce, lessonOf, recordWin } from '../src/game/save.ts';
import { TUNING } from '../src/game/tuning.ts';

const LEVELS: LevelData[] = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));

/** A player who wins every level first try with `stars` stars, and a daily treat every `perDay` levels. */
function campaign(stars: number, perDay: number) {
  const s = freshSave();
  const at: number[] = [];
  let day = 0, spilled = 0;
  for (let n = 1; n <= 500; n++) {
    introduce(s, n);
    spilled += recordWin(s, n, stars, 0, 500, true).extra;
    for (const _ of newGoals(s, Math.ceil(n / 20))) spilled += addTreats(s, 2).extra;
    if (n % perDay === 0 && winDaily(s, ++day)) spilled += addTreats(s, 3).extra;
    for (const k of atTheDoor(s)) {
      assert.ok(letIn(s, k));
      at.push(n);
    }
  }
  return { s, at, spilled };
}

test('friends: something to earn from the first levels to the last, whether a player gets three stars or two', () => {
  const three = campaign(3, 10);
  assert.equal(three.at.length, FRIENDS.length, `${three.at.length} friends came: ${three.at}`);
  assert.ok(three.at[0] <= 5, `the first friend comes at level ${three.at[0]}`);
  assert.equal(three.at[LAST_FRIEND], 500, 'the last one comes for the last level');
  assert.ok(three.at[LAST_FRIEND - 1] >= 440, `the one before it comes at level ${three.at[LAST_FRIEND - 1]}`);
  let gap = 0;
  for (let i = 1; i < three.at.length; i++) gap = Math.max(gap, three.at[i] - three.at[i - 1]);
  assert.ok(gap <= 30, `${gap} levels without a new friend: ${three.at}`);
  const two = campaign(2, 5);
  assert.ok(two.at.length >= 20, `with two stars only ${two.at.length} friends come: ${two.at}`);
  assert.deepEqual(friendsIn(three.s).length, FRIENDS.length);
  assert.equal(nextFriend(three.s), null);
});

test('nothing the jar pays is thrown away: a full booster lets the next have its turn, then friends come sooner', () => {
  const s = freshSave();
  s.boosters = { rewind: TUNING.boosterMax, cushion: TUNING.boosterMax - 1, whistle: TUNING.boosterMax };
  const a = addTreats(s, TUNING.jarSize);
  assert.deepEqual(a.payouts, ['cushion'], 'the one with room gets it');
  assert.equal(a.extra, 0);
  const before = treatsEver(s);
  const b = addTreats(s, TUNING.jarSize);
  assert.deepEqual(b.payouts, []);
  assert.equal(b.extra, TUNING.jarExtra);
  assert.equal(treatsEver(s), before + TUNING.jarSize + TUNING.jarExtra);
  for (const v of Object.values(s.boosters)) assert.equal(v, TUNING.boosterMax);
});

test('a save from before the friends counts its stars and goals; its friends wait at the door together', () => {
  const s = freshSave();
  for (let n = 1; n <= 40; n++) s.levels[`L${String(n).padStart(3, '0')}`] = { stars: 3, peak: 0, clears: 1 };
  s.flags['goal.1.0'] = true;
  assert.equal(treatsEver(s), 122);
  assert.deepEqual(atTheDoor(s), FRIEND_AT.map((v, k) => (v <= 122 ? k : -1)).filter((k) => k >= 0));
  assert.ok(atTheDoor(s).length >= 3);
  // the next win adds to that count, it does not start from nothing
  recordWin(s, 41, 3, 0, 500);
  assert.equal(treatsEver(s), 125);
  const nf = nextFriend(s)!;
  assert.ok(nf.have >= 0 && nf.have < nf.need);
});

test('every friend is a different one: name, look, and a pattern the coat painter knows', () => {
  assert.equal(new Set(FRIENDS.map((f) => f.name)).size, FRIENDS.length);
  assert.equal(new Set(FRIENDS.map((f) => `${f.fur},${f.mark},${f.pattern}`)).size, FRIENDS.length);
  for (const f of FRIENDS) {
    assert.ok((Object.values(PATTERN) as number[]).includes(f.pattern), f.name);
    assert.ok(f.name.length <= 12, `${f.name}: the name tag holds twelve letters`);
    assert.ok(f.line.length <= 48, `${f.name}: its line is too long for the card`);
  }
  assert.equal(new Set(FRIENDS.map((f) => f.mood)).size, 5, 'all five ways are there');
});

test('a booster lesson costs no star the first time; anything after it does', () => {
  const s = freshSave();
  assert.equal(lessonOf(s, 4), null);
  assert.equal(lessonOf(s, 5), 'rewind');
  assert.equal(lessonOf(s, 8), 'cushion');
  assert.equal(lessonOf(s, 11), 'whistle');
  const lv = LEVELS[4];
  const play = (rewinds: number) => {
    const c = new Controller(lv, { lesson: 'rewind' });
    for (let k = 0; k < rewinds; k++) {
      c.tap(lv.solution[0]);
      c.rewind();
    }
    for (const lane of lv.solution) c.tap(lane);
    assert.equal(c.status, 'won');
    return c;
  };
  assert.equal(play(1).stars(), 3, 'the lesson itself');
  assert.equal(play(1).boostersUsed, 0, 'and the level still counts as won without boosters');
  assert.equal(play(2).stars(), 1, 'a second one is a booster like any other');
  recordWin(s, 5, 3, 0, 500);
  assert.equal(lessonOf(s, 5), null, 'won: the lesson is over');
});

test('a daily treat finished after midnight counts for the day it was begun, and the new day has its own', () => {
  const s = freshSave();
  assert.ok(winDaily(s, 9));
  // begun on day 10, won after midnight: main.ts hands in the day it was begun
  assert.ok(winDaily(s, 10));
  assert.deepEqual(s.daily, { last: 10, streak: 2 });
  assert.ok(winDaily(s, 11), "the new day's treat");
  assert.deepEqual(s.daily, { last: 11, streak: 3 });
  assert.ok(!winDaily(s, 10), 'an older one never counts back');
});
