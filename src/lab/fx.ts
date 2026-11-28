/** Effects sandbox: every preset on a button; all=1 fires them all in a grid (for screenshots). */
import * as THREE from 'three';
import { createGround } from '../assets/art/ground.ts';
import { frameCamera } from '../assets/art/layout.ts';
import { type FxId, createVfx } from '../assets/art/vfx.ts';
import { FLAVOURS } from '../assets/palette.ts';
import type { LabContext, LabView } from './main.ts';

const IDS: FxId[] = ['fx.crumbs', 'fx.sugar', 'fx.popring', 'fx.splat', 'fx.sparkle', 'fx.heart', 'fx.sneeze', 'fx.zzz', 'fx.note', 'fx.land', 'fx.fullglow', 'fx.confetti', 'fx.shimmer', 'fx.starburst', 'fx.pawtrail', 'fx.whistle', 'fx.poof', 'fx.tap', 'fx.bonk'];

export function mount(ctx: LabContext): LabView {
  const ground = createGround(ctx.look);
  ground.setWorld(ctx.world);
  ground.setPicture(1, 1, 0.01, null);
  const fx = createVfx(ctx.look);
  ctx.scene.add(ground.object3d, fx.object3d);
  const row = document.createElement('div');
  row.className = 'row';
  let color = 8;
  const fire = (id: FxId, at = new THREE.Vector3(0, 0, 0)) => fx.emit(id, at, { color: FLAVOURS[color].block, scale: 1 });
  for (const id of IDS) {
    const b = document.createElement('button');
    b.textContent = id.slice(3);
    b.onclick = () => { color = (color % 12) + 1; fire(id, new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)); };
    row.append(b);
  }
  ctx.panel.append(row);
  let fired = false;
  const all = ctx.params.has('all');
  return {
    update(time) {
      fx.update(time);
      fx.ambient(ctx.world, time);
      if (all && !fired && time > 0) {
        fired = true;
        // emitted "0.18 s ago" so that a frozen frame shows them mid-flight
        fx.update(time - 0.18);
        IDS.forEach((id, i) => { if (id !== 'fx.confetti' && id !== 'fx.shimmer') { color = (i % 12) + 1; fire(id, new THREE.Vector3(((i % 4) - 1.5) * 2.6, 0, (Math.floor(i / 4) - 2) * 3 + 1)); } });
        fx.update(time);
      }
    },
    resize() {
      frameCamera(ctx.camera, ctx.aspect());
    },
  };
}
