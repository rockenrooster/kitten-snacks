// The governor (src/game/tier.ts; review, 2026-12-22): a phone that shows 60 frames a second never reports fewer than
// 16.7 ms a frame, so the picture once softened stayed soft for good. It now earns its sharpness back between scenes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Governor, SCALE_FLOOR, tierFor } from '../src/game/tier.ts';

/** A phone: at this scale a frame takes `cost(scale)` ms, shown on a 60 Hz screen. */
class Phone {
  now = 0;
  g: Governor;
  changes = 0;
  constructor(g: Governor) {
    this.g = g;
  }
  play(sec: number, cost: (scale: number) => number): void {
    const end = this.now + sec;
    while (this.now < end) {
      const ms = Math.max(1, Math.ceil(cost(this.g.scale) / 16.7)) * 16.7;
      this.now += ms / 1000;
      if (this.g.frame(ms, this.now)) this.changes++;
    }
  }
}

test('too slow: it steps down within a few seconds, and no further than it must', () => {
  const p = new Phone(new Governor('low'));
  p.g.enter('large', 0);
  p.play(12, (s) => 16 * (s / 0.7) ** 2); // holds 60 at 0.7
  assert.equal(p.g.scale, 0.7);
  assert.equal(p.g.tier, 'low');
  p.play(20, (s) => 16 * (s / 0.7) ** 2);
  assert.equal(p.g.scale, 0.7, 'it kept going down although 60 was held');
});

test('each scene has its own sharpness: a heavy level does not soften the menu', () => {
  const p = new Phone(new Governor('low'));
  p.g.enter('menu', 0);
  p.play(10, () => 10);
  p.g.enter('large', p.now);
  p.play(12, (s) => 16 * (s / 0.6) ** 2);
  assert.equal(p.g.scale, 0.6);
  p.g.enter('menu', p.now);
  assert.equal(p.g.scale, 1);
  p.play(10, () => 10);
  p.g.enter('large', p.now);
  assert.equal(p.g.scale, 0.6, 'the large level starts at what held last time');
});

test('the way back up: after smooth visits it tries a little sharper; where that is too much it waits longer each time', () => {
  const p = new Phone(new Governor('low'));
  const cost = (hold: number) => (s: number) => 16 * (s / hold) ** 2;
  p.g.enter('large', 0);
  p.play(12, cost(0.6));
  // the game got cheaper (a cool phone, a smaller picture): it climbs, a visit at a time
  const seen: number[] = [];
  for (let k = 0; k < 14; k++) {
    p.g.enter('menu', p.now);
    p.play(9, () => 10);
    p.g.enter('large', p.now);
    seen.push(p.g.scale);
    p.play(12, cost(1));
  }
  assert.equal(seen.at(-1), 1, `it never came back: ${seen.join(' ')}`);
  // and on a phone where 0.6 is all there is, tries grow rare
  const q = new Phone(new Governor('low'));
  q.g.enter('large', 0);
  q.play(12, cost(0.6));
  let tries = 0;
  for (let k = 0; k < 40; k++) {
    q.g.enter('menu', q.now);
    q.play(3, () => 10);
    q.g.enter('large', q.now);
    if (q.g.scale > 0.6 + 1e-6) tries++;
    q.play(12, cost(0.6));
    assert.equal(q.g.scale, 0.6);
  }
  assert.ok(tries >= 2 && tries <= 7, `${tries} tries in 40 visits`);
});

test('loading does not count: the first second and a half of a scene may stutter', () => {
  const p = new Phone(new Governor('mid'));
  p.g.enter('medium', 0);
  p.play(1.4, () => 90);
  p.play(8, () => 12);
  assert.equal(p.changes, 0);
  assert.equal(p.g.scale, 1);
});

test('at the floor the tier goes down; a later start tries the better one again, less and less often', () => {
  const p = new Phone(new Governor('mid'));
  p.g.enter('large', 0);
  p.play(30, (s) => 60 * s); // never 60 at mid
  assert.equal(p.g.tier, 'low');
  let save: unknown = JSON.parse(JSON.stringify(p.g.toSave()));
  const starts: number[] = [];
  for (let k = 0; k < 30; k++) {
    const g = new Governor('low', 1, save);
    if (g.start('mid')) {
      starts.push(k);
      assert.equal(g.tier, 'mid');
      // too slow still: back to low
      const q = new Phone(g);
      g.enter('large', 0);
      q.play(30, (s) => 60 * s);
      assert.equal(g.tier, 'low');
    }
    save = JSON.parse(JSON.stringify(g.toSave()));
  }
  assert.ok(starts.length >= 3 && starts.length <= 6, `tried at starts ${starts.join(' ')}`);
  assert.equal(new Governor('mid').start('mid'), false, 'never above what the GPU suggests');
});

test('a broken save is not believed', () => {
  for (const bad of [null, 5, 'x', { scenes: 3 }, { scenes: { large: [NaN, -4, 'a'] }, up: [1e9, -1] }, { scenes: { large: [0.01, 0, 1] } }]) {
    const g = new Governor('mid', 1, bad);
    g.enter('large', 0);
    assert.ok(g.scale >= SCALE_FLOOR.mid && g.scale <= 1, `scale ${g.scale}`);
  }
});

test('the first tier by the GPU: what was measured, and its neighbours', () => {
  const of = (n: string) => tierFor(`ANGLE (${n}, OpenGL ES 3.2)`);
  assert.equal(of('Qualcomm, Adreno (TM) 619'), 'low', 'the Moto ran at 25 frames a second on mid');
  assert.equal(of('Qualcomm, Adreno (TM) 642L'), 'mid');
  assert.equal(of('Qualcomm, Adreno (TM) 710'), 'mid');
  assert.equal(of('Qualcomm, Adreno (TM) 740'), 'high');
  assert.equal(of('Qualcomm, Adreno (TM) 830'), 'high');
  assert.equal(of('Qualcomm, Adreno (TM) 810'), 'mid');
  assert.equal(of('Qualcomm, Adreno (TM) 505'), 'low');
  assert.equal(of('ARM, Mali-G57 MC2'), 'low');
  assert.equal(of('ARM, Mali-G78'), 'mid');
  assert.equal(of('ARM, Mali-G615 MC2'), 'mid');
  assert.equal(of('ARM, Mali-G715'), 'high');
  assert.equal(of('ARM, Mali-T830'), 'low');
  assert.equal(of('ARM, Immortalis-G720'), 'high');
  assert.equal(of('Samsung, Xclipse 940'), 'high');
  assert.equal(of('Samsung, Xclipse 530'), 'mid');
  assert.equal(of('Imagination, PowerVR Rogue GE8320'), 'low');
  assert.equal(tierFor('NVIDIA GeForce RTX 3060'), 'high');
});
