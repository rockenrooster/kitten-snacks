// The Playroom's simulation (src/game/playroom.ts; docs/12_PLAYROOM.md). Owner, 2026-11-28: "play with as many kittens
// as we want and feed them snacks and other cute and adorable things".
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { BALL_MOUSE, BALL_YARN, BOWL_R, Room, TUMMY } from '../src/game/playroom.ts';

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
      // (in the air over it does not count: hopping off a snack that landed on it, or over the others to the nap pile)
      if (c >= 0 && r.grid[c] && p.act !== 'held' && p.act !== 'enter' && p.act !== 'leave' && p.act !== 'inbasket' && p.act !== 'hopin' && p.act !== 'hopout' && p.act !== 'hopoff' && p.act !== 'naphop') inside++;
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
});

// Owner, 2026-11-28: "they have a hard time eating a full snack, they get stuck eating a few pieces at the end I never
// finish"; "some of them also get stuck in the eating animation and never finish". The game's size (kh 0.75).
test('12 kittens finish every tray snack, the last pieces too; nobody is stuck on a block; one kitten alone finishes a donut', () => {
  const tray = ['Jam heart cookie', 'Pink donut', 'Cupcake', 'Chocolate chip cookie', 'Strawberry', 'Cherries', 'Cream puff', 'Kitten cookie', 'Birthday cake'];
  for (const [n, names, limit] of [[12, tray, 45], [1, ['Pink donut'], 90]] as [number, string[], number][]) {
    for (const name of names) {
      const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 4 });
      r.setCount(n, true);
      run(r, 3, false);
      assert.ok(r.dropSnack(food(name).rows, food(name).materials, 0, -2));
      const total = r.grid.filter(Boolean).length;
      let tail = -1;
      let longest = 0;
      const on = new Map<number, [string, number]>();
      let sec = 0;
      for (; r.snacks.size && sec < limit; sec += 1 / 60) {
        r.update(1 / 60);
        r.events.length = 0;
        if (tail < 0 && r.grid.filter(Boolean).length <= Math.max(3, total * 0.05)) tail = sec;
        for (const p of r.kittens) {
          // one block: going for it and eating it
          const key = p.act === 'eat' || p.act === 'seek' ? `${p.act}${p.block}` : '';
          const was = on.get(p.id);
          if (!key) on.delete(p.id);
          else if (!was || was[0] !== key) on.set(p.id, [key, r.time]);
          else longest = Math.max(longest, r.time - was[1]);
        }
      }
      assert.equal(r.snacks.size, 0, `${n} kitten(s): ${name} is not finished in ${limit} s`);
      assert.ok(sec - tail < 6, `${name}: the last few pieces took ${(sec - tail).toFixed(1)} s`);
      assert.ok(longest < 8, `${name}: a kitten was on one block for ${longest.toFixed(1)} s`);
      if (n === 12 && name === 'Birthday cake') assert.ok(r.kittens.some((p) => p.tummy >= TUMMY - 2), 'nobody got a round belly');
    }
  }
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

// Owner, 2026-11-28: "the kittens were clipping through each other ... the getting to the nap pile is the problem".
test('nap: on the way to the pile kittens never pass through each other (a blocked one hops over), and each lies in its own spot', () => {
  for (const n of [12, 40]) {
    const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 3 });
    r.setCount(n, true);
    run(r, 2, false);
    r.nap(true);
    let through = 0;
    for (let i = 0; i < 60 * 20; i++) {
      r.update(1 / 60);
      r.events.length = 0;
      const ks = r.kittens;
      for (let a = 0; a < ks.length; a++) {
        for (let b = a + 1; b < ks.length; b++) {
          const p = ks[a];
          const q = ks[b];
          if (p.act === 'napgo' && q.act === 'napgo' && Math.hypot(p.x - q.x, p.z - q.z) < 0.35 * r.kh) through++;
        }
      }
    }
    assert.ok(through <= 5, `${n} kittens: ${through} frames of two walkers in each other`);
    assert.equal(r.kittens.filter((p) => p.act === 'nap').length, n, `${n} kittens: not all in the pile after 20 s`);
    // each in its own spot (a blocked one hops over the others to get there)
    assert.equal(r.kittens.filter((p) => p.spot < 0 || Math.hypot(p.x - p.tx, p.z - p.tz) > 0.15 * r.kh).length, 0, `${n} kittens: some not at their own spot`);
  }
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

