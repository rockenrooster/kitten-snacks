/**
 * The beauty shot: a real level, part-way through its stored solution, staged exactly as the game
 * should show it, seen by the play camera. This picture is the visual target for the engineer.
 *
 * level=137     which level (1..500)   taps=<n>   how many taps of the solution have been played
 * symbols=1     colour-blind symbols          empty=1  picture only (no baskets or kittens)
 */
import * as THREE from 'three';
import { createBlockField } from '../assets/art/blocks.ts';
import { type CritterState, createCritters } from '../assets/art/critters.ts';
import { createGround } from '../assets/art/ground.ts';
import { BASKET_FLOOR, LAYOUT, basketFit, basketSeat, cellToWorld, frameCamera, kittenHeight, laneToWorld, slotToWorld } from '../assets/art/layout.ts';
import { CUSHION_STATE, createBadges, createBaskets, createCushions } from '../assets/art/props.ts';
import { createSet } from '../assets/art/sets.ts';
import levelsJson from '../assets/levels/levels.json';
import { LETTERS, type FoodMaterial } from '../assets/palette.ts';
import { type Bite, canTap, createState, tap, waiting } from '../sim/rules.ts';
import type { LabContext, LabView } from './main.ts';

interface LevelFile { id: string; world: number; w: number; h: number; rows: string[]; materials: Record<string, FoodMaterial>; slots: number; lanes: [string, number][][]; solution: number[] }

