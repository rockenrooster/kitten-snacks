// Controller and director promises (docs/07_MILESTONES.md, milestone 1, acceptance 1 to 3).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { Controller, type Move } from '../src/game/controller.ts';
import { LAYOUT, basketFit, basketSeat } from '../src/assets/art/layout.ts';
import { BASKET_RIM, BASKET_WALL, CORRIDOR_Z, type DirEvent, Director, type VBasket, WALL_BAND, hopAhead, hopAheadAt, hopTime, wallCross, wallFoot, wallJump, wallOut } from '../src/game/director.ts';
import { alongPath, pathLength } from '../src/game/paths.ts';
import type { LevelData } from '../src/game/levels.ts';
import { TUNING } from '../src/game/tuning.ts';
import { mulberry32 } from '../src/sim/rng.ts';

/** the near edge of a basket sitting on a cushion */
const BASKET_EDGE = LAYOUT.trayZ - LAYOUT.basketSize / 2;
const LEVELS: LevelData[] = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));

/** A level, its controller, a director, and a fake view: the set of blocks on screen, changed only by pop events. */
function rig(lv: LevelData) {
  const c = new Controller(lv);
  const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
  d.record = true;
  const view = new Set<number>();
  for (let i = 0; i < lv.w * lv.h; i++) if (c.def.cells[i]) view.add(i);
  const pops = new Map<number, number>();
  const apply = (ev: DirEvent[]) => {
    for (const e of ev) {
      if (e.type !== 'pop') continue;
      const i = e.y * lv.w + e.x;
      assert.ok(view.has(i), `bite ${e.gid} pops a block that is not there`);
      view.delete(i);
      pops.set(e.gid, (pops.get(e.gid) ?? 0) + 1);
    }
  };
  const sameAsRules = () => {
    const { cells, geo } = c.state;
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
      const has = cells[(y + 1) * geo.pw + x + 1] !== 0;
      if (has !== view.has(y * lv.w + x)) return false;
    }
    return true;
  };
  return { c, d, view, pops, apply, sameAsRules };
}

test('every stored solution wins through controller and director; every bite pops once, never before its cause', () => {
  let longest = 0;
  for (const lv of LEVELS) {
    const r = rig(lv);
    for (const lane of lv.solution) {
      const m = r.c.tap(lane);
      assert.ok(m, `${lv.id}: tap ${lane} refused`);
      r.d.play(m);
      // let a little of this settle play before the next tap (baskets leave early, their kittens trot off)
      r.apply(r.d.update(0.05));
    }
    assert.equal(r.c.status, 'won', `${lv.id} not won`);
    const ev = r.d.drain();
    r.apply(ev);
    assert.ok(ev.some((e) => e.type === 'clear'), `${lv.id}: no clear event`);
    assert.equal(r.view.size, 0, `${lv.id}: blocks left on screen`);
    assert.equal(r.d.viewBlocks, 0);
    for (const [gid, n] of r.pops) assert.equal(n, 1, `${lv.id}: bite ${gid} popped ${n} times`);
    const popAt = new Map(r.d.log.map((l) => [l.gid, l.pop]));
    for (const l of r.d.log) {
      const cause = popAt.get(l.gcause);
      if (l.gcause >= 0 && cause !== undefined) assert.ok(l.bite >= cause - 1e-9, `${lv.id}: bite ${l.gid} starts at ${l.bite} before its cause pops at ${cause}`);
    }
    for (const l of r.d.log) longest = Math.max(longest, l.pop);
  }
  assert.ok(longest > 0);
});

test('kittens never move faster than a kitten and two baskets never share a cushion, however fast the player taps', () => {
  let segs = 0;
  let offs = 0;
  for (const lv of LEVELS) {
    const r = rig(lv);
    const d = r.d;
    // every tap of the solution 20 ms after the last: the fastest a thumb goes
    for (const lane of lv.solution) {
      d.play(r.c.tap(lane)!);
      r.apply(d.update(0.02));
    }
    r.apply(d.drain());
    assert.equal(r.view.size, 0, `${lv.id}: blocks left on screen`);
    for (const b of d.baskets) {
      b.kittens.forEach((k) => {
        for (const sg of k.segs) {
          if (sg.k !== 'run' && sg.k !== 'back' && sg.k !== 'off') continue;
          const len = pathLength(d.fullPath(sg));
          const pace = sg.k === 'run' ? TUNING.runPace : TUNING.waddlePace;
          const v = len / (d.kittenH * Math.max(1e-9, sg.t1 - sg.t0));
          assert.ok(len < 1e-6 || v <= pace * (1 + 1e-6), `${lv.id}: a kitten ${sg.k}s at ${v.toFixed(2)} kitten heights per second (top pace ${pace})`);
          segs++;
          if (sg.k === 'off') offs++;
        }
      });
      // a basket lands only once the one before it on the cushion has started to leave
      for (const o of d.baskets) {
        if (o === b || o.slot !== b.slot || o.landAt > b.landAt) continue;
        assert.ok(o.leaveAt <= b.landAt + 1e-9, `${lv.id}: baskets ${o.id} and ${b.id} sit on cushion ${b.slot} at once`);
      }
    }
  }
  assert.ok(segs > 10000 && offs > 0, `${segs} walks checked, ${offs} kittens trotted off after their basket`);
});