test('wind-up mouse: off in a zigzag, chased and batted (a squeak), runs down and stops, wound again toward a tap; the yarn takes its place', () => {
  const r = room(30, 4);
  run(r, 2, false);
  r.rollBall(0, -2, BALL_MOUSE);
  const m = r.ball!;
  assert.equal(m.kind, BALL_MOUSE);
  assert.ok(r.events.some((e) => e.type === 'wind'));
  let path = 0;
  let turns = 0;
  let bats = 0;
  let squeaks = 0;
  let head = m.head;
  let px = m.x;
  let pz = m.z;
  for (let i = 0; i < 60 * 8; i++) {
    r.update(1 / 60);
    path += Math.hypot(m.x - px, m.z - pz);
    px = m.x;
    pz = m.z;
    if (Math.abs(m.head - head) > 0.3) turns++;
    head = m.head;
    for (const e of r.events) {
      if (e.type === 'bat') bats++;
      if (e.type === 'sound' && e.id === 'sfx.mouse.squeak') squeaks++;
    }
    r.events.length = 0;
    assert.ok(m.x >= r.minX && m.x <= r.maxX && m.z >= r.minZ && m.z <= r.maxZ, 'off the cloth');
  }
  assert.ok(path > 8, `it hardly ran (${path.toFixed(1)})`);
  assert.ok(turns >= 4, `no zigzag (${turns} turns)`);
  assert.ok(bats > 0 && squeaks > 0, `bats ${bats}, squeaks ${squeaks}`);
  // run down (everyone napping, nobody bats it): it stops
  r.nap(true);
  run(r, 6, false);
  assert.equal(m.wind, 0);
  assert.ok(Math.hypot(m.vx, m.vz) < 0.05, 'it should stop once it has run down');
  // wound again: off toward the tap
  r.rollBall(m.x + 3, m.z, BALL_MOUSE);
  assert.ok(Math.abs(m.head) < 0.01 && m.wind > 8);
  // the yarn takes its place
  r.rollBall(0, -2);
  assert.equal(r.ball!.kind, BALL_YARN);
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

test('dress-up and names: on, off again, a drag only puts on, a sleeper stays asleep, and the wardrobe and names come back from the save', () => {
  const r = room(12, 3);
  run(r, 2, false);
  const [a, b, c] = r.kittens;
  assert.ok(r.dress(a, 1, 2));
  assert.equal(a.dress, 1);
  assert.equal(a.act, 'hop');
  assert.ok(r.events.some((e) => e.type === 'dress' && e.kind === 1));
  r.dress(a, 1, 2);
  assert.equal(a.dress, 0, 'the same kind again takes it off');
  r.dress(b, 3, 4, true);
  assert.equal(r.dress(b, 3, 5, true), false, 'a drag does not take it off');
  assert.equal(b.dress, 3);
  c.act = 'sleep';
  r.dress(c, 4, 0);
  assert.equal(c.act, 'sleep');
  assert.equal(c.dress, 4);
  const saved = r.wardrobe();
  const r2 = room(12, 3);
  r2.dressFrom(saved);
  assert.deepEqual(r2.kittens.map((p) => [p.dress, p.tint]), r.kittens.map((p) => [p.dress, p.tint]));
  // names: given, saved, back from the save (at most twelve letters)
  r.rename(b, 'Mochi');
  r.rename(c, 'Snickerdoodlepuff');
  assert.equal(b.name, 'Mochi');
  assert.equal(c.name.length, 12);
  r2.namesFrom(r.naming());
  assert.deepEqual(r2.kittens.map((p) => p.name), r.kittens.map((p) => p.name));
});

// Owner, 2026-11-28: "make sure that the name tags stay even after adding and removing kittens they should pull from
// the same pool of 300 kittens. They should not be randomly generated after the first initial load".
test('the pool: kittens taken away and brought back are the same kittens (colour, outfit, name), and the save keeps them', () => {
  const r = room(8, 2);
  run(r, 2, false);
  const k = r.kittens.find((p) => p.slot === 6)!;
  r.rename(k, 'Mochi');
  r.dress(k, 3, 2);
  const look = (p: { slot: number; color: number; dress: number; tint: number; name: string }) => [p.slot, p.color, p.dress, p.tint, p.name];
  const before = look(k);
  // fewer: the highest of the pool trot off and are gone; the named one too, its name and outfit kept
  r.setCount(4);
  assert.deepEqual(r.kittens.filter((p) => p.act === 'leave').map((p) => p.slot).sort(), [4, 5, 6, 7]);
  run(r, 10, false);
  assert.ok(!r.kittens.some((p) => p.slot === 6), 'still in the room');
  const names = r.naming();
  const dress = r.wardrobe();
  assert.equal(names[6], 'Mochi');
  assert.equal(dress[6], 3 * 8 + 2);
  // more: the same kitten comes back
  r.setCount(8);
  assert.deepEqual(look(r.kittens.find((p) => p.slot === 6)!), before);
  // never rolled again: another room (another day) has the same kitten in the same colour, its name and outfit from the save
  const r2 = room(8, 99);
  r2.namesFrom(names);
  r2.dressFrom(dress);
  assert.deepEqual(look(r2.kittens.find((p) => p.slot === 6)!), before);
  // one trotting off turns back when the count goes up again; every kitten of the pool is in the room once at most
  r.setCount(5);
  const leaving = r.kittens.filter((p) => p.act === 'leave').map((p) => p.slot);
  r.setCount(8);
  assert.ok(leaving.length === 3 && leaving.every((s) => r.kittens.some((p) => p.slot === s && p.act !== 'leave')), 'they did not turn back');
  run(r, 6, false);
  assert.equal(r.count, 8);
  assert.equal(new Set(r.kittens.map((p) => p.slot)).size, r.kittens.length);
});

test('treats: a handful scattered round a tap, single nibbles, gone in seconds', () => {
  const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 8 });
  r.setCount(12, true);
  run(r, 2, false);
  assert.ok(r.scatterTreats(0, -2));
  const n = r.grid.filter(Boolean).length;
  assert.ok(n >= 6 && n <= 12, `${n} treats`);
  run(r, 15, false);
  assert.equal(r.snacks.size, 0, 'treats left after 15 s');
});

