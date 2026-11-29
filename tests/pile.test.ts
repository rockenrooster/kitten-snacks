// The win's cuddle pile (src/game/pile.ts; Fable's beat, docs/09_JUICE_CHECKLIST.md "Cuddle pile").
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ringSpots } from '../src/game/gather.ts';
import { type Celebrant, WALK, WALK_FROM, WIND_MAX, ZOOM_END, ZOOM_SPIN, celebrant, enterTime, planPile, windAt, zoomSpin } from '../src/game/pile.ts';

const CZ = 3;

/** The stage's crowd: up to 30 kittens of the level's colours round the ring, and a few that were still out. */
function crowd(kh: number, extra: number): Celebrant[] {
  const ring = Math.min(1, kh / 0.8);
  const cs: Celebrant[] = [];
  for (let i = 0; i < 30; i++) cs.push(celebrant(i % 5, (i / 30) * Math.PI * 2, (5.4 + (i % 3) * 0.6) * ring, i));
  for (let i = 0; i < extra; i++) {
    const c = celebrant(1, i * 1.7, (5.4 + (cs.length % 3) * 0.6) * ring, cs.length);
    c.enter = 0.4 + (i % 4) * 0.4;
    cs.push(c);
  }
  return cs;
}

test('the cuddle pile: kittens touch, wind in smoothly at a kitten\'s pace, and nobody crosses the heap', () => {
  const p = [0, 0];
  for (const kh of [0.5, 0.75, 1]) {
    for (const extra of [0, 7]) {
      const cs = crowd(kh, extra);
      planPile(cs, kh, CZ);
      for (const c of cs) {
        // touching: the nearest neighbour 0.5 to 0.72 kitten heights away (a kitten is 0.68 wide, more curled up)
        let near = Infinity;
        for (const o of cs) if (o !== c) near = Math.min(near, Math.hypot(o.px - c.px, o.pz - c.pz));
        assert.ok(near >= 0.5 * kh && near <= 0.72 * kh, `kh ${kh}: a kitten's nearest neighbour is ${(near / kh).toFixed(2)} kitten heights away`);
        // the wind starts where the zoomies leave it and ends where its walk begins
        assert.ok(Math.abs(enterTime(c) - (c.enter ?? enterTime(c))) < 1e-9);
        windAt(c, 0, CZ, p);
        assert.ok(Math.hypot(p[0] - Math.cos(c.a2) * c.r, p[1] - (CZ + Math.sin(c.a2) * c.r * 0.8)) < 1e-6, 'the wind starts off the ring');
        assert.ok(Math.abs(c.a2 - (c.a + zoomSpin(ZOOM_END - enterTime(c)))) < 1e-9);
        windAt(c, 1, CZ, p);
        assert.ok(Math.hypot(p[0] - c.ax, p[1] - c.az) < 1e-6, 'the wind ends where the walk starts');
        assert.ok(Math.abs(Math.hypot(c.ax - c.px, c.az - c.pz) - WALK_FROM * kh) < 1e-6);
        assert.ok(c.D >= 0.9 && c.D <= WIND_MAX, `a wind of ${c.D.toFixed(2)} s`);
        // it never speeds up from the zoomies (2.4 radians a second round its ring) and slows to a walk at the end
        const zoom = ZOOM_SPIN * c.r;
        let last = [0, 0];
        windAt(c, 0, CZ, p);
        last = [p[0], p[1]];
        for (let w = 0.01; w <= 1.0001; w += 0.01) {
          windAt(c, w, CZ, p);
          const v = Math.hypot(p[0] - last[0], p[1] - last[1]) / (0.01 * c.Dw);
          assert.ok(v <= Math.max(zoom, 9 * kh) * 1.1, `kh ${kh}: winds in at ${(v / kh).toFixed(2)} kitten heights a second (zoomies ${(zoom / kh).toFixed(2)})`);
          last = [p[0], p[1]];
        }
        windAt(c, 0.98, CZ, p);
        const [x0, z0] = p;
        windAt(c, 1, CZ, p);
        const end = Math.hypot(p[0] - x0, p[1] - z0) / (0.02 * c.Dw);
        assert.ok(end <= 4 * kh, `the wind ends at ${(end / kh).toFixed(2)} kitten heights a second`);
        // never over a kitten already lying in the heap
        for (let w = 0; w <= 1; w += 0.01) {
          windAt(c, w, CZ, p);
          const t = ZOOM_END + w * c.Dw;
          for (const o of cs) {
            if (o === c || ZOOM_END + o.D + 0.35 > t) continue;
            const d = Math.hypot(p[0] - o.px, p[1] - o.pz);
            assert.ok(d >= 0.5 * kh, `kh ${kh}: a kitten winding in passes ${(d / kh).toFixed(2)} kitten heights from one already lying down`);
          }
        }
      }
      // every spot taken once
      const spots = new Set(cs.map((c) => `${c.px.toFixed(4)},${c.pz.toFixed(4)}`));
      assert.equal(spots.size, cs.length);
    }
  }
});