test('head bonks: a kitten held for one stops, then walks on at its own pace; the level still plays out', () => {
  // owner, 2026-11-27: kittens "should do it sometimes". Try a bonk on every kitten every 0.1 s of playback (far more
  // than the stage asks for) and check what the director promises.
  const rng = mulberry32(7);
  let held = 0;
  for (const lv of LEVELS.filter((_, i) => i % 10 === 3)) {
    const r = rig(lv);
    const d = r.d;
    const holds = new Map<object, number>();
    for (const lane of lv.solution) {
      d.play(r.c.tap(lane)!);
      for (let s = 0; s < 4; s++) {
        r.apply(d.update(0.1));
        for (const b of d.baskets) {
          b.kittens.forEach((k, i) => {
            if (rng() < 0.3 && d.canHold(b, i, d.now, 1)) {
              const free = k.free;
              // a kitten running to food spends time it would have waited anyway: nothing after it moves; one walking
              // home or off is exactly 1 s later
              const running = k.segs.some((g) => g.k === 'run' && g.t0 <= d.now && d.now < g.t1);
              assert.ok(d.hold(b, i, d.now, 1), `${lv.id}: canHold but not hold`);
              assert.ok(Math.abs(k.free - free - (running ? 0 : 1)) < 1e-9, `${lv.id}: a held kitten is ${(k.free - free).toFixed(3)} s later`);
              holds.set(k, (holds.get(k) ?? 0) + 1);
              held++;
            }
          });
        }
      }
    }
    while (d.busy) {
      r.apply(d.update(0.1));
      for (const b of d.baskets) b.kittens.forEach((k, i) => { if (rng() < 0.05 && d.canHold(b, i, d.now, 1)) { d.hold(b, i, d.now, 1); held++; } });
    }
    assert.equal(r.view.size, 0, `${lv.id}: blocks left on screen`);
    assert.ok(r.sameAsRules(), `${lv.id}: the screen is not the rules state`);
    for (const b of d.baskets) {
      b.kittens.forEach((k) => {
        for (let s = 0; s < k.segs.length; s++) {
          const sg = k.segs[s];
          // walks and runs keep a kitten's pace; a held one's timeline has no gaps where it stopped and never overlaps
          if (sg.k === 'back' || sg.k === 'off' || sg.k === 'run') {
            const pace = sg.k === 'run' ? TUNING.runPace : TUNING.waddlePace;
            const v = pathLength(d.fullPath(sg)) / (d.kittenH * Math.max(1e-9, sg.t1 - sg.t0));
            assert.ok(v <= pace * (1 + 1e-6), `${lv.id}: a held kitten ${sg.k}s at ${v.toFixed(2)} kitten heights per second`);
          }
          const nx = k.segs[s + 1];
          if (nx) assert.ok(nx.t0 >= sg.t1 - 1e-9, `${lv.id}: a kitten's ${nx.k} starts ${(sg.t1 - nx.t0).toFixed(3)} s before its ${sg.k} ends`);
          if (holds.has(k) && nx && (sg.k === 'back' || sg.k === 'off') && (nx.k === 'back' || nx.k === 'off' || nx.k === 'hopin')) {
            assert.ok(Math.abs(nx.t0 - sg.t1) < 1e-9, `${lv.id}: a gap of ${(nx.t0 - sg.t1).toFixed(3)} s in a held kitten's walk`);
          }
        }
      });
    }
  }
  assert.ok(held > 100, `${held} holds`);
});