test('baskets: kittens hop in and snooze, nobody walks through one, a tap takes it away and they hop out', () => {
  const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 6 });
  r.setCount(12, true);
  run(r, 2, false);
  assert.equal(r.toggleBasket(0, -2), 'placed');
  assert.equal(r.baskets.length, 1);
  const b = r.baskets[0];
  let most = 0;
  for (let s = 0; s < 40; s++) {
    const a = run(r, 1);
    assert.equal(a.inside, 0, 'a kitten walked into the basket');
    const inIt = r.kittens.filter((p) => p.act === 'inbasket');
    most = Math.max(most, inIt.length);
    for (const p of inIt) assert.ok(Math.hypot(p.x - b.x, p.z - b.z) < 0.6 && p.y > 0.2, 'a kitten in the basket is not on a seat');
  }
  assert.ok(most >= 2, `only ${most} kittens hopped in`);
  assert.ok(new Set(b.seats.filter((s) => s >= 0)).size === b.seats.filter((s) => s >= 0).length, 'two kittens in one seat');
  // no basket on a snack
  assert.ok(r.dropSnack(food('Pink donut').rows, food('Pink donut').materials, -3, 1));
  assert.equal(r.toggleBasket(-3, 1), false);
  // tapped again: it goes, and everyone in it hops out
  assert.equal(r.toggleBasket(b.x, b.z), 'removed');
  run(r, 1, false);
  assert.equal(r.kittens.filter((p) => p.act === 'inbasket' || p.act === 'hopin').length, 0);
  assert.equal(r.grid.filter((g) => g === '#').length, 0);
});

