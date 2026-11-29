// The kitten pile in a basket (src/assets/art/layout.ts, art bible 4.1): owner, 2026-11-27, "we should be able to
// see a bunch more ... make piles". No kitten sits inside another, none pokes through the basket's wall, every kitten
// rests on the floor or on kittens seated before it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KITTEN_CLIPS } from '../src/assets/art/kittenClips.ts';
import { BASKET_FLOOR, PILE_MAX, PILE_TOP, basketFit, cellSize, kittenHeight, pileAwake, pileClip, pileEaters, pileMax, pileSeat, pileShown } from '../src/assets/art/layout.ts';

// the bean kitten as two balls, in kitten heights: head (the footprint: 0.34) and body
const BALLS = [{ y: 0.56, z: 0.1, r: 0.34 }, { y: 0.23, z: -0.02, r: 0.22 }];
// the basket's inner wall (props.ts, basketGeometry): radius at height
const WALL: [number, number][] = [[0.3, 0.72], [0.5, 0.8], [0.72, 0.83]];
const RIM_OUTER = 0.92;
function wallAt(y: number): number {
  if (y > WALL[2][0]) return RIM_OUTER;
  const k = y <= WALL[1][0] ? 0 : 1;
  return WALL[k][1] + ((y - WALL[k][0]) / (WALL[k + 1][0] - WALL[k][0])) * (WALL[k + 1][1] - WALL[k][1]);
}

const HEIGHTS: number[] = [];
for (let kh = 0.5; kh <= 1.0001; kh += 0.025) HEIGHTS.push(Math.round(kh * 1000) / 1000);
for (let w = 7; w <= 40; w++) HEIGHTS.push(kittenHeight(cellSize(w, w)));   // the heights real levels have

test('basket piles: no kitten inside another, none through the wall, each one held up', () => {
  let piles = 0;
  for (const kh of HEIGHTS) {
    for (let n = 1; n <= pileMax(kh); n++) {
      piles++;
      const balls = [];
      for (let i = 0; i < n; i++) {
        const s = pileSeat(i, n, kh);
        const where = `kh ${kh}, seat ${i} of ${n}`;
        assert.ok(s.y >= BASKET_FLOOR - 1e-9, `${where}: under the floor`);
        assert.ok(s.y + 0.9 * kh <= PILE_TOP + 1e-9, `${where}: pile too tall`);
        let held = s.y < BASKET_FLOOR + 1e-6;
        for (const b of BALLS) {
          const ball = { i, x: s.x + Math.sin(s.yaw) * b.z * kh, y: s.y + b.y * kh, z: s.z + Math.cos(s.yaw) * b.z * kh, r: b.r * kh };
          const d = Math.hypot(ball.x, ball.z);
          for (let k = -10; k <= 10; k++) {
            const y = ball.y + (k / 10) * ball.r;
            if (y < BASKET_FLOOR) continue;
            const reach = d + Math.sqrt(Math.max(0, ball.r * ball.r - (y - ball.y) ** 2));
            assert.ok(reach <= wallAt(y) + 1e-9, `${where}: through the wall at height ${y.toFixed(2)} (${reach.toFixed(3)} > ${wallAt(y).toFixed(3)})`);
          }
          for (const o of balls) {
            if (o.i === i) continue;
            const gap = Math.hypot(ball.x - o.x, ball.y - o.y, ball.z - o.z) - ball.r - o.r;
            assert.ok(gap >= -1e-6, `${where}: inside kitten ${o.i} by ${(-gap).toFixed(3)}`);
            if (gap < 0.01 && o.y < ball.y) held = true;
          }
          balls.push(ball);
        }
        assert.ok(held, `${where}: floats`);
      }
    }
  }
  assert.ok(piles > 200);
});

test('basket piles: how many show, how many eat', () => {
  assert.equal(pileMax(1.0), 5);
  assert.equal(pileMax(0.7), 9);
  assert.equal(pileMax(0.5), PILE_MAX);
  const ids = new Set(KITTEN_CLIPS.map((c) => c.id));
  for (const kh of HEIGHTS) {
    assert.ok(pileMax(kh) >= basketFit(kh) + 1, `kh ${kh}: ${pileMax(kh)} is no pile`);
    for (let cap = 1; cap <= 110; cap++) {
      const shown = pileShown(cap, kh), eaters = pileEaters(cap, kh);
      assert.ok(shown >= 1 && shown <= pileMax(kh));
      // owner, 2026-11-28: no limit per bowl: every kitten it shows goes out; waiting in a lane, a few sit up
      assert.equal(eaters, shown);
      const awake = pileAwake(cap, kh);
      assert.equal(awake, Math.min(basketFit(kh), Math.ceil(cap / 3)));
      assert.ok(awake <= shown);
      for (let i = 0; i < shown; i++) assert.ok(ids.has(pileClip(i, shown, awake)));
      if (shown > awake) assert.equal(pileClip(0, shown, awake), 'doze');
    }
  }
});