test('a kitten never jumps from place to place: each piece of its timeline starts where and when the last one ended', () => {
  // A basket fed again while its kittens were still eating out on the board (or tumbling, or jumping in) used to send
  // them off from their seats: a kitten blinked from the food to its basket (1 662 times over 100 levels).
  const seat = { x: 0, z: 0 };
  let steps = 0;
  for (const lv of LEVELS.filter((_, i) => i % 5 === 3)) {
    const r = rig(lv);
    const d = r.d;
    for (const lane of lv.solution) {
      d.play(r.c.tap(lane)!);
      r.apply(d.update(0.1));
      r.apply(d.update(0.1));
      r.apply(d.update(0.1));
      r.apply(d.update(0.1));
    }
    r.apply(d.drain());
    for (const b of d.baskets) {
      b.kittens.forEach((k, i) => {
        d.seatOf(b, i, seat);
        for (let s = 0; s + 1 < k.segs.length; s++) {
          const a = k.segs[s];
          const n = k.segs[s + 1];
          assert.ok(n.t0 >= a.t1 - 1e-9, `${lv.id}: ${n.k} at ${n.t0.toFixed(2)} before ${a.k} ends at ${a.t1.toFixed(2)}`);
          if (n.k !== 'run' && n.k !== 'back' && n.k !== 'off') continue;
          const end = a.k === 'hopin' || a.k === 'tumble' || a.k === 'joy' ? [seat.x, seat.z] : a.path ? a.path.slice(-2) : [a.tx, a.tz];
          const gap = Math.hypot((n.path?.[0] ?? n.fx) - end[0], (n.path?.[1] ?? n.fz) - end[1]);
          assert.ok(gap < 0.3, `${lv.id}: a kitten's ${n.k} at ${n.t0.toFixed(2)} starts ${gap.toFixed(2)} away from where its ${a.k} ended`);
          steps++;
        }
      });
    }
  }
  assert.ok(steps > 10000, `${steps} steps`);
});

test('a tap during playback is accepted and nothing already playing speeds up', () => {
  const lv = LEVELS[19];
  const r = rig(lv);
  r.d.play(r.c.tap(lv.solution[0])!);
  r.apply(r.d.update(0.1));
  const first = new Map(r.d.log.map((l) => [l.gid, l.pop]));
  const m2 = r.c.tap(lv.solution[1]);
  assert.ok(m2, 'the second tap is judged against the rules, not the animation');
  r.d.play(m2);
  for (const l of r.d.log) if (first.has(l.gid)) assert.equal(l.pop, first.get(l.gid), 'a bite of the first tap moved');
  r.apply(r.d.drain());
  assert.ok(r.sameAsRules());
});

test('after any tap order, with rewinds and boosters, the screen shows exactly the rules state', () => {
  const rng = mulberry32(7);
  for (const lv of [LEVELS[0], LEVELS[3], LEVELS[44], LEVELS[150], LEVELS[379], LEVELS[497]]) {
    for (let game = 0; game < 6; game++) {
      const r = rig(lv);
      for (let step = 0; step < 400 && r.c.status === 'playing'; step++) {
        const roll = rng();
        let m: Move | null = null;
        if (roll < 0.06 && r.c.canRewind) {
          r.c.rewind();
          r.d.reset(r.c.def.cells.length ? cellsOf(r) : [], r.c.state.slots);
          r.view.clear();
          for (const i of cellsOf(r).keys()) if (cellsOf(r)[i]) r.view.add(i);
          continue;
        }
        if (roll < 0.09 && !r.c.spareUsed) {
          r.c.addSlot();
          r.d.setSlots(r.c.slots);
          continue;
        }
        if (roll < 0.12 && r.c.waitingSlots().length) m = r.c.whistle(r.c.waitingSlots()[0]);
        else {
          const lanes = lv.lanes.map((_, i) => i).filter((i) => r.c.canTap(i));
          if (!lanes.length) break;
          m = r.c.tap(lanes[Math.floor(rng() * lanes.length)]);
        }
        if (m) r.d.play(m);
        r.apply(r.d.update(rng() * 0.4));
      }
      r.apply(r.d.drain());
      assert.ok(r.sameAsRules(), `${lv.id} game ${game}: screen and rules differ`);
    }
  }
});

