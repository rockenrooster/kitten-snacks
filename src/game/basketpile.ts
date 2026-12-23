/**
 * How a basket's pile settles when some of its kittens are away (pure maths, used by the stage, tested in Node).
 * Seats come from Fable's `pileSeat` (fill order: each seat rests only on the floor and on earlier seats). A kitten is
 * two balls, as in Fable's pile test (tests/basketpile.test.ts): a head and a body. With a kitten below it away, a
 * kitten sinks straight down until a ball of it touches a ball of a kitten that is there, or its feet reach the floor.
 */

export interface SeatLike {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** A kitten's balls, in kitten heights: height of the centre, forward offset, radius (Fable's pile test). */
export const KITTEN_BALLS = [
  { y: 0.56, z: 0.1, r: 0.34 },
  { y: 0.23, z: -0.02, r: 0.22 },
] as const;

/** Length of (a, b). (Math.hypot is many times slower, and this runs thousands of times a frame.) */
export const hyp = (a: number, b: number): number => Math.sqrt(a * a + b * b);

/**
 * Rest height (feet) of every seat. `here[i]`: the kitten of seat i is in the basket. `floor`: the height of the floor
 * seats. A kitten never rises above its own seat; when everyone is there, every kitten is on its seat.
 */
export function settleHeights(seats: readonly SeatLike[], here: readonly boolean[], kh: number, floor: number, out: number[] = []): number[] {
  const n = seats.length;
  out.length = n;
  for (let i = 0; i < n; i++) {
    const si = seats[i];
    if (si.y <= floor + 1e-6) {
      out[i] = si.y;
      continue;
    }
    // the highest point at which it touches a kitten that is there, falling straight down
    let rest = floor;
    for (let j = 0; j < i; j++) {
      if (!here[j]) continue;
      const sj = seats[j];
      for (const a of KITTEN_BALLS) {
        const ax = si.x + Math.sin(si.yaw) * a.z * kh;
        const az = si.z + Math.cos(si.yaw) * a.z * kh;
        for (const b of KITTEN_BALLS) {
          const bx = sj.x + Math.sin(sj.yaw) * b.z * kh;
          const bz = sj.z + Math.cos(sj.yaw) * b.z * kh;
          const reach = (a.r + b.r) * kh;
          const dh = hyp(ax - bx, az - bz);
          if (dh >= reach) continue;
          // feet height at which ball a sits on ball b
          const y = out[j] + b.y * kh + Math.sqrt(reach * reach - dh * dh) - a.y * kh;
          if (y > rest) rest = y;
        }
      }
    }
    // Fable's seats touch within 0.01: a kitten whose supporters are all there stays exactly on its seat
    out[i] = rest >= si.y - 0.012 ? si.y : rest;
  }
  return out;
}
