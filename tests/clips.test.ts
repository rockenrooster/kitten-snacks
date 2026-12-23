// Every clip the game asks for exists (review, 2026-12-22: the Playroom asked for five the kittens did not have, and they
// stood there in the first frame of `idle` instead), and every change from one way to be into another is joined.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { KITTEN_CLIPS, type Pose, newPose, resetPose, stanceOf, transitionClip } from '../src/assets/art/kittenClips.ts';
import { FRIENDS } from '../src/assets/friends.ts';
import { BALL_MOUSE, POOL, Room } from '../src/game/playroom.ts';
import { poseAt, poseStep, poseTo, posed } from '../src/game/pose.ts';

const KITTEN = new Set<string>(KITTEN_CLIPS.map((c) => c.id));
const read = (f: string) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('every clip named in the game is one the kittens have', () => {
  const room = read('game/playroom.ts');
  const asked = new Set<string>();
  for (const m of room.matchAll(/(?:setAct|sit)\(\w+, (?:'\w+', )?([^;]*?), [^,;]+\);/g)) for (const s of m[1].matchAll(/'([a-z_]+)'/g)) asked.add(s[1]);
  for (const m of room.matchAll(/poseTo\(\w+, '([a-z_]+)'/g)) asked.add(m[1]);
  for (const m of room.matchAll(/const clip = ([^;]+);/g)) for (const s of m[1].matchAll(/'([a-z_]+)'/g)) asked.add(s[1]);
  const stage = read('game/stage.ts');
  for (const m of stage.matchAll(/(?:cs|s|c|a\.p|p)\.clipB? = ([^;]+);/g)) for (const s of m[1].matchAll(/'([a-z_]+)'/g)) asked.add(s[1]);
  for (const m of stage.matchAll(/\['([a-z_]+)', [\d.]+\]/g)) asked.add(m[1]);
  for (const m of stage.matchAll(/(?:chaseTo|poseTo)\([\w.]+, '([a-z_]+)'/g)) asked.add(m[1]);
  // (words in the same expressions that are no clips: moods of the game, Mama's own clips)
  const not = new Set(['jam', 'win', 'play', 'sleep', 'curious', 'hungry', 'sleepy', 'zoomy', 'cuddly', 'loaf_', 'look_down', 'run']);
  const mama = new Set([...read('assets/art/kittenClips.ts').split('Mama (')[1].matchAll(/id: '([a-z_0-9]+)'/g)].map((m) => m[1]));
  const lost = [...asked].filter((c) => !KITTEN.has(c) && !not.has(c) && !mama.has(c));
  assert.ok(asked.size > 25, `only ${asked.size} clips found in the source: the patterns above no longer fit it`);
  assert.deepEqual(lost, [], 'clips that do not exist');
});

test('four minutes in the Playroom with everything on the table: only clips that exist, and no change without its joint', () => {
  const L = JSON.parse(read('assets/levels/levels.json')) as { name: string; rows: string[]; materials: Record<string, string> }[];
  const food = L.find((l) => l.name === 'Pink donut')!;
  const seen = new Set<string>();
  const vias = new Set<string>();
  for (let seed = 1; seed <= 3; seed++) {
    const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed });
    r.setFriends([0, 1, 2, 3, 4, 5, 6]);
    r.setCount(20, true);
    const at = new Map<number, string>();
    for (let i = 0; i < 80 * 60; i++) {
      const t = i / 60;
      if (i === 60 * 3) r.dropSnack(food.rows, food.materials, 0, -2);
      if (i === 60 * 20) r.toggleBasket(2.5, 1.2);
      if (i === 60 * 22) r.toggleBasket(-2.6, -4.5, true);
      if (i === 60 * 24) r.toggleBowl(-2.5, 1);
      if (i === 60 * 26) r.rollBall(1, -1, BALL_MOUSE);
      if (i === 60 * 40) r.toggleMusic(2.5, -5);
      if (i % 600 === 300) { const k = r.kittens[(i / 60) % r.kittens.length | 0]; r.lift(k); }
      if (i % 600 === 360) for (const k of r.kittens) r.letGo(k);
      if (i % 420 === 200) r.pet(r.kittens[(i / 7) % r.kittens.length | 0]);
      if (i === 60 * 55) r.nap(true);
      if (i === 60 * 68) r.nap(false);
      r.update(1 / 60);
      r.events.length = 0;
      for (const p of r.kittens) {
        seen.add(p.clip);
        if (p.via) vias.add(p.via);
        // what is on screen now, and what was a frame ago: from asleep nobody is on its feet at once (but in the hand)
        const now = p.via || p.clip;
        const was = at.get(p.id);
        if (was === 'curl_sleep' && now !== was && p.act !== 'held' && stanceOf(now) !== 'air' && stanceOf(now) !== 'curl') assert.fail(`${t.toFixed(1)} s: ${was} > ${now} (${p.act})`);
        if (now === 'curl_sleep' && was && was !== now) assert.equal(was, 'snuggle', `${t.toFixed(1)} s: ${was} > curl_sleep (${p.act}) without lying down`);
        at.set(p.id, now);
      }
    }
  }
  for (const c of [...seen, ...vias]) assert.ok(KITTEN.has(c), `no clip ${c}`);
  for (const c of ['dangle', 'purr', 'loaf', 'groom', 'yawn', 'lap']) assert.ok(seen.has(c), `${c} never seen`);
  for (const c of ['get_up', 'snuggle', 'sit_down', 'rise', 'skid', 'dash']) assert.ok(vias.has(c), `${c} never seen between two poses`);
});