test('kittens walk round the food: no route crosses a block that is still there, none crosses the cushion row', () => {
  const pt = [0, 0, 0, 0];
  // every 25th level, and the five finales
  for (const lv of [...LEVELS.filter((_, i) => i % 25 === 7), ...LEVELS.slice(-5)]) {
    const r = rig(lv);
    const d = r.d;
    for (const lane of lv.solution) {
      d.play(r.c.tap(lane)!);
      r.apply(d.update(0.12));
    }
    r.apply(d.drain());
    // when each cell's block popped (the director's own record)
    const gone = d.cellPop;
    const initial = r.c.def.cells;
    let checked = 0;
    for (const b of d.baskets) {
      b.kittens.forEach((k, i) => {
        const seat = d.seatOf(b, i, { x: 0, z: 0 });
        for (const s of k.segs) {
          if (s.k !== 'run' && s.k !== 'back' && s.k !== 'off') continue;
          const pts = s.k !== 'run' ? (s.path ?? []) : (s.path ?? [s.fx, s.fz, s.tx, s.tz]);
          if (pts.length < 4) continue;
          // the cushion row: only where a route starts (out of the basket) and the last step home (not stored) may be there
          for (let j = 2; j < pts.length; j += 2) {
            // straight down from the corridor line into the basket (or up out of it) is the way through the tray
            const vertical = Math.abs(pts[j] - pts[j - 2]) < 1e-6 && (Math.abs(pts[j - 1] - CORRIDOR_Z) < 1e-6 || Math.abs(pts[j + 1] - CORRIDOR_Z) < 1e-6);
            if (!vertical) assert.ok(pts[j + 1] + d.clearance <= BASKET_EDGE + 1e-6, `${lv.id}: a route touches the baskets on the cushions at z ${pts[j + 1].toFixed(2)}`);
          }
          for (let q = 0; q <= 40; q++) {
            const u = q / 40;
            alongPath(pts, u, pt);
            const t = s.t0 + (s.t1 - s.t0) * u;
            const [px, py] = d.pg.cellAt(pt[0], pt[1]);
            const x = px - d.pg.m;
            const y = py - d.pg.m;
            if (x < 0 || y < 0 || x >= lv.w || y >= lv.h || !initial[y * lv.w + x]) continue;
            // the stand cell may be the block that is being eaten just before the pounce: allow the end point
            if (u === 1 && s.k === 'run') continue;
            // a leap over food into (or out of) a hole the blocks wall in is in the air
            if (s.leap !== undefined && pt[3] === s.leap) continue;
            checked++;
            assert.ok(gone[y * lv.w + x] <= t + 1e-6, `${lv.id}: a kitten walks over block ${x},${y} at ${t.toFixed(6)} (u ${u}, ${s.k}, from ${s.t0.toFixed(4)}) before it pops at ${gone[y * lv.w + x].toFixed(6)}`);
          }
          void seat;
        }
      });
    }
    assert.ok(checked > 0 || lv.w < 10, `${lv.id}: nothing was checked`);
  }
});