// Owner, 2026-11-28: "Does the kitten snuggle pile scale like the pixel art resolution too? 40 kittens at max seems
// low". The stage now takes every kitten of the level that fits one heap 6.5 units across (Stage.startCelebration).
test('big piles (as many kittens as fit a 6.5-unit heap, up to 300): touching, a kitten\'s pace, nobody over a sleeper, fits the camera', () => {
  const p = [0, 0];
  for (const kh of [0.5, 0.58, 0.81, 1]) {
    const n = Math.min(300, Math.floor((3.25 / (0.372 * kh)) ** 2));
    const ring = Math.min(1, kh / 0.8);
    const lanes = Math.max(3, Math.min(5, Math.ceil(n / 60)));
    const cs: Celebrant[] = [];
    for (let i = 0; i < n; i++) {
      const c = celebrant(i % 7, (i / n) * Math.PI * 2, (5.4 + (i % lanes) * 0.6) * ring, i);
      c.enter = Math.min(2, 0.5 + c.seed * 0.4 + (i % 5) * 0.3);
      cs.push(c);
    }
    planPile(cs, kh, CZ);
    let far = 0;
    for (const c of cs) {
      far = Math.max(far, Math.hypot(c.px, c.pz - CZ));
      let near = Infinity;
      for (const o of cs) if (o !== c) near = Math.min(near, Math.hypot(o.px - c.px, o.pz - c.pz));
      assert.ok(near >= 0.5 * kh && near <= 0.72 * kh, `kh ${kh}, ${n} kittens: nearest neighbour ${(near / kh).toFixed(2)} kitten heights away`);
      const zoom = ZOOM_SPIN * c.r;
      windAt(c, 0, CZ, p);
      let last = [p[0], p[1]];
      for (let w = 0.02; w <= 1.0001; w += 0.02) {
        windAt(c, w, CZ, p);
        const v = Math.hypot(p[0] - last[0], p[1] - last[1]) / (0.02 * c.Dw);
        assert.ok(v <= Math.max(zoom, 9 * kh) * 1.1, `kh ${kh}: winds in at ${(v / kh).toFixed(2)} kitten heights a second`);
        last = [p[0], p[1]];
        const t = ZOOM_END + w * c.Dw;
        for (const o of cs) {
          if (o === c || ZOOM_END + o.D + 0.35 > t) continue;
          const d = Math.hypot(p[0] - o.px, p[1] - o.pz);
          assert.ok(d >= 0.5 * kh, `kh ${kh}, ${n} kittens: winding in ${(d / kh).toFixed(2)} kitten heights from one already lying down`);
        }
      }
    }
    // the heap stays inside the win camera's close-up (9.5 units across): 6.5 across with a little give
    assert.ok(2 * far <= 6.9, `kh ${kh}: a heap ${(2 * far).toFixed(2)} units across`);
    assert.equal(new Set(cs.map((c) => `${c.px.toFixed(4)},${c.pz.toFixed(4)}`)).size, cs.length);
  }
});

// Owner, 2026-11-29: kittens still went through each other at the win. Every kitten is on its place on the rings when
// they race off together (gather.ts); then the rings slow to a stop as one while everyone slides across at once to
// where it walks in from, and they walk in, the middle first.
test('the wind in: everyone at once, nobody through anybody, the heap fills from the middle out', () => {
  for (const kh of [0.5, 0.675, 1]) {
    const n = Math.min(300, Math.floor((3.25 / (0.372 * kh)) ** 2));
    const ring = Math.min(1, kh / 0.8);
    const lanes = Math.max(3, Math.min(5, Math.ceil(n / 60)));
    const outer = (5.4 + (lanes - 1) * 0.6) * ring;
    const gap = Math.max(0.6 * ring, 0.75 * kh);
    const radii = Array.from({ length: lanes }, (_, k) => outer - (lanes - 1 - k) * gap);
    const cs = ringSpots(n, radii, CZ).map((sp, i) => {
      const c = celebrant(i % 7, sp.a, sp.r, i);
      c.enter = 1.5;
      return c;
    });
    const ZE = 2.5;
    planPile(cs, kh, CZ, ZE);
    // where each is at time t (s after the win)
    const at = (c: Celebrant, t: number, out: number[]) => {
      if (t < ZE + c.Dw) windAt(c, Math.max(0, (t - ZE) / c.Dw), CZ, out);
      else {
        const u = Math.max(0, Math.min(1, (t - ZE - c.D) / WALK));
        out[0] = c.ax + (c.px - c.ax) * u;
        out[1] = c.az + (c.pz - c.az) * u;
      }
    };
    const P = cs.map(() => [0, 0]);
    let worst = Infinity;
    let when = 0;
    const end = ZE + Math.max(...cs.map((c) => c.D)) + WALK;
    for (let t = ZE; t <= end + 1e-9; t += 0.01) {
      cs.forEach((c, i) => at(c, t, P[i]));
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          // two lying in the heap press into each other: theirs is the heap's own spacing
          if (t >= ZE + cs[i].D + WALK && t >= ZE + cs[j].D + WALK) continue;
          const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]);
          if (d < worst) {
            worst = d;
            when = t;
          }
        }
      }
    }
    assert.ok(worst >= 0.5 * kh, `kh ${kh}, ${n} kittens: two winding or walking in come ${(worst / kh).toFixed(2)} kitten heights apart (${(when - ZE).toFixed(2)} s in)`);
    // all wind in together; then the further out the spot, the later it walks in
    for (const c of cs) assert.equal(c.Dw, cs[0].Dw);
    const bySpot = cs.slice().sort((p, q) => p.q - q.q);
    for (let j = 1; j < bySpot.length; j++) assert.ok(bySpot[j].D >= bySpot[j - 1].D - 1e-9, `kh ${kh}: spot ${j} walks in before the one inside it`);
    assert.ok(end - ZE <= WIND_MAX + WALK + 1e-9, `kh ${kh}: the wind in takes ${(end - ZE).toFixed(2)} s`);
    assert.equal(new Set(cs.map((c) => `${c.px.toFixed(4)},${c.pz.toFixed(4)}`)).size, cs.length);
  }
});