test('the joints meet: getting up begins as the sleeper lies, lying down ends so, standing clips end on their feet', () => {
  const at = (id: string, t: number): Pose => {
    const p = newPose();
    resetPose(p);
    KITTEN_CLIPS.find((c) => c.id === id)!.pose(t, p);
    return p;
  };
  const far = (a: Pose, b: Pose) => Math.max(...[a.root, ...a.parts].flatMap((x, i) => {
    const y = [b.root, ...b.parts][i] as unknown as Record<string, number>;
    return Object.entries(x).map(([k, v]) => Math.abs((v as number) - y[k]));
  }));
  assert.ok(far(at('get_up', 0), at('curl_sleep', 0)) < 0.01);
  assert.ok(far(at('snuggle', 1), at('curl_sleep', 0)) < 0.01);
  for (const id of ['get_up', 'rise', 'skid', 'startle']) {
    const c = KITTEN_CLIPS.find((k) => k.id === id)!;
    const p = at(id, c.duration);
    assert.ok(Math.abs(p.root.sy - 1) < 0.08 && Math.abs(p.root.y) < 0.03 && Math.abs(p.root.rx) < 0.12, `${id} does not end on its feet`);
  }
  // between any two clips there is an answer, and it is a clip
  for (const a of KITTEN) for (const b of KITTEN) {
    const v = transitionClip(a, b, true);
    assert.ok(v === '' || KITTEN.has(v), `${a} > ${b}: ${v}`);
    if (stanceOf(a) === 'curl' && a !== b) assert.equal(v, 'get_up', `${a} > ${b}`);
  }
});

test('pose.ts: the clip asked for begins after its joint; asked for something else on the way, it finishes or turns back', () => {
  const p = posed('curl_sleep', 0);
  const wait = poseTo(p, 'idle', 10);
  assert.ok(wait > 0.5 && p.via === 'get_up' && p.clip === 'idle' && Math.abs(p.clipAt - 10 - wait) < 1e-9);
  // almost up, asked to do another standing thing: it finishes getting up, then does that
  assert.ok(Math.abs(poseTo(p, 'yawn', 10 + wait * 0.8) - wait * 0.2) < 1e-9);
  assert.equal(p.via, 'get_up');
  assert.equal(p.clip, 'yawn');
  assert.equal(poseStep(p, 10 + wait + 0.001), true);
  assert.equal(p.via, '');
  // a fade never pops: the first frame of a change shows the pose it leaves
  poseTo(p, 'curl_sleep', 20);
  const q = poseAt(p, 20);
  assert.equal(q.clip, 'yawn');
  assert.ok(q.blend < 0.01);
  // picked up in the middle of it: at once
  assert.equal(poseTo(p, 'dangle', 20.3, false, true), 0);
  assert.equal(p.via, '');
});

test('someone at the door: a parcel, a tap, and the friend leaps out, one of the room from then on', () => {
  const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 3 });
  r.setFriends([0]);
  r.setCount(8, true);
  const friend0 = r.kittens.find((p) => p.slot === POOL)!;
  assert.ok(friend0 && friend0.name === FRIENDS[0].name && friend0.mood === FRIENDS[0].mood, 'the friend who lives here is not in the room');
  assert.equal(r.knock(0), false, 'one who lives here knocked');
  assert.ok(r.knock(4));
  assert.equal(r.knock(5), false, 'two parcels at once');
  const got: string[] = [];
  const run = (sec: number) => {
    for (let i = 0; i < sec * 60; i++) {
      r.update(1 / 60);
      for (const e of r.events) if (e.type === 'door') got.push(`${e.what} ${e.k}`);
      r.events.length = 0;
      for (const p of r.kittens) if (r.door && p.act !== 'hopout' && p.act !== 'hopoff' && !p.gone) assert.ok(Math.abs(p.x - r.door.x) > 0.3 || Math.abs(p.z - r.door.z) > 0.3, `${p.act} in the parcel`);
    }
  };
  run(6);
  assert.ok(r.door, 'the parcel opened by itself');
  assert.ok(r.openDoor());
  assert.equal(r.openDoor(), false);
  run(2.5);
  assert.deepEqual(got, ['knock 4', 'open 4', 'out 4']);
  assert.equal(r.door, null);
  assert.equal(r.grid.filter(Boolean).length, 0, 'the parcel left something behind');
  assert.equal(r.count, 9, 'somebody was pushed out');
  const p = r.kittens.find((k) => k.slot === POOL + 4)!;
  assert.equal(p.name, FRIENDS[4].name);
  // fewer kittens: the friends stay longest
  r.setCount(2);
  run(6);
  assert.deepEqual(r.kittens.filter((k) => k.act !== 'leave').map((k) => k.slot).sort(), [POOL, POOL + 4]);
  // a name of its own is kept, taken away it is itself again
  r.rename(p, 'Bean');
  const s = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed: 3 });
  s.setFriends([0, 4]);
  s.namesFrom(r.naming());
  s.setCount(3, true);
  assert.equal(s.kittens.find((k) => k.slot === POOL + 4)!.name, 'Bean');
  assert.equal(s.kittens.find((k) => k.slot === POOL)!.name, FRIENDS[0].name);
});