test('milk bowl: kittens trot over and lap at it, the milk goes down, an empty bowl fills again, a full one goes', () => {
  const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 12 });
  r.setCount(12, true);
  run(r, 2, false);
  assert.equal(r.toggleBowl(0, -2), 'placed');
  const b = r.bowls[0];
  let most = 0;
  for (let s = 0; s < 40; s++) {
    const a = run(r, 1);
    assert.equal(a.inside, 0, 'a kitten walked into the bowl');
    most = Math.max(most, r.kittens.filter((p) => p.act === 'drink').length);
    for (const p of r.kittens) if (p.act === 'drink') assert.ok(Math.hypot(p.x - b.x, p.z - b.z) < 0.9, 'a drinker away from the bowl');
  }
  assert.ok(most >= 2, `only ${most} drank at once`);
  assert.ok(b.milk < 1, 'no milk went');
  b.milk = 0;
  assert.equal(r.toggleBowl(b.x, b.z), 'refilled');
  assert.equal(b.milk, 1);
  assert.equal(r.toggleBowl(b.x, b.z), 'removed');
  run(r, 1, false);
  assert.equal(r.kittens.filter((p) => p.act === 'drink' || p.act === 'tomilk').length, 0);
});

// Owner, 2026-11-28: "make sure collisions in overlaps are still good". A crowd round the toys at the game's size: the
// chasers come at the ball from their own sides (and only a handful at once), runners steer round the kittens ahead,
// walkers go round a milk bowl outside the ones drinking, and nobody else loiters in the drinkers' ring.
test('collisions: 60 kittens round the yarn, the mouse, a basket and a milk bowl never run through each other', () => {
  const kh = 0.75;
  const r = new Room({ cz: -2, cell: 0.275, kh, cap: 300, seed: 3 });
  r.setCount(60, true);
  run(r, 2, false);
  r.rollBall(1, -1);
  r.toggleBasket(2.5, 1.2);
  r.toggleBowl(-2.5, 1);
  const air = new Set(['hopoff', 'naphop', 'hopin', 'hopout', 'inbasket', 'held', 'drop', 'leave', 'enter']);
  let headOn = 0;
  let ring = 0;
  let frames = 0;
  for (let i = 0; i < 60 * 30; i++) {
    if (i === 60 * 10) r.rollBall(-1, 0, BALL_MOUSE);
    r.update(1 / 60);
    r.events.length = 0;
    frames++;
    const ks = r.kittens.filter((p) => !p.gone && !air.has(p.act));
    for (let a = 0; a < ks.length; a++) {
      const p = ks[a];
      if (p.act !== 'drink' && p.act !== 'tomilk' && r.bowls.some((w) => Math.hypot(p.x - w.x, p.z - w.z) < BOWL_R + 0.34 * kh)) ring++;
      for (let b = a + 1; b < ks.length; b++) {
        const q = ks[b];
        if (p.partner === q.id || q.partner === p.id) continue;
        if (Math.hypot(p.x - q.x, p.z - q.z) < 0.3 * kh) headOn++;
      }
    }
  }
  assert.ok(headOn / frames < 0.05, `${(headOn / frames).toFixed(3)} pairs head-on a frame`);
  assert.ok(ring / frames < 0.05, `${ring} kitten-frames loitering where the others drink`);
});