export function mount(ctx: LabContext): LabView {
  const levels = levelsJson as unknown as LevelFile[];
  // level=L137 or level=137; default: the 12th level of the chosen world's first chapter
  const want = ctx.params.get('level');
  const id = want ? (want.startsWith('L') ? want : `L${want.padStart(3, '0')}`) : `L${String((ctx.world - 1) * 20 + 12).padStart(3, '0')}`;
  const lv = levels.find((l) => l.id === id) ?? levels[0];
  const world = ctx.params.has('world') ? ctx.world : lv.world;
  const empty = ctx.params.has('empty');

  // play the stored solution part of the way with the real rules
  const state = createState({
    id: lv.id, w: lv.w, h: lv.h, slots: lv.slots,
    cells: lv.rows.flatMap((r) => [...r].map((ch) => LETTERS.indexOf(ch))),
    lanes: lv.lanes.map((l) => l.map(([letter, cap]) => ({ color: LETTERS.indexOf(letter), cap }))),
  });
  const taps = Math.min(lv.solution.length - 1, Number(ctx.params.get('taps') ?? Math.round(lv.solution.length * 0.4)));
  const eaten: Bite[] = [];
  for (let i = 0; i < taps; i++) tap(state, lv.solution[i], eaten);
  // the next tap is "happening now": its kittens are out on the picture
  const next = lv.solution[taps];
  const nowBasket = state.geo.lanes[next][state.head[next]];
  const nowBites: Bite[] = [];
  const before = waiting(state);
  if (!empty && canTap(state, next)) tap(state, next, nowBites);
  void before;

  const blocks = createBlockField(ctx.look);
  const ground = createGround(ctx.look);
  const set = createSet(ctx.look, world);
  ground.setWorld(world);
  blocks.setPicture(lv.rows, lv.materials, { time: -10 });
  if (ctx.params.get('symbols')) blocks.setSymbols(true);
  if (!empty) for (const b of eaten) blocks.pop(b.x, b.y, -10);
  // of the bites happening now, the first third are already gone, the rest are being eaten
  const done = Math.floor(nowBites.length * 0.3);
  if (!empty) nowBites.slice(0, done).forEach((b) => blocks.pop(b.x, b.y, -10));
  ground.setPicture(blocks.w, blocks.h, blocks.cell, blocks.occupancy);
  ground.setTray(empty ? 0 : lv.slots);
  ground.setLanes(empty ? 0 : lv.lanes.length);
  ctx.scene.add(ground.object3d, blocks.object3d, set.object3d);

  const kh = kittenHeight(blocks.cell);
  const fit = basketFit(kh);
  const beans = createCritters(ctx.look, 'bean', 320);
  const heroes = createCritters(ctx.look, 'hero', 16);
  const mama = createCritters(ctx.look, 'mama', 1);
  const baskets = createBaskets(ctx.look);
  const cushions = createCushions(ctx.look);
  const badges = createBadges();
  baskets.setWorld(world);
  cushions.setWorld(world);
  ctx.scene.add(beans.object3d, heroes.object3d, mama.object3d, baskets.object3d, cushions.object3d);
  ctx.look.overlay.add(badges.object3d);

  const v = new THREE.Vector3();
  const seat = new THREE.Vector3();
  const cast: (Omit<CritterState, 'time'> & { phase: number })[] = [];
  const tags: { x: number; y: number; z: number; value: number; color: number; waiting: boolean }[] = [];
  let nb = 0;
  const addBasket = (x: number, z: number, color: number, left: number, cap: number, isWaiting: boolean, clip = 'peek_knead') => {
    baskets.set(nb++, x, 0, z, color);
    const n = Math.min(fit, Math.ceil(cap / 3));
    for (let k = 0; k < n; k++) {
      basketSeat(k, n, seat);
      cast.push({ x: x + seat.x, y: seat.y, z: z + seat.z, yaw: Math.sin(k * 2.4) * 0.3, scale: kh, color, clip, phase: k * 0.37 + nb * 0.21 });
    }
    tags.push({ x, y: 0.5, z: z + 0.95, value: left, color, waiting: isWaiting });
  };

  if (!empty) {
    // cushions and what is on them
    const free = state.slots.filter((s) => !s).length;
    state.slots.forEach((s, i) => {
      slotToWorld(i, state.slots.length, v);
      cushions.set(i, v.x, 0, v.z, s ? CUSHION_STATE.busy : free === 1 ? CUSHION_STATE.last : CUSHION_STATE.free, s ? 0.72 : 1);
      if (s) addBasket(v.x, v.z, s.color, s.left, s.cap, true, 'look_up');
    });
    cushions.count = state.slots.length;
    // lanes: four rows are visible
    lv.lanes.forEach((_lane, li) => {
      const q = state.geo.lanes[li];
      for (let r = 0; r < 4 && state.head[li] + r < q.length; r++) {
        const b = q[state.head[li] + r];
        laneToWorld(li, lv.lanes.length, r, v);
        addBasket(v.x, v.z, b.color, b.cap, b.cap, false);
      }
    });
    // the kittens of the basket that was just tapped, out on the picture
    const pending = nowBites.slice(done);
    const eaters = Math.min(fit, Math.ceil(nowBasket.cap / 3), Math.max(1, pending.length));
    for (let k = 0; k < eaters && k < pending.length; k++) {
      const b = pending[k];
      cellToWorld(b.x, b.y, lv.w, lv.h, v);
      // stand on the open side of the block, facing it
      const open: [number, number][] = [[0, 1], [1, 0], [-1, 0], [0, -1]];
      const side = open.find(([dx, dy]) => !blocks.has(b.x + dx, b.y + dy)) ?? [0, 1];
      cast.push({
        x: v.x + side[0] * blocks.cell * 0.8, y: 0, z: v.z + side[1] * blocks.cell * 0.8,
        yaw: Math.atan2(-side[0], -side[1]), scale: kh, color: b.color, clip: ['nibble', 'nibble', 'wiggle', 'pounce', 'scamper'][k % 5], phase: k * 0.13, full: k * 0.2,
      });
      blocks.claim(b.x, b.y, true);
    }
  }
  baskets.count = nb;
  baskets.commit();
  cushions.commit();
  beans.count = cast.length;
  mama.count = 1;
  heroes.count = 0;

  return {
    update(time) {
      blocks.update(time);
      set.update(time);
      cast.forEach((k, i) => beans.set(i, { ...k, time: time + k.phase }));
      beans.commit();
      heroes.commit();
      mama.set(0, { x: LAYOUT.mama.x, y: LAYOUT.mama.y, z: LAYOUT.mama.z, yaw: -0.45, scale: 2.5, color: 12, clip: 'look_down', time });
      mama.commit();
      badges.begin();
      for (const t of tags) {
        badges.basket(t.x, t.y, t.z, t.value, t.color, 0.44);
        if (t.waiting) badges.waiting(t.x + 0.55, 1.5 + BASKET_FLOOR, t.z - 0.9, t.color, 0.34);
      }
      badges.end();
    },
    resize() {
      frameCamera(ctx.camera, ctx.aspect());
    },
  };
}
