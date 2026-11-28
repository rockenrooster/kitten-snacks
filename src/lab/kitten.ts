/**
 * Kitten turntable and animation viewer.
 * show=one (default) | colors | clips | mama | sizes | icon     kind=hero|bean     clip=<id>     color=1..12
 * show=icon is the app icon scene: a kitten peeking over a frosted block (crop the middle square).
 * spin=0 stops the turntable, yaw=<radians> fixes the heading.
 */
import * as THREE from 'three';
import { type CritterKind, createCritters } from '../assets/art/critters.ts';
import { createGround } from '../assets/art/ground.ts';
import { KITTEN_CLIPS, MAMA_CLIPS } from '../assets/art/kittenClips.ts';
import { BASKET_FLOOR } from '../assets/art/layout.ts';
import { createBaskets } from '../assets/art/props.ts';
import type { LabContext, LabView } from './main.ts';

export function mount(ctx: LabContext): LabView {
  const P = ctx.params;
  const show = P.get('show') ?? 'one';
  const kind = (show === 'mama' ? 'mama' : P.get('kind') ?? 'hero') as CritterKind;
  const clipParam = P.get('clip');
  const color = Number(P.get('color') ?? (P.get('show') === 'mama' ? 12 : 8));
  const spin = P.get('spin') !== '0';
  const fixedYaw = P.has('yaw') ? Number(P.get('yaw')) : null;

  if (show !== 'sizes') ctx.look.fx.tilt = 0;
  const ground = createGround(ctx.look);
  ground.setWorld(ctx.world);
  ground.setPicture(1, 1, 0.01, null);
  ground.object3d.position.z = 2; // keep the serving board out of the picture
  const crowd = createCritters(ctx.look, kind, 64);
  ctx.scene.add(ground.object3d, crowd.object3d);
  const clips = kind === 'mama' ? MAMA_CLIPS : KITTEN_CLIPS;

  // where each critter stands: x, z, colour, clip
  const cast: { x: number; z: number; color: number; clip: string; scale: number }[] = [];
  let camPos = new THREE.Vector3(0, 1.25, 3.4);
  let camAt = new THREE.Vector3(0, 0.48, 0);
  if (show === 'colors') {
    for (let i = 0; i < 12; i++) cast.push({ x: ((i % 3) - 1) * 1.1, z: 8 + (Math.floor(i / 3) - 1.5) * 1.3, color: i + 1, clip: clipParam ?? 'idle', scale: 1 });
    camPos = new THREE.Vector3(0, 7.4, 17.4); camAt = new THREE.Vector3(0, 0.3, 8);
  } else if (show === 'clips') {
    clips.forEach((c, i) => cast.push({ x: ((i % 4) - 1.5) * 1.05, z: 8 + (Math.floor(i / 4) - 2) * 1.45, color: (i % 12) + 1, clip: c.id, scale: 1 }));
    camPos = new THREE.Vector3(0, 9.5, 19.5); camAt = new THREE.Vector3(0, 0.3, 8);
  } else if (show === 'sizes') {
    // the real sizes of the game, seen by the play camera: 7, 12, 16, 20, 24 and 26 columns
    [1.0, 1.0, 0.93, 0.74, 0.62, 0.57].forEach((s, i) => { for (let k = 0; k < 4; k++) cast.push({ x: (k - 1.5) * 1.5 + 0, z: -6 + i * 2.4, color: ((i * 4 + k) % 12) + 1, clip: ['idle', 'scamper', 'nibble', 'look_up'][k], scale: s }); });
  } else if (show === 'icon') {
    // the game's signature picture: a kitten kneading the rim of its basket
    const baskets = createBaskets(ctx.look, 1);
    baskets.setWorld(ctx.world);
    baskets.set(0, 0, 0, 0, 8);
    baskets.count = 1;
    baskets.commit();
    ctx.scene.add(baskets.object3d);
    cast.push({ x: 0, z: 0.1, color: Number(P.get('color') ?? 2), clip: 'peek_knead', scale: 0.95 });
    camPos = new THREE.Vector3(0, 2.5, 4.4); camAt = new THREE.Vector3(0, 0.78, 0);
  } else {
    cast.push({ x: 0, z: 0, color, clip: clipParam ?? clips[0].id, scale: kind === 'mama' ? 1.6 : 1 });
    if (kind === 'mama') { camPos = new THREE.Vector3(0, 3.2, 9.5); camAt = new THREE.Vector3(0, 0.7, 0); }
  }
  crowd.count = cast.length;

  // a small picker
  if (show === 'one' || show === 'mama') {
    const row = document.createElement('div');
    row.className = 'row';
    for (const c of clips) {
      const b = document.createElement('button');
      b.textContent = c.id;
      b.onclick = () => { cast[0].clip = c.id; t0 = now; };
      row.append(b);
    }
    ctx.panel.append(row);
  }
  let now = 0;
  let t0 = 0;

  return {
    update(time) {
      now = time;
      cast.forEach((k, i) => {
        const info = crowd.clips[k.clip];
        const local = info && !info.loop ? (time - t0) % (info.duration + 0.6) : time;
        crowd.set(i, {
          x: k.x, y: show === 'icon' ? BASKET_FLOOR : 0, z: k.z, scale: k.scale, color: k.color, clip: k.clip, time: local,
          yaw: fixedYaw ?? (cast.length === 1 && spin ? time * 0.6 : 0), full: Number(P.get('full') ?? 0),
        });
      });
      crowd.commit();
    },
    resize() {
      if (show === 'sizes') {
        import('../assets/art/layout.ts').then((m) => m.frameCamera(ctx.camera, ctx.aspect()));
        return;
      }
      ctx.camera.fov = 30;
      ctx.camera.aspect = ctx.aspect();
      ctx.camera.near = 0.3;
      ctx.camera.far = 200;
      ctx.camera.position.copy(camPos);
      ctx.camera.lookAt(camAt);
      ctx.camera.updateProjectionMatrix();
    },
  };
}