test('no kissing: cuddlers sit side by side leaning in, bonkers meet forehead to forehead, nobody stands nose to nose', () => {
  // owner, 2026-12-06: "they seem to often get into very close face to face positions (clipping into each other
  // slightly) and it kind of looks like they are making out". Two face each other when each heads within 60 degrees of
  // the other; their big heads (middles 0.14 kh in front of them) are in each other closer than 0.62 kh.
  const kh = 0.75;
  const r = new Room({ cz: -2, cell: 0.275, kh, cap: 300, seed: 4 });
  r.setCount(16, true);
  const head = (p: { x: number; z: number; yaw: number }) => [p.x + Math.sin(p.yaw) * 0.14 * kh, p.z + Math.cos(p.yaw) * 0.14 * kh];
  const streak = new Map<number, number>();
  let lingering = 0;
  let cuddles = 0;
  let bonks = 0;
  for (let i = 0; i < 90 * 60; i++) {
    r.update(1 / 60);
    if (r.events.some((e) => e.type === 'bonk')) bonks++;
    r.events.length = 0;
    const ks = r.kittens.filter((p) => !p.gone && p.y === 0 && p.act !== 'nap' && p.act !== 'enter' && p.act !== 'leave');
    const now = new Set<number>();
    for (let a = 0; a < ks.length; a++) {
      const p = ks[a];
      const q = r.kittens.find((o) => o.id === p.partner);
      if ((p.clip === 'cuddle' || p.clip === 'cuddle_l') && q && q.partner === p.id && r.time - p.clipAt > 0.6 && p.id < q.id) {
        // side by side facing the same way, each leaning toward the other
        cuddles++;
        assert.ok(Math.cos(p.yaw - q.yaw) > 0.8, 'two cuddling kittens face different ways');
        const left = (o: typeof p, f: typeof p) => Math.cos(o.yaw) * (f.x - o.x) - Math.sin(o.yaw) * (f.z - o.z) > 0;
        assert.equal(p.clip === 'cuddle_l', left(p, q), 'a cuddler leans away from its friend');
        assert.equal(q.clip === 'cuddle_l', left(q, p), 'a cuddler leans away from its friend');
      }
      for (let b = a + 1; b < ks.length; b++) {
        const o = ks[b];
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (d > 1.2 * kh) continue;
        const ux = (o.x - p.x) / d;
        const uz = (o.z - p.z) / d;
        const facing = Math.sin(p.yaw) * ux + Math.cos(p.yaw) * uz > 0.5 && -(Math.sin(o.yaw) * ux + Math.cos(o.yaw) * uz) > 0.5;
        const [ax, az] = head(p);
        const [bx, bz] = head(o);
        if (!facing || Math.hypot(bx - ax, bz - az) >= 0.62 * kh) continue;
        const key = Math.min(p.id, o.id) * 4096 + Math.max(p.id, o.id);
        now.add(key);
        const k = (streak.get(key) ?? 0) + 1;
        streak.set(key, k);
        // a quarter of a second and longer: standing nose to nose
        if (k > 15) lingering++;
      }
    }
    for (const key of streak.keys()) if (!now.has(key)) streak.delete(key);
  }
  assert.ok(cuddles > 0 && bonks > 0, `${cuddles} cuddle frames, ${bonks} bonks: nothing to look at`);
  assert.ok(lingering < 20, `${lingering} pair-frames nose to nose for over a quarter of a second`);
});

test('baskets and bowls come back from the save where they were, in their colours, without a landing', () => {
  const r = room(6);
  r.toggleBasket(-3, 2);
  r.toggleBasket(3, 2);
  r.toggleBowl(0, -3);
  assert.equal(r.toggleBasket(-3, 2), 'removed');
  r.toggleBasket(-3, -2);
  const saved = JSON.parse(JSON.stringify(r.things()));
  const r2 = room(6);
  r2.thingsFrom(saved);
  const look = (x: Room) => [x.baskets.map((b) => [b.x, b.z, b.color]), x.bowls.map((w) => [w.x, w.z, w.color])];
  assert.deepEqual(look(r2), look(r));
  assert.equal(r2.events.filter((e) => e.type === 'basket' || e.type === 'bowl').length, 0);
  assert.ok(r2.baskets.every((b) => b.at < 0));
  assert.equal(r2.toggleBasket(0, 3), 'placed', 'a new one after them');
  assert.notEqual(r2.baskets[2].id, r2.baskets[1].id);
  r2.thingsFrom({ baskets: [1, 'x', 3], bowls: 'nope' });
  r2.thingsFrom(null);
});

// docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 3: two new toys.
test('cardboard box: kittens hop in and sit low (heads over the walls), and now and then one pounces out at a kitten going by', () => {
  const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 6 });
  r.setCount(14, true);
  run(r, 2, false);
  assert.equal(r.toggleBasket(0, -2, true), 'placed');
  const b = r.baskets[0];
  assert.ok(b.box && b.seats.length === 4, 'not a box of four');
  let most = 0;
  let pounces = 0;
  const was = new Map<number, string>();
  for (let s = 0; s < 90; s++) {
    for (let i = 0; i < 60; i++) {
      r.update(1 / 60);
      r.events.length = 0;
      for (const p of r.kittens) {
        if (p.act === 'hopout' && p.clip === 'pounce' && was.get(p.id) === 'inbasket') pounces++;
        was.set(p.id, p.act);
      }
    }
    const inIt = r.kittens.filter((p) => p.act === 'inbasket');
    most = Math.max(most, inIt.length);
    for (const p of inIt) assert.ok(Math.abs(p.x - b.x) < 0.5 && Math.abs(p.z - b.z) < 0.5 && p.y < 0.1, 'a kitten in the box is not sitting low on a seat');
  }
  assert.ok(most >= 2, `only ${most} kittens hopped in`);
  assert.ok(pounces >= 1, 'nobody pounced out of the box');
  const r2 = room(4);
  r2.thingsFrom(JSON.parse(JSON.stringify(r.things())));
  assert.ok(r2.baskets.length === 1 && r2.baskets[0].box, 'the box did not come back from the save as a box');
});

