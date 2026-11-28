// The Playroom's simulation (src/game/playroom.ts; docs/12_PLAYROOM.md). Owner, 2026-11-28: "play with as many kittens
// as we want and feed them snacks and other cute and adorable things".
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { Room, TUMMY } from '../src/game/playroom.ts';

const L = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));
const levels: { name: string; rows: string[]; materials: Record<string, string> }[] = Array.isArray(L) ? L : L.levels;
const food = (name: string) => levels.find((l) => l.name === name)!;
const room = (n: number, seed = 5) => {
  const r = new Room({ cz: -2, cell: 0.275, kh: 0.5, cap: 300, seed });
  r.setCount(n, true);
  return r;
};

/** Steps the room for `sec` at 60 a second, checking every frame; returns the frames' numbers. */
function run(r: Room, sec: number, check = true): { inside: number; overlaps: number; frames: number; ms: number } {
  let inside = 0;
  let overlaps = 0;
  let frames = 0;
  const t0 = performance.now();
  for (let i = 0; i < sec * 60; i++) {
    r.update(1 / 60);
    r.events.length = 0;
    frames++;
    if (!check) continue;
    const ks = r.kittens;
    for (const p of ks) {
      const c = r.cellAt(p.x, p.z);
      if (c >= 0 && r.grid[c] && p.act !== 'held' && p.act !== 'enter' && p.act !== 'leave') inside++;
    }
    for (let a = 0; a < ks.length; a++) {
      for (let b = a + 1; b < ks.length; b++) {
        const p = ks[a];
        const q = ks[b];
        if (p.partner === q.id || q.partner === p.id || (p.act === 'nap' && q.act === 'nap')) continue;
        if (Math.abs(p.x - q.x) < 0.25 && Math.abs(p.z - q.z) < 0.25 && Math.hypot(p.x - q.x, p.z - q.z) < 0.5 * r.kh) overlaps++;
      }
    }
  }
  return { inside, overlaps, frames, ms: (performance.now() - t0) / frames };
}

test('300 kittens eat a donut and a birthday cake down to the crumbs; nobody stands in the food or in another kitten', () => {
  const r = room(300);
  run(r, 3, false);
  assert.ok(r.dropSnack(food('Pink donut').rows, food('Pink donut').materials, 0, -2));
  const a = run(r, 40);
  assert.equal(r.snacks.size, 0, 'the donut is not finished in 40 s');
  assert.equal(r.grid.filter(Boolean).length, 0);
  assert.ok(r.dropSnack(food('Birthday cake').rows, food('Birthday cake').materials, 1, -3));
  const b = run(r, 60);
  assert.equal(r.snacks.size, 0, 'the cake is not finished in 60 s');
  assert.equal(a.inside + b.inside, 0, 'a kitten stood inside a block');
  const per = (a.overlaps + b.overlaps) / (a.frames + b.frames);
  assert.ok(per < 3, `${per.toFixed(1)} pairs of kittens on top of each other a frame`);
  assert.ok(r.kittens.some((p) => p.tummy >= TUMMY - 2), 'nobody got a round belly');
});

test('nap: everyone curls up in one pile, off the snacks; a second press wakes them', () => {
  const r = room(120);
  r.dropSnack(food('Pink donut').rows, food('Pink donut').materials, 0, -2);
  r.nap(true);
  const a = run(r, 20);
  assert.ok(r.kittens.filter((p) => p.act === 'nap').length >= 118, 'not everyone is in the pile');
  assert.equal(a.inside, 0);
  r.nap(false);
  run(r, 4, false);
  assert.equal(r.kittens.filter((p) => p.act === 'nap' || p.act === 'napgo').length, 0);
});

test('the count follows the buttons; new kittens run in, the ones taken away trot off', () => {
  const r = room(12);
  r.setCount(40);
  run(r, 10, false);
  assert.equal(r.kittens.length, 40);
  assert.ok(r.kittens.every((p) => p.act !== 'enter'), 'a kitten is still on its way in after 10 s');
  r.setCount(5);
  assert.equal(r.count, 5);
  run(r, 12, false);
  assert.equal(r.kittens.length, 5);
  r.setCount(1000);
  assert.equal(r.count, 300, 'the cap');
});

test('touch: a pet purrs and draws the others, a stroke trails hearts, a call brings kittens, the ball and the wand are chased', () => {
  const r = room(60, 9);
  run(r, 2, false);
  const p = r.kittens[0];
  r.pet(p);
  assert.equal(p.act, 'pet');
  assert.ok(r.events.some((e) => e.type === 'heart'));
  assert.ok(r.events.some((e) => e.type === 'sound' && e.id === 'vox.purr'));
  r.events.length = 0;
  r.stroke(p.x, p.z);
  r.update(1 / 60);
  r.call(0, -2);
  run(r, 3, false);
  assert.ok(r.kittens.some((k) => k.act === 'want'), 'nobody came when called');
  r.rollBall(0, -2);
  r.rollBall(2, -2);
  let bats = 0;
  for (let i = 0; i < 60 * 12; i++) {
    r.update(1 / 60);
    for (const e of r.events) if (e.type === 'bat') bats++;
    r.events.length = 0;
  }
  assert.ok(bats > 0, 'nobody batted the ball');
  r.setWand(-2, -1);
  run(r, 2, false);
  assert.ok(r.kittens.filter((k) => k.act === 'wand').length >= 5, 'nobody chased the wand');
  r.endWand();
  run(r, 2, false);
  assert.equal(r.kittens.filter((k) => k.act === 'wand').length, 0);
});

test('bubbles: they float and sink, kittens hop to pop the ones in reach, and every bubble pops in the end', () => {
  const r = room(40, 11);
  run(r, 2, false);
  for (let k = 0; k < 4; k++) r.blowBubbles(-2 + k * 1.3, -2);
  const blown = r.bubbles.length;
  assert.ok(blown >= 12, `${blown} bubbles`);
  let batted = 0;
  let popped = 0;
  for (let i = 0; i < 60 * 14; i++) {
    r.update(1 / 60);
    for (const e of r.events) {
      if (e.type !== 'bubble') continue;
      popped++;
      if (e.batted) batted++;
    }
    r.events.length = 0;
    for (const b of r.bubbles) assert.ok(b.y > 0 && b.y < 3, `a bubble at height ${b.y.toFixed(2)}`);
  }
  assert.equal(r.bubbles.length, 0, 'bubbles left after 14 s');
  assert.equal(popped, blown);
  assert.ok(batted >= 3, `kittens popped only ${batted}`);
});

test('300 kittens step in under 3 ms on average (the phone draws them; this is the thinking)', () => {
  const r = room(300);
  r.dropSnack(food('Birthday cake').rows, food('Birthday cake').materials, 0, -2);
  const a = run(r, 10, false);
  assert.ok(a.ms < 3, `${a.ms.toFixed(2)} ms a step`);
});