test('kittens jump over the basket wall, in and out, never through it', () => {
  // owner, 2026-11-27: kittens "don't jump into the bowl when done, they just clip through it". Every seat of every
  // basket size: while a kitten is over the wall (its centre within WALL_BAND of it) its feet are above the rim; no
  // jump is higher than 1.3 units (the rim is 0.72) or moves on faster than a kitten runs.
  // Basket centred at (0, 0), as the stage samples it (src/game/stage.ts, cases 'run' and 'hopin').
  const foot = [0, 0];
  let checked = 0;
  for (const kh of [0.5, 0.6, 0.7, 0.8, 0.9, 1.0]) {
    for (let n = 1; n <= basketFit(kh); n++) {
      for (let i = 0; i < n; i++) {
        const s = basketSeat(i, n);
        const band = WALL_BAND * kh;
        const where = `kh ${kh}, seat ${i} of ${n}`;
        // in: from the foot in front of the seat onto the seat; the hop_in clip jumps 0.55 kh on top
        wallFoot(0, 0, s.x, CORRIDOR_Z - LAYOUT.trayZ, kh, foot);
        const ka = hopAheadAt(wallCross(foot[0], foot[1], s.x, s.z, 0, 0, BASKET_WALL + band));
        const kb = hopAheadAt(wallCross(foot[0], foot[1], s.x, s.z, 0, 0, BASKET_WALL - band));
        const dist = Math.hypot(s.x - foot[0], s.z - foot[1]);
        const dur = hopTime(dist, kh);
        let peak = 0;
        let prev = 0;
        for (let k = 0; k <= 1; k += 0.001) {
          const h = hopAhead(k);
          const x = foot[0] + (s.x - foot[0]) * h;
          const z = foot[1] + (s.z - foot[1]) * h;
          const y = wallJump(k, ka, kb, s.y, kh, 0.55 * kh) + 0.55 * kh * Math.sin(Math.PI * k);
          peak = Math.max(peak, y);
          // its time runs 0.8 of the segment
          const v = ((h - prev) * dist) / (0.001 * 0.8 * dur);
          prev = h;
          assert.ok(v <= TUNING.runPace * kh * 1.001, `in: ${where}: moves on at ${(v / kh).toFixed(2)} kitten heights per second`);
          if (Math.abs(Math.hypot(x, z) - BASKET_WALL) > band) continue;
          assert.ok(y >= BASKET_RIM, `in: ${where}: feet at ${y.toFixed(3)} over the wall (rim ${BASKET_RIM.toFixed(3)})`);
          checked++;
        }
        assert.ok(peak <= 1.3, `in: ${where}: jumps ${peak.toFixed(2)} high`);
        // out: by the distance from the centre, from its seat to where it lands (wallOut)
        const r0 = Math.hypot(s.x, s.z);
        const span = wallOut(s.x, kh) - r0;
        const oa = 1 - (BASKET_WALL + band - r0) / span;
        const ob = 1 - (BASKET_WALL - band - r0) / span;
        peak = 0;
        for (let k = 0; k <= 1; k += 0.001) peak = Math.max(peak, wallJump(k, oa, ob, s.y, kh, 0));
        assert.ok(peak <= 1.3, `out: ${where}: jumps ${peak.toFixed(2)} high`);
        for (let r = BASKET_WALL - band; r <= BASKET_WALL + band; r += 0.001) {
          const y = wallJump(1 - (r - r0) / span, oa, ob, s.y, kh, 0);
          assert.ok(y >= BASKET_RIM, `out: ${where}: feet at ${y.toFixed(3)} over the wall (rim ${BASKET_RIM.toFixed(3)})`);
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 1000);
});

test('tapping as fast as the game allows never puts more baskets on screen than there are cushions', () => {
  for (const lv of [LEVELS[7], LEVELS[149], LEVELS[379], LEVELS[497]]) {
    const r = rig(lv);
    let refused = 0;
    let next = 0;
    // (500 s at most: the 40x40 finale with three cushions takes about 340 s since every bowl kitten eats)
    for (let step = 0; step < 30000 && next < lv.solution.length; step++) {
      // a tap every frame, accepted only when a cushion is empty on screen (as main.tapLane does)
      if (r.d.freeCushions() > 0) {
        const m = r.c.tap(lv.solution[next])!;
        r.d.play(m);
        next++;
      } else refused++;
      r.apply(r.d.update(1 / 60));
      const onCushions = r.d.baskets.filter((b) => b.tapAt <= r.d.now && b.leaveAt > r.d.now).length;
      assert.ok(onCushions <= r.c.slots, `${lv.id}: ${onCushions} baskets on ${r.c.slots} cushions`);
    }
    assert.equal(next, lv.solution.length, `${lv.id}: the solution could not be played through`);
    assert.ok(refused > 0, `${lv.id}: fast taps were never held back`);
    r.apply(r.d.drain());
    assert.equal(r.c.status, 'won');
    assert.ok(r.sameAsRules());
  }
});

test('peek marks exactly the blocks the tap then eats', () => {
  for (const lv of [LEVELS[2], LEVELS[60], LEVELS[250]]) {
    const c = new Controller(lv);
    for (const lane of lv.solution) {
      const p = c.peek(lane)!;
      const m = c.tap(lane)!;
      assert.deepEqual(p.bites.map((b) => `${b.x},${b.y}`), m.bites.map((b) => `${b.x},${b.y}`));
      assert.equal(p.wouldWait, !m.bites.some((b) => b.slot === m.slot && b.last));
    }
  }
});

test('stars follow GDD 6; boosters and Mama\'s cushion cap them at one', () => {
  const lv = LEVELS[0];
  const c = new Controller(lv);
  for (const lane of lv.solution) c.tap(lane);
  assert.equal(c.status, 'won');
  assert.equal(c.stars(), 3);
  const lent = new Controller(lv, { lent: true });
  assert.equal(lent.slots, lv.slots + 1);
  for (const lane of lv.solution) lent.tap(lane);
  assert.equal(lent.stars(), 1);
  const b = new Controller(lv);
  b.tap(lv.solution[0]);
  b.rewind();
  for (const lane of lv.solution) b.tap(lane);
  assert.equal(b.stars(), 1);
});

test('Mama\'s hint: tapping only what she points at wins; a win with a hint is worth two stars at most', () => {
  for (const i of [0, 7, 30, 99, 180, 260, 340, 420, LEVELS.length - 1]) {
    const lv = LEVELS[Math.min(i, LEVELS.length - 1)];
    const c = new Controller(lv);
    for (let n = 0; c.status === 'playing' && n < 400; n++) {
      const lane = c.hint(40000);
      assert.ok(lane >= 0, `${lv.id}: no hint after ${c.taps} taps`);
      c.tap(lane);
    }
    assert.equal(c.status, 'won', lv.id);
    const three = c.stars();
    // never a losing tap, no help: 2 stars at least (owner, 2026-11-29: a perfect run got 1 star)
    assert.ok(three >= 2, `${lv.id}: a win without help got ${three} star`);
    c.hintsUsed = 1;
    assert.equal(c.stars(), Math.min(2, three), lv.id);
  }
});

test('Treat Whistle: its kittens leap over the food in their way, never walk through it or wait for it', () => {
  let whistles = 0;
  let leaps = 0;
  for (const i of [130, 210, 260, 310, 360, 410]) {
    const lv = LEVELS[i];
    const c = new Controller(lv);
    const d = new Director(lv.w, lv.h, c.def.cells, c.slots, lv.lanes.length);
    const n = lv.w * lv.h;
    const initial = Uint8Array.from({ length: n }, (_, k) => (c.def.cells[k] ? 1 : 0));
    const gone = new Float64Array(n).map((_, k) => (initial[k] ? Infinity : -Infinity));
    let basket: VBasket | undefined;
    let at = 0;
    let lastPop = 0;
    const ev: DirEvent[] = [];
    const step = () => {
      ev.length = 0;
      d.update(1 / 60, ev);
      for (const e of ev) {
        if (e.type !== 'pop') continue;
        gone[e.y * lv.w + e.x] = e.t;
        if (e.basket === basket) lastPop = e.t;
      }
    };
    let next = 0;
    let last = -1;
    let t = 0;
    for (let k = 0; k < 200000 && next < lv.solution.length && !basket; k++) {
      t += 1 / 60;
      if (t - last >= 0.5 && d.freeCushions() > 0) {
        d.play(c.tap(lv.solution[next])!);
        next++;
        last = t;
      }
      step();
      for (const slot of c.waitingSlots()) {
        const b = d.basketOn(d.cushionOf(slot));
        if ((c.state.slots[slot]?.left ?? 0) < 4 || !b || b.homeAt > d.now) continue;
        basket = b;
        at = d.now;
        d.play(c.whistle(slot)!);
        break;
      }
    }
    if (!basket) continue;
    whistles++;
    for (let k = 0; k < 100000 && d.busy; k++) step();
    assert.ok(lastPop - at < 16, `${lv.id}: the whistled basket took ${(lastPop - at).toFixed(1)} s`);
    const pt = [0, 0, 0, 0];
    for (const k of basket.kittens) {
      for (const g of k.segs) {
        if ((g.k !== 'run' && g.k !== 'back' && g.k !== 'off') || g.t1 <= at || !g.path) continue;
        if (g.leap !== undefined) leaps++;
        for (let q = 0; q <= 40; q++) {
          const u = q / 40;
          alongPath(g.path, u, pt);
          if (g.leap !== undefined && pt[3] === g.leap) continue;
          if (u === 1 && g.k === 'run') continue;
          const [px, py] = d.pg.cellAt(pt[0], pt[1]);
          const x = px - d.pg.m;
          const y = py - d.pg.m;
          if (x < 0 || y < 0 || x >= lv.w || y >= lv.h || !initial[y * lv.w + x]) continue;
          const tt = g.t0 + (g.t1 - g.t0) * u;
          assert.ok(gone[y * lv.w + x] <= tt + 1e-6, `${lv.id}: a whistled kitten walks over block ${x},${y} at ${tt.toFixed(3)} (${g.k}) before it pops at ${gone[y * lv.w + x].toFixed(3)}`);
        }
      }
    }
  }
  assert.ok(whistles >= 4, `only ${whistles} whistles`);
  assert.ok(leaps > 0, 'no whistled kitten leapt');
});

function cellsOf(r: ReturnType<typeof rig>): Uint8Array {
  const { cells, geo } = r.c.state;
  const out = new Uint8Array(geo.w * geo.h);
  for (let y = 0; y < geo.h; y++) for (let x = 0; x < geo.w; x++) out[y * geo.w + x] = cells[(y + 1) * geo.pw + x + 1];
  return out;
}