test('music box: put down it plays and kittens near by come to listen; it runs down by itself, a tap winds it, a tap while it plays puts it away, a tap elsewhere puts it there', () => {
  const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 9 });
  r.setCount(16, true);
  run(r, 2, false);
  assert.equal(r.toggleMusic(0, -2), 'placed');
  assert.ok(r.musicOn, 'put down, it does not play');
  let most = 0;
  for (let s = 0; s < 10; s++) {
    const a = run(r, 1);
    assert.equal(a.inside, 0, 'a kitten stood in the music box');
    const ls = r.kittens.filter((p) => p.act === 'listen');
    most = Math.max(most, ls.length);
    for (const p of ls) assert.ok(Math.hypot(p.x, p.z + 2) < 4.6, 'a listener far from the music box');
  }
  assert.ok(most >= 3, `only ${most} came to listen`);
  run(r, 6, false);
  assert.ok(!r.musicOn, 'still playing after its lullaby');
  assert.equal(r.toggleMusic(0, -2), 'on');
  // owner, 2026-11-29: "I can't seem to get rid of the music box"
  assert.equal(r.toggleMusic(0, -2), 'removed');
  assert.equal(r.music, null, 'it was not put away');
  assert.ok(!r.musicOn, 'put away, it still plays');
  assert.ok(r.events.some((e) => e.type === 'music' && e.what === 'removed'), 'no event for putting it away');
  run(r, 2, false);
  assert.ok(!r.kittens.some((p) => p.act === 'listen'), 'still listening to a music box put away');
  assert.equal(r.toggleMusic(3, 1), 'placed');
  assert.ok(Math.abs(r.music!.x - 3) < 0.01, 'it did not move');
  // review: a basket never goes down over the music box or a milk bowl (taking it away would clear their cells)
  assert.equal(r.toggleBasket(3.4, 1), false, 'a basket over the music box');
  assert.equal(r.toggleBowl(-3, 1), 'placed');
  assert.equal(r.toggleBasket(-2.6, 1.2, true), false, 'a box over a milk bowl');
  const r2 = room(4);
  r2.thingsFrom(JSON.parse(JSON.stringify(r.things())));
  assert.ok(r2.music && Math.abs(r2.music.x - r.music!.x) < 0.01 && !r2.musicOn, 'not back from the save, silent');
  assert.equal(r2.events.filter((e) => e.type === 'music').length, 0, 'a landing on load');
});

// docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 4.
test('favourite snacks: each kitten loves one (fixed by its place in the pool); at it, a happy dance, once', () => {
  const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 3, favourites: 22 });
  r.setCount(8, true);
  run(r, 2, false);
  const p = r.kittens[0];
  const fav = r.favourite(p);
  assert.ok(fav >= 0 && fav < 22, 'no favourite');
  const f = food('Pink donut');
  assert.ok(r.dropSnack(f.rows, f.materials, 0, -2, fav));
  let favs = 0;
  const dancers = new Set<number>();
  for (let i = 0; i < 60 * 30; i++) {
    r.update(1 / 60);
    for (const e of r.events) if (e.type === 'fav') favs++;
    r.events.length = 0;
    for (const q of r.kittens) if (q.act === 'eat' && q.clip === 'hop_joy') dancers.add(q.id);
  }
  assert.ok(favs >= 1, 'nobody danced at its favourite');
  for (const id of dancers) assert.equal(r.favourite(r.kittens.find((k) => k.id === id)!), fav, 'a kitten danced at a snack it does not love');
  assert.equal(favs, dancers.size, 'a kitten danced more than once at one snack');
  assert.equal(new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300 }).favourite(p), -1, 'a favourite without the list');
});

test('300 kittens step in under 3 ms on average (the phone draws them; this is the thinking)', () => {
  const r = room(300);
  r.dropSnack(food('Birthday cake').rows, food('Birthday cake').materials, 0, -2);
  const a = run(r, 10, false);
  assert.ok(a.ms < 3, `${a.ms.toFixed(2)} ms a step`);
});
