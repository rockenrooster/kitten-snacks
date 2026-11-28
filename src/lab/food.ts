/** Food materials: twelve patches, one per colour, cycling through the eight materials, seen low and close. */
import { createBlockField } from '../assets/art/blocks.ts';
import { createGround } from '../assets/art/ground.ts';
import { FOOD_MATERIALS, type FoodMaterial, LETTERS } from '../assets/palette.ts';
import type { LabContext, LabView } from './main.ts';

export function mount(ctx: LabContext): LabView {
  ctx.look.fx.tilt = 0;
  const rows: string[] = [];
  const mats: Record<string, FoodMaterial> = {};
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 3; k++) rows.push([0, 1, 2].map((c) => LETTERS[1 + r * 3 + c].repeat(3)).join('.'));
    if (r < 3) rows.push('.'.repeat(11));
  }
  for (let i = 0; i < 12; i++) mats[LETTERS[i + 1]] = FOOD_MATERIALS[i % 8];
  const blocks = createBlockField(ctx.look);
  const ground = createGround(ctx.look);
  ground.setWorld(ctx.world);
  blocks.setPicture(rows, mats, { time: 0, dropIn: !ctx.params.has('t') });
  if (ctx.params.get('symbols')) blocks.setSymbols(true);
  ground.setPicture(blocks.w, blocks.h, blocks.cell, blocks.occupancy);
  ctx.scene.add(ground.object3d, blocks.object3d);

  const row = document.createElement('div');
  row.className = 'row';
  row.textContent = FOOD_MATERIALS.map((m, i) => `${LETTERS[i + 1]}${i + 9 <= 12 ? '/' + LETTERS[i + 9] : ''} ${m}`).join(' · ');
  const pop = document.createElement('button');
  pop.textContent = 'eat one';
  let n = 0;
  let now = 0;
  pop.onclick = () => {
    const x = n % blocks.w, y = Math.floor(n / blocks.w) % blocks.h;
    n += 5;
    if (blocks.has(x, y)) { blocks.pop(x, y, now); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blocks.wobble(x + dx, y + dy, now + 0.03); }
  };
  row.append(pop);
  ctx.panel.append(row);
  return {
    update(time) {
      now = time;
      blocks.update(time);
    },
    resize() {
      const cam = ctx.camera;
      cam.fov = 30; cam.aspect = ctx.aspect(); cam.near = 0.5; cam.far = 200;
      const low = ctx.params.has('low');
      cam.position.set(low ? 5 : 0, low ? 5.5 : 19, low ? 9 : 16);
      cam.lookAt(0, 0, -2);
      cam.updateProjectionMatrix();
    },
  };
}
