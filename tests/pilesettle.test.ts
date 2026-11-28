// A basket's pile when some kittens are out eating: nobody floats, nobody sits inside another, nobody pokes through the
// basket's wall (src/game/basketpile.ts; the same two-ball kittens as Fable's tests/basketpile.test.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASKET_FLOOR, basketWallAt, pileMax, pileSeat } from '../src/assets/art/layout.ts';
import { KITTEN_BALLS, settleHeights } from '../src/game/basketpile.ts';

const balls = (s: { x: number; z: number; yaw: number }, y: number, kh: number) =>
  KITTEN_BALLS.map((b) => ({ x: s.x + Math.sin(s.yaw) * b.z * kh, y: y + b.y * kh, z: s.z + Math.cos(s.yaw) * b.z * kh, r: b.r * kh }));

test('a pile with kittens away: every kitten held up, none inside another, none through the wall, all there = on their seats', () => {
  let cases = 0;
  for (const kh of [0.5, 0.6, 0.7, 0.8, 0.9, 1.0]) {
    for (let n = 1; n <= pileMax(kh); n++) {
      const seats = Array.from({ length: n }, (_, i) => pileSeat(i, n, kh));
      const floor = seats[0].y;
      // every set of kittens away (all subsets, up to 2^12)
      for (let mask = 0; mask < 1 << n; mask++) {
        const here = seats.map((_, i) => ((mask >> i) & 1) === 0);
        const rest = settleHeights(seats, here, kh, floor);
        const where = (i: number) => `kh ${kh} n ${n} away ${mask.toString(2)} seat ${i}`;
        for (let i = 0; i < n; i++) {
          if (mask === 0) assert.ok(Math.abs(rest[i] - seats[i].y) < 1e-9, `${where(i)}: not on its seat with everyone there`);
          if (!here[i]) continue;
          assert.ok(rest[i] <= seats[i].y + 1e-9 && rest[i] >= floor - 1e-9, `${where(i)}: height ${rest[i]}`);
          const mine = balls(seats[i], rest[i], kh);
          let held = rest[i] <= floor + 1e-6;
          for (let j = 0; j < n; j++) {
            if (j === i || !here[j]) continue;
            for (const a of mine) {
              for (const b of balls(seats[j], rest[j], kh)) {
                const gap = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - a.r - b.r;
                assert.ok(gap >= -0.012 * kh, `${where(i)}: inside seat ${j} by ${(-gap).toFixed(3)}`);
                if (gap < 0.012 && b.y < a.y) held = true;
              }
            }
          }
          assert.ok(held, `${where(i)}: floats at ${rest[i].toFixed(3)}`);
          // sunk lower, still inside the wall (it narrows towards the floor)
          for (const a of mine) {
            for (let k = -10; k <= 10; k++) {
              const y = a.y + (k / 10) * a.r;
              if (y < BASKET_FLOOR) continue;
              const reach = Math.hypot(a.x, a.z) + Math.sqrt(Math.max(0, a.r * a.r - (y - a.y) ** 2));
              assert.ok(reach <= basketWallAt(y) + 0.01, `${where(i)}: through the wall at ${y.toFixed(2)}`);
            }
          }
        }
        cases++;
      }
    }
  }
  assert.ok(cases > 1000);
});
