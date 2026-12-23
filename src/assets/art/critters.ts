/**
 * Kittens and Mama (art bible section 5): meshes built from blended ellipsoids, a pose texture
 * baked from the clips, the fur and face shader, and the instanced crowd.
 *
 *   const kittens = createCritters(look, 'bean', 320);
 *   kittens.set(i, { x, y, z, yaw, scale, color, clip: 'scamper', time });   kittens.count = n;
 *
 * Mesh contract (for anyone replacing the mesh): attributes position, normal, aPart (0 body,
 * 1 head, 2-3 ears, 4 tail, 5-8 paws), aFace (position in head space, in head radii), aMark
 * (cream, pink) and aAo. Unit: the critter's standing height is 1. It faces +z.
 */
import * as THREE from 'three';
import { FRIENDS } from '../friends.ts';
import { FLAVOURS, KITTEN } from '../palette.ts';
import { type Clip, FPS, KITTEN_CLIPS, MAMA_CLIPS, PART, PART_COUNT, type Pose, type Xf, newPose, resetPose } from './kittenClips.ts';
import { DRESS_FS, DRESS_KINDS, DRESS_STRIPED, DRESS_TINTS, DRESS_VS, buildDressGeometry } from './dress.ts';
import { GLSL_DEPTH_FS, GLSL_HEAD_FS, GLSL_HEAD_VS, GLSL_LIGHT } from './lighting.ts';
import type { Look } from './look.ts';

type V3 = [number, number, number];
interface Prim {
  part: number;
  c: V3;
  r: V3;
  rot?: V3;
  seg: [number, number];
  /** 0 = ellipsoid, > 0 = tapers toward +y by this much (ears) */
  taper?: number;
  cream?: (p: THREE.Vector3, local: THREE.Vector3) => number;
  pink?: (p: THREE.Vector3, local: THREE.Vector3) => number;
}
export interface CritterSpec {
  prims: Prim[];
  pivots: V3[];
  rootPivot: V3;
  headC: V3;
  headR: number;
  clips: Clip[];
  /** face scale: eyes drawn this much larger */
  eyeScale: number;
  /** draw nose, mouth and whiskers (they fade in as the head gets big enough on screen to hold them) */
  detail: boolean;
  /** fur shells: count and length in body units (0 = none) */
  shells: number;
  furLen: number;
  /** Mama: the part `pawBL` is the tip of her tail and rides on the part `tail` (she has no hind paws to show) */
  tailTip?: boolean;
  /** radius of the blob shadow in body units */
  blob: number;
}

const ss = THREE.MathUtils.smoothstep;
const mirror = (v: V3): V3 => [-v[0], v[1], v[2]];

/** Every coat: the twelve flavours (ids 1..12, 0 unused), then the friends (FRIEND_COLOR on). */
const COATS = FLAVOURS.length + FRIENDS.length;

/** `q` 0 = hero, 1 = bean (swarm), 2 = bean for the low tier, 3 = the same where kittens are tiny (big pictures). */
export function kittenSpec(q: 0 | 1 | 2 | 3): CritterSpec {
  const bean = q > 0;
  const hr = bean ? 0.34 : 0.3;
  const headC: V3 = [0, bean ? 0.56 : 0.58, 0.14];
  // (tiny: a ring less, a side less, never fewer than four round and two down)
  const seg = (hero: [number, number], mid: [number, number], low: [number, number]): [number, number] =>
    (q === 0 ? hero : q === 1 ? mid : q === 2 ? low : [Math.max(4, low[0] - 1), Math.max(2, low[1] - 1)]);
  const earH = bean ? 0.15 : 0.12;
  const earBase: V3 = [0.2, headC[1] + hr * 0.6, 0.07];
  const prims: Prim[] = [
    { part: PART.body, c: [0, bean ? 0.22 : 0.24, -0.02], r: bean ? [0.2, 0.185, 0.235] : [0.22, 0.2, 0.26], seg: seg([16, 12], [8, 6], [6, 5]),
      cream: (p) => ss(p.z, -0.02, 0.12) * ss(-p.y, -0.36, -0.2) },
    { part: PART.head, c: headC, r: [hr * 1.08, hr * 0.92, hr], seg: seg([24, 16], [10, 8], [9, 6]),
      cream: (p) => ss(p.z, headC[2] + hr * 0.45, headC[2] + hr * 0.8) * ss(-p.y, -(headC[1] - hr * 0.05), -(headC[1] - hr * 0.5)) },
  ];
  if (!bean) {
    prims.push(
      { part: PART.head, c: [0.2, 0.5, 0.25], r: [0.12, 0.1, 0.11], seg: [10, 8] },
      { part: PART.head, c: [-0.2, 0.5, 0.25], r: [0.12, 0.1, 0.11], seg: [10, 8] },
      { part: PART.head, c: [0, 0.5, 0.39], r: [0.1, 0.075, 0.075], seg: [10, 8], cream: () => 1 },
    );
  }
  for (const side of [1, -1]) {
    prims.push({
      part: side > 0 ? PART.earL : PART.earR, c: [(earBase[0] + 0.035) * side, earBase[1] + earH * 0.62, earBase[2]], r: [0.15 * (bean ? 1.25 : 1), earH, 0.055 * (bean ? 1.4 : 1)],
      rot: [-0.1, 0, -0.5 * side], seg: seg([12, 7], [6, 4], [5, 3]), taper: 0.92,
      pink: (_p, l) => ss(l.z, 0.2, 0.7) * ss(-Math.abs(l.x), -0.62, -0.3) * ss(-l.y, -0.55, -0.1) * ss(l.y, -0.95, -0.5),
    });
  }
  const tailLen = bean ? 0.13 : 0.125;
  prims.push({
    part: PART.tail, c: [0, 0.3 + tailLen * 0.62, -0.27 - tailLen * 0.52], r: [0.05 * (bean ? 1.35 : 1), tailLen, 0.05 * (bean ? 1.35 : 1)], rot: [-0.7, 0, 0],
    seg: seg([8, 8], [5, 4], [4, 3]), cream: (_p, l) => ss(l.y, 0.25, 0.6),
  });
  const paw = (part: number, c: V3, r: V3): Prim => ({ part, c, r, seg: seg([10, 7], [5, 4], [4, 3]), cream: (_p, l) => ss(l.z - l.y * 0.6, -0.1, 0.6) });
  prims.push(paw(PART.pawFL, [0.11, 0.065, 0.15], [0.075, 0.07, 0.095]), paw(PART.pawFR, [-0.11, 0.065, 0.15], [0.075, 0.07, 0.095]));
  if (q < 2) prims.push(paw(PART.pawBL, [0.13, 0.065, -0.12], [0.08, 0.07, 0.1]), paw(PART.pawBR, [-0.13, 0.065, -0.12], [0.08, 0.07, 0.1]));
  const pivots: V3[] = [];
  pivots[PART.body] = [0, 0.24, 0];
  pivots[PART.head] = [0, 0.42, 0.08];
  pivots[PART.earL] = earBase;
  pivots[PART.earR] = mirror(earBase);
  pivots[PART.tail] = [0, 0.28, -0.25];
  pivots[PART.pawFL] = [0.11, 0.15, 0.13];
  pivots[PART.pawFR] = [-0.11, 0.15, 0.13];
  pivots[PART.pawBL] = [0.13, 0.15, -0.1];
  pivots[PART.pawBR] = [-0.13, 0.15, -0.1];
  return { prims, pivots, rootPivot: [0, 0.24, 0], headC, headR: hr, clips: KITTEN_CLIPS, eyeScale: bean ? 1.3 : 1, detail: true, shells: 0, furLen: 0.03, blob: 0.34 };
}

/**
 * A long-haired grown cat lying in a loaf. Unit: her height at the ears is about 1. Reworked 2026-11-28 (owner: "Mamas
 * model needs lots of work"): a bread-loaf body with shoulders and a fluffy bib, a bigger head raised on a neck so the
 * camera sees her face, larger ears, a round muzzle and cheek tufts, oval paws tucked under her chest, and one smooth
 * tail that tapers round her side to a cream tip.
 */
export function mamaSpec(): CritterSpec {
  const headC: V3 = [0, 0.7, 0.56];
  const hr = 0.285;
  const earBase: V3 = [0.17, 0.9, 0.52];
  const prims: Prim[] = [
    // the loaf, her shoulders, the bib, the haunches (overlapping well: no crease along the belly)
    { part: PART.body, c: [0, 0.29, -0.06], r: [0.35, 0.29, 0.6], seg: [24, 16], cream: (p) => ss(p.z, 0.12, 0.44) * ss(-p.y, -0.52, -0.22) },
    { part: PART.body, c: [0, 0.37, 0.2], r: [0.31, 0.27, 0.32], seg: [18, 12], cream: (p) => ss(p.z, 0.3, 0.5) * ss(-p.y, -0.62, -0.3) },
    { part: PART.body, c: [0, 0.38, 0.43], r: [0.27, 0.28, 0.2], seg: [16, 12], cream: (p) => ss(p.z, 0.36, 0.56) },
    { part: PART.body, c: [0.2, 0.22, -0.36], r: [0.21, 0.21, 0.31], seg: [14, 10] },
    { part: PART.body, c: [-0.2, 0.22, -0.36], r: [0.21, 0.21, 0.31], seg: [14, 10] },
    // the neck under the head, then the head, the cheek tufts, the muzzle
    { part: PART.head, c: [0, 0.55, 0.47], r: [0.2, 0.17, 0.17], seg: [12, 9], cream: (p) => ss(p.z, 0.5, 0.62) },
    { part: PART.head, c: headC, r: [hr * 1.12, hr * 0.95, hr], seg: [26, 18], cream: (p) => ss(p.z, headC[2] + hr * 0.42, headC[2] + hr * 0.82) * ss(-p.y, -(headC[1] - hr * 0.02), -(headC[1] - hr * 0.5)) },
    { part: PART.head, c: [0.21, 0.62, 0.62], r: [0.13, 0.11, 0.11], rot: [0, 0, 0.4], seg: [12, 8], cream: (p) => ss(-p.y, -0.66, -0.56) },
    { part: PART.head, c: [-0.21, 0.62, 0.62], r: [0.13, 0.11, 0.11], rot: [0, 0, -0.4], seg: [12, 8], cream: (p) => ss(-p.y, -0.66, -0.56) },
    { part: PART.head, c: [0, 0.625, 0.8], r: [0.1, 0.075, 0.07], seg: [12, 8], cream: () => 1 },
  ];
  for (const side of [1, -1]) {
    prims.push({
      part: side > 0 ? PART.earL : PART.earR, c: [earBase[0] * side, earBase[1] + 0.12, earBase[2]], r: [0.12, 0.16, 0.05], rot: [-0.12, 0, -0.24 * side], seg: [12, 8], taper: 0.85,
      pink: (_p, l) => ss(l.z, 0.2, 0.7) * ss(-Math.abs(l.x), -0.62, -0.3) * ss(-l.y, -0.55, -0.1) * ss(l.y, -0.95, -0.5),
    });
  }
  // one tail: eight overlapping puffs from her rump round her side toward the front paws, thinner toward a cream tip
  const tailAt = (u: number): V3 => [0.37 + 0.06 * Math.sin(Math.PI * u) - 0.05 * u * u, 0.12 + 0.025 * Math.sin(Math.PI * u), -0.56 + u * 0.98];
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    const rr = 0.13 - 0.045 * u;
    prims.push({ part: i >= 5 ? PART.pawBL : PART.tail, c: tailAt(u), r: [rr, rr * 0.95, rr * 1.25], seg: [10, 7], cream: () => (i >= 7 ? 1 : i === 6 ? 0.5 : 0) });
  }
  prims.push(
    { part: PART.pawFL, c: [0.13, 0.065, 0.56], r: [0.08, 0.06, 0.15], seg: [10, 7], cream: () => 1 },
    { part: PART.pawFR, c: [-0.13, 0.065, 0.56], r: [0.08, 0.06, 0.15], seg: [10, 7], cream: () => 1 },
  );
  const pivots: V3[] = [];
  pivots[PART.body] = [0, 0.3, 0];
  pivots[PART.head] = [0, 0.52, 0.44];
  pivots[PART.earL] = earBase;
  pivots[PART.earR] = mirror(earBase);
  pivots[PART.tail] = tailAt(0);
  pivots[PART.pawFL] = [0.13, 0.1, 0.46];
  pivots[PART.pawFR] = [-0.13, 0.1, 0.46];
  pivots[PART.pawBL] = tailAt(4.5 / 7);   // the tail's tip: the joint between its fifth and sixth puff
  pivots[PART.pawBR] = [-0.2, 0.1, -0.3];
  return { prims, pivots, rootPivot: [0, 0.3, 0], headC, headR: hr, tailTip: true, clips: MAMA_CLIPS, eyeScale: 0.92, detail: true, shells: 0, furLen: 0.06, blob: 0.64 };
}

// ---- mesh ---------------------------------------------------------------------------------------

export function buildCritterGeometry(spec: CritterSpec): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], part: number[] = [], face: number[] = [], mark: number[] = [], aoArr: number[] = [], idx: number[] = [];
  const inv = spec.prims.map((pr) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(pr.rot ?? [0, 0, 0]))).invert());
  const q = new THREE.Vector3();
  // distance to the smooth union of all the ellipsoids: gives seamless normals and the baked occlusion
  const sdf = (p: THREE.Vector3): number => {
    let d = 1e9;
    for (let i = 0; i < spec.prims.length; i++) {
      const pr = spec.prims[i];
      q.set(p.x - pr.c[0], p.y - pr.c[1], p.z - pr.c[2]).applyMatrix4(inv[i]);
      const k0 = Math.hypot(q.x / pr.r[0], q.y / pr.r[1], q.z / pr.r[2]);
      const k1 = Math.hypot(q.x / (pr.r[0] * pr.r[0]), q.y / (pr.r[1] * pr.r[1]), q.z / (pr.r[2] * pr.r[2]));
      const e = k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -Math.min(...pr.r);
      const h = Math.max(0.05 - Math.abs(d - e), 0) / 0.05;
      d = Math.min(d, e) - h * h * 0.05 * 0.25;
    }
    return d;
  };
  const v = new THREE.Vector3(), l = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();
  spec.prims.forEach((pr) => {
    const [su, sv] = pr.seg;
    const base = pos.length / 3;
    const rotM = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(pr.rot ?? [0, 0, 0])));
    for (let j = 0; j <= sv; j++) {
      const phi = (j / sv) * Math.PI;
      for (let i = 0; i <= su; i++) {
        const th = (i / su) * Math.PI * 2;
        l.set(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
        const tp = pr.taper ? 1 - pr.taper * (l.y * 0.5 + 0.5) ** 1.3 : 1;
        v.set(l.x * pr.r[0] * tp, l.y * pr.r[1], l.z * pr.r[2] * (pr.taper ? 0.6 + 0.4 * tp : 1)).applyMatrix4(rotM);
        v.x += pr.c[0]; v.y += pr.c[1]; v.z += pr.c[2];
        const e = 0.004;
        n.set(
          sdf(t.set(v.x + e, v.y, v.z)) - sdf(t.set(v.x - e, v.y, v.z)),
          sdf(t.set(v.x, v.y + e, v.z)) - sdf(t.set(v.x, v.y - e, v.z)),
          sdf(t.set(v.x, v.y, v.z + e)) - sdf(t.set(v.x, v.y, v.z - e)),
        );
        if (pr.taper || n.lengthSq() < 1e-12) n.copy(l).applyMatrix4(rotM); // ears keep their own normals: they are thin
        n.normalize();
        let occ = 0;
        [0.03, 0.07, 0.13].forEach((d, k) => { occ += Math.max(0, d - sdf(t.copy(v).addScaledVector(n, d))) * [1, 0.6, 0.35][k]; });
        pos.push(v.x, v.y, v.z);
        nor.push(n.x, n.y, n.z);
        part.push(pr.part);
        face.push((v.x - spec.headC[0]) / spec.headR, (v.y - spec.headC[1]) / spec.headR, (v.z - spec.headC[2]) / spec.headR);
        mark.push(pr.cream ? THREE.MathUtils.clamp(pr.cream(v, l), 0, 1) : 0, pr.pink ? THREE.MathUtils.clamp(pr.pink(v, l), 0, 1) : 0);
        aoArr.push(THREE.MathUtils.clamp(1 - occ * 9, 0.3, 1));
      }
    }
    for (let j = 0; j < sv; j++) {
      for (let i = 0; i < su; i++) {
        const a = base + j * (su + 1) + i, b = a + su + 1;
        if (j > 0) idx.push(a, a + 1, b);
        if (j < sv - 1) idx.push(a + 1, b + 1, b);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 3));
  g.setAttribute('aMark', new THREE.Float32BufferAttribute(mark, 2));
  g.setAttribute('aAo', new THREE.Float32BufferAttribute(aoArr, 1));
  g.setIndex(idx);
  return g;
}

// ---- pose texture -------------------------------------------------------------------------------

export interface ClipInfo { row: number; frames: number; duration: number; loop: boolean }
const TEX_W = PART_COUNT * 3 + 1;

export function bakeClips(spec: CritterSpec): { texture: THREE.DataTexture; clips: Record<string, ClipInfo>; data: Float32Array } {
  const clips: Record<string, ClipInfo> = {};
  let rows = 0;
  for (const c of spec.clips) {
    const frames = Math.max(1, Math.round(c.duration * FPS));
    clips[c.id] = { row: rows, frames, duration: c.duration, loop: c.loop };
    rows += frames + 1; // one extra row so that "row + 1" always exists
  }
  const data = new Float32Array(TEX_W * rows * 4);
  const pose: Pose = newPose();
  const m = new THREE.Matrix4(), a = new THREE.Matrix4(), root = new THREE.Matrix4(), headM = new THREE.Matrix4(), tailM = new THREE.Matrix4();
  const local = (x: Xf, pv: V3, out: THREE.Matrix4): THREE.Matrix4 => {
    out.makeTranslation(pv[0] + x.x, pv[1] + x.y, pv[2] + x.z);
    out.multiply(a.makeRotationFromEuler(new THREE.Euler(x.rx, x.ry, x.rz, 'ZYX')));
    out.multiply(a.makeScale(x.sx, x.sy, x.sz));
    return out.multiply(a.makeTranslation(-pv[0], -pv[1], -pv[2]));
  };
  for (const c of spec.clips) {
    const info = clips[c.id];
    for (let f = 0; f <= info.frames; f++) {
      const time = c.loop ? ((f % info.frames) / info.frames) * c.duration : Math.min(f / FPS, c.duration);
      resetPose(pose);
      c.pose(time, pose);
      const r = pose.root, rp = spec.rootPivot;
      root.makeTranslation(r.x + rp[0], r.y + rp[1], r.z + rp[2]);
      root.multiply(a.makeRotationFromEuler(new THREE.Euler(r.rx, r.ry, r.rz, 'ZYX')));
      root.multiply(a.makeTranslation(-rp[0], -rp[1], -rp[2]));
      root.multiply(a.makeScale(r.sx, r.sy, r.sz));
      local(pose.parts[PART.head], spec.pivots[PART.head], headM);
      local(pose.parts[PART.tail], spec.pivots[PART.tail], tailM);
      const row = info.row + f;
      for (let p = 0; p < PART_COUNT; p++) {
        local(pose.parts[p], spec.pivots[p], m);
        if (p === PART.earL || p === PART.earR) m.premultiply(headM);
        if (spec.tailTip && p === PART.pawBL) m.premultiply(tailM);
        m.premultiply(root);
        const e = m.elements; // column-major
        const o = (row * TEX_W + p * 3) * 4;
        data.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], o);
      }
      data.set([pose.eyes, pose.mouth, 0, 0], (row * TEX_W + PART_COUNT * 3) * 4);
    }
  }
  // half floats: exact to a fiftieth of a pixel, half the memory, and the graphics chip blends two frames in one look
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const texture = new THREE.DataTexture(half, TEX_W, rows, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, clips, data };
}

// ---- shaders ------------------------------------------------------------------------------------

const VS = /* glsl */ `${GLSL_HEAD_VS}
precision highp sampler2D;
in vec3 position; in vec3 normal; in float aPart; in vec3 aFace; in vec2 aMark; in float aAo;
in vec4 iXform;   // world x, y, z, heading
in vec4 iAnim;    // pose row A, pose row B, blend A -> B, size
in vec4 iLook;    // colour id, belly fullness, eye override (-1 = from the clip), seed
uniform sampler2D uPose;
uniform vec3 uFur[${COATS}]; uniform vec3 uDeepC[${COATS}]; uniform vec4 uCoat[${COATS}];
uniform vec4 uMarkC[${COATS}];   // the second colour, and how it lies (friends.ts PATTERN; 0: a flavour's plain coat)
uniform float uShell, uFurLen, uTime;
out vec3 vWorld; out vec3 vNormal; out vec3 vRest; out vec3 vFace; out vec2 vMark; out float vAo; out float vPart;
out vec3 vFur; out vec3 vDeepC; out vec4 vCoat; out vec4 vLook; flat out vec4 vMarkC;
void poseAt(float row, int part, out vec4 a, out vec4 b, out vec4 c){
  // between two frames of the clip: the texture is blended down its rows, each matrix row in the middle of its texel
  vec2 t = 1.0 / vec2(textureSize(uPose, 0)); vec2 p = (vec2(float(part * 3), row) + 0.5) * t;
  a = textureLod(uPose, p, 0.0); b = textureLod(uPose, p + vec2(t.x, 0.0), 0.0); c = textureLod(uPose, p + vec2(2.0 * t.x, 0.0), 0.0);
}
void main(){
  int part = int(aPart + 0.5);
  float full = iLook.y;
  vec3 p = position;
  // a full belly: the body rounds out, the head settles
  if (part == 0) { p.x *= 1.0 + 0.32 * full; p.z = (p.z + 0.02) * (1.0 + 0.22 * full) - 0.02; p.y = (p.y - 0.06) * (1.0 + 0.1 * full) + 0.06; }
  else if (part < 4) p.y -= 0.02 * full;
  vec4 a, b, c;
  poseAt(iAnim.x, part, a, b, c);
  if (iAnim.z > 0.001) { vec4 a2, b2, c2; poseAt(iAnim.y, part, a2, b2, c2); a = mix(a, a2, iAnim.z); b = mix(b, b2, iAnim.z); c = mix(c, c2, iAnim.z); }
  vec4 p4 = vec4(p, 1.0);
  vec3 q = vec3(dot(a, p4), dot(b, p4), dot(c, p4));
  vec3 n = normalize(vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal)));
  // fur is shorter on the face so the features stay crisp
  float faceShort = part == 1 ? mix(1.0, 0.3, smoothstep(0.25, 0.75, aFace.z)) : 1.0;
  q += n * uShell * uFurLen * faceShort;
  float cy = cos(iXform.w), sy = sin(iXform.w);
  vec3 wp = iXform.xyz + vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z) * iAnim.w;
  vWorld = wp; vNormal = vec3(cy * n.x + sy * n.z, n.y, -sy * n.x + cy * n.z);
  vRest = position; vFace = aFace; vMark = aMark; vAo = aAo; vPart = aPart;
  int id = int(iLook.x + 0.5);
  vFur = uFur[id]; vDeepC = uDeepC[id]; vCoat = uCoat[id]; vMarkC = uMarkC[id];
  vec4 fc = texelFetch(uPose, ivec2(${PART_COUNT * 3}, int(iAnim.x)), 0);
  // blinking: each kitten on its own clock
  float blink = step(0.965, fract(uTime / (2.6 + fract(iLook.w * 0.37) * 3.2) + iLook.w));
  float eyes = iLook.z >= 0.0 ? iLook.z : (fc.x < 0.5 && blink > 0.5 ? 1.0 : fc.x);
  vLook = vec4(full, eyes, fc.y, iLook.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vRest; in vec3 vFace; in vec2 vMark; in float vAo; in float vPart;
in vec3 vFur; in vec3 vDeepC; in vec4 vCoat; in vec4 vLook; flat in vec4 vMarkC;
uniform vec3 uCream, uPink, uBlush, uEye, uPoint, uMouth;
uniform float uEyeScale, uDetail, uShell;
void main(){
  vec3 n = normalize(vNormal);
  float isHead = step(0.5, vPart) * step(vPart, 1.5);
  float px = max(fwidth(vFace.x), fwidth(vFace.y));               // how much of the face one pixel covers
  vec3 glow = vec3(0.0);
  // ---- coat ----
  vec3 fur = vFur;
  float back = smoothstep(0.26, 0.42, vRest.y + abs(vRest.x) * 0.25 - vRest.z * 0.12);
  if (vCoat.x > 0.0) {
    float st = smoothstep(0.3, 0.7, sin(vRest.z * 46.0 + vRest.x * 7.0 + sin(vRest.y * 21.0) * 0.7) * 0.5 + 0.5);
    fur = mix(fur, fur * 0.66, st * back * vCoat.x * 0.85);
  }
  float cream = vMark.x * min(vCoat.w, 1.0);
  cream = max(cream, vMark.x * step(1.01, vCoat.w));
  if (vCoat.y > 0.0) cream = max(cream, smoothstep(0.5, 0.58, vnoise3(vRest * 5.5 + vLook.w * 3.1)) * vCoat.y);
  float ext = step(1.5, vPart);                                   // ears, tail, paws
  float maskZone = isHead * step(0.0, vFace.z) * (1.0 - smoothstep(0.35, 0.8, length(vFace.xy - vec2(0.0, -0.12))));
  int pat = int(vMarkC.a + 0.5);
  if (pat > 0) {                                                  // a friend's coat (src/assets/friends.ts)
    vec3 mk = vMarkC.rgb, r = vRest;
    if (pat == 1) {                                               // calico: patches of two kinds
      fur = mix(fur, mk, smoothstep(0.5, 0.55, vnoise3(r * 4.6 + vLook.w * 9.0)));
      fur = mix(fur, mk * 0.2, smoothstep(0.58, 0.63, vnoise3(r * 4.6 + vLook.w * 9.0 + 19.7)));
    } else if (pat == 2) {                                        // round spots
      fur = mix(fur, mk, smoothstep(0.6, 0.67, vnoise3(r * 10.5 + vLook.w * 9.0)));
    } else if (pat == 3) {                                        // bold stripes over the back and the brow
      fur = mix(fur, mk, smoothstep(0.52, 0.66, sin(r.z * 31.0 + sin(r.x * 11.0) * 0.9 + sin(r.y * 17.0) * 0.6) * 0.5 + 0.5) * back);
    } else if (pat == 4) {                                        // from the ears down to the paws
      fur = mix(mk, fur, smoothstep(0.1, 0.74, r.y - r.z * 0.12));
    } else if (pat == 5) {                                        // dipped: ears, tail and paws
      fur = mix(fur, mk, ext);
    } else if (pat == 6) {                                        // little lights, each on its own clock
      vec3 g = r * 11.0 + 5.3, c = floor(g); float h = hash13(c * vec3(1.0, 1.7, 2.3) + 3.7);
      vec3 o = vec3(fract(h * 91.7), fract(h * 47.3), fract(h * 23.9)) * 0.5 + 0.25;  // each cell's light in its own place
      float on = smoothstep(0.24, 0.05, length(fract(g) - o)) * step(0.62, h);
      glow = mk * on * (0.3 + 0.9 * (0.5 + 0.5 * sin(uTime * (1.4 + 3.0 * fract(h * 17.0)) + h * 60.0)));
    } else if (pat == 7) {                                        // every colour in turn
      fur = mix(vec3(1.0), 0.5 + 0.5 * cos(6.2832 * (r.y * 1.1 - r.z * 0.6 + vec3(0.0, 0.33, 0.67))), 0.62);
    } else if (pat == 8) {                                        // one half and the other
      fur = mix(fur, mk, smoothstep(-0.012, 0.012, r.x + 0.018 * sin(r.y * 34.0 + r.z * 21.0)));
    } else if (pat == 9) {                                        // three bands
      float b = r.z + (r.y - 0.42) * 0.3;
      fur = mix(mix(mk, uCream, smoothstep(-0.07, -0.05, b)), fur, smoothstep(0.12, 0.14, b));
    } else {                                                      // a panda: as dipped, but a patch round each eye
      vec2 e = vec2(abs(vFace.x) - 0.42, vFace.y + 0.09) / vec2(0.36, 0.42);
      fur = mix(fur, mk, max(ext, isHead * step(0.0, vFace.z) * smoothstep(1.08, 0.94, length(e))));
    }
  }
  fur = mix(fur, uPoint, max(ext, maskZone * 0.9) * vCoat.z);
  vec3 alb = mix(fur, uCream, clamp(cream, 0.0, 1.0) * (1.0 - vCoat.z * ext));
  alb = mix(alb, uPink, vMark.y);
  float gloss = 0.0;
  // ---- face ----
  if (isHead > 0.5 && vFace.z > 0.02) {
    vec2 q = vFace.xy;
    float sx = q.x < 0.0 ? -1.0 : 1.0;
    alb = mix(alb, uBlush, smoothstep(0.2, 0.04, length((q - vec2(sx * 0.63, -0.37)) / vec2(1.0, 0.78))) * 0.5);
    vec2 e = (q - vec2(sx * 0.4, -0.07)) / (vec2(0.2, 0.25) * uEyeScale);
    float d = length(e);
    float aa = clamp(fwidth(d) * 1.2, 0.01, 0.4);
    float eyes = vLook.y;
    if (eyes < 0.5 || eyes > 3.5) {                                // open, or wide
      d /= eyes > 3.5 ? 1.1 : 1.0;
      float m = smoothstep(1.0 + aa, 1.0 - aa, d);
      vec3 ecol = mix(uEye, vDeepC * 0.7 + 0.03, smoothstep(-0.3, 0.9, -e.y) * 0.5);
      ecol += vec3(0.22) * smoothstep(0.5, 0.92, d) * smoothstep(0.1, -0.7, e.y);
      float c1 = smoothstep(0.36 + aa, 0.36 - aa, length(e - vec2(-0.28, 0.3)));
      float c2 = smoothstep(0.17 + aa, 0.17 - aa, length(e - vec2(0.3, -0.3)));
      alb = mix(alb, ecol, m); glow = vec3(1.0) * max(c1, c2 * 0.8) * m; gloss = m;
    } else if (eyes < 1.5) {                                       // happy arcs
      float y = e.y + 0.22 - 0.5 * (1.0 - e.x * e.x);
      alb = mix(alb, uEye, smoothstep(0.24 + aa, 0.12, abs(y)) * smoothstep(1.08, 0.9, abs(e.x)));
    } else if (eyes < 2.5) {                                       // sleepy: half lids
      float m = smoothstep(1.0 + aa, 1.0 - aa, d) * smoothstep(0.12 + aa, 0.12 - aa, e.y);
      vec3 ecol = mix(uEye, vDeepC * 0.7 + 0.03, smoothstep(-0.3, 0.9, -e.y) * 0.5);
      alb = mix(alb, ecol, m);
      alb = mix(alb, uEye, smoothstep(0.1 + aa, 0.03, abs(e.y - 0.14)) * smoothstep(1.05, 0.9, abs(e.x)));
      glow = vec3(1.0) * smoothstep(0.17 + aa, 0.17 - aa, length(e - vec2(0.3, -0.3))) * m * 0.8; gloss = m;
    } else {                                                       // sad: inner corners up
      float lid = e.y - (0.3 - 0.5 * e.x * sx);
      float m = smoothstep(1.0 + aa, 1.0 - aa, d) * smoothstep(aa, -aa, lid);
      vec3 ecol = mix(uEye, vDeepC * 0.7 + 0.03, smoothstep(-0.3, 0.9, -e.y) * 0.5);
      alb = mix(alb, ecol, m);
      glow = vec3(1.0) * (smoothstep(0.3 + aa, 0.3 - aa, length(e - vec2(-0.2, -0.05))) + smoothstep(0.17 + aa, 0.17 - aa, length(e - vec2(0.3, -0.4)))) * m; gloss = m;
    }
    // nose, mouth and whiskers: only where the head is big enough on screen to hold them (a tiny kitten's would be a
    // shimmer of single pixels); a head 40 pixels across begins to show them, one of 80 has them all
    float det = uDetail * smoothstep(0.05, 0.026, px);
    if (det > 0.0) {
      float nose = smoothstep(1.0 + aa, 1.0 - aa, length((q - vec2(0.0, -0.33)) / vec2(0.075, 0.05)));
      alb = mix(alb, uPink * 0.85, nose * det);
      float open = vLook.z;
      if (open > 0.05) alb = mix(alb, uMouth, det * smoothstep(1.0 + aa, 1.0 - aa, length((q - vec2(0.0, -0.47 - 0.03 * open)) / vec2(0.07, 0.03 + 0.08 * open))));
      else {
        float w = min(abs(length(q - vec2(0.07, -0.4)) - 0.07), abs(length(q - vec2(-0.07, -0.4)) - 0.07));
        alb = mix(alb, uMouth, det * smoothstep(0.03, 0.012, w) * step(q.y, -0.4));
      }
      // whiskers: three fine pale lines on each cheek
      float ax = abs(q.x);
      float wl = 1.0;
      for (int k = 0; k < 3; k++) { float kk = float(k) - 1.0; wl = min(wl, abs(q.y + 0.4 - kk * 0.085 - (ax - 0.5) * kk * 0.45)); }
      alb = mix(alb, vec3(1.0, 0.99, 0.96), det * smoothstep(0.016, 0.006, wl) * smoothstep(0.5, 0.56, ax) * smoothstep(1.02, 0.9, ax) * 0.85);
    }
  }
#ifdef SHELLS
  // fur shell: keep a strand only where its hash is above the shell height
  if (uShell > 0.0) {
    float strand = hash13(floor(vRest * 290.0));
    if (strand < uShell * 0.82 + 0.1 || gloss > 0.2) discard;
    alb *= 0.9 + 0.22 * uShell;
  } else alb *= 0.86;
#endif
  Surf s; s.albedo = alb; s.n = n; s.wrap = 0.55; s.shin = mix(10.0, 180.0, gloss); s.spec = mix(0.02, 0.9, gloss); s.refl = 0.25 * gloss;
  bool ear = vPart > 1.5 && vPart < 3.5;
  s.trans = ear ? 0.5 : 0.08; s.rim = 0.5; s.ao = mix(1.0, vAo, 0.75); s.transCol = ear ? vec3(1.0, 0.6, 0.66) : alb;
  vec3 col = shade(s, vWorld);
  // fuzz: a soft back-lit halo in the fur's own colour
  vec3 v = normalize(cameraPosition - vWorld);
  float nv = clamp(dot(n, v), 0.0, 1.0);   // at most 1: pow() of a negative number is NaN (see shade())
  col += (alb * 0.7 + 0.3) * uKeyCol * pow(1.0 - nv, 2.2) * 0.38 * clamp(dot(n, uKeyDir) * 0.5 + 0.62, 0.0, 1.0) * (1.0 - gloss);
  col += glow * (0.55 + 0.45 * dot(uKeyCol + uSky, vec3(0.33)));
  fragColor = finish(col, vWorld);
}`;

const BLOB_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec4 iXform; in vec4 iAnim;
uniform float uBlob;
out vec2 vUv; out float vH;
void main(){
  vUv = position.xz;
  vH = iXform.y;
  vec3 wp = vec3(iXform.x, 0.02, iXform.z) + position * uBlob * iAnim.w * 2.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const BLOB_FS = /* glsl */ `precision highp float;
uniform vec3 uShadowTint; uniform float uShadowDepth;
in vec2 vUv; in float vH; out vec4 fragColor;
void main(){
  float d = length(vUv) * 2.0;
  float a = smoothstep(1.0, 0.25, d) * (0.34 + 0.2 * uShadowDepth) / (1.0 + vH * 3.0);
  fragColor = vec4(uShadowTint * 0.25, a);
}`;

// ---- the crowd ----------------------------------------------------------------------------------

export interface CritterState {
  x: number; y: number; z: number;
  /** heading in radians; 0 faces the player (+z) */
  yaw: number;
  /** standing height in world units */
  scale: number;
  /** colour id 1..12 */
  color: number;
  clip: string;
  /** seconds into the clip */
  time: number;
  /** optional cross-fade to a second clip: blend 0 = clip, 1 = clipB */
  clipB?: string;
  timeB?: number;
  blend?: number;
  /** belly 0..1 */
  full?: number;
  /** what it wears, its size: 1 as made (0 to 1 and a little over as it pops on, back to 0 as it comes off) */
  grow?: number;
  /** eye override, EYES.*; leave undefined to follow the clip */
  eyes?: number;
  /** dress-up (the bean crowd only): DRESS kind 1..DRESS_KINDS and its tint 0..5 (dress.ts); 0 or undefined: none */
  dress?: number;
  tint?: number;
  /** which kitten it is, any whole number: its patches and its blinking go by it (left out: its place in the list) */
  seed?: number;
}

export interface Critters {
  readonly object3d: THREE.Group;
  readonly capacity: number;
  readonly clips: Record<string, ClipInfo>;
  readonly spec: CritterSpec;
  /** clips asked for that the model does not have (always empty: tests/clips.test.ts) */
  readonly missing: ReadonlySet<string>;
  /** how large the crowd is on screen: the low tier draws a tiny one (a big picture) with fewer corners, and one seen
   * from close by (the Playroom's magnifier) with as many as the mid tier */
  size: 'tiny' | 'normal' | 'close';
  /** instances 0 .. count-1 are drawn */
  count: number;
  set(i: number, s: CritterState): void;
  /** Call once per frame after the last set(). */
  commit(): void;
  dispose(): void;
}

export type CritterKind = 'hero' | 'bean' | 'mama';

export function createCritters(look: Look, kind: CritterKind, capacity: number): Critters {
  const spec = kind === 'mama' ? mamaSpec() : kittenSpec(kind === 'hero' ? 0 : look.tier === 'low' ? 2 : 1);
  const shells = look.tier === 'high' && kind !== 'bean' ? (kind === 'mama' ? 16 : 12) : 0;
  const base = buildCritterGeometry(spec);
  const swarm = kind === 'bean' && look.tier === 'low';
  const shapes = { normal: base, tiny: swarm ? buildCritterGeometry(kittenSpec(3)) : base, close: swarm ? buildCritterGeometry(kittenSpec(1)) : base };
  const { texture, clips } = bakeClips(spec);
  const geo = new THREE.InstancedBufferGeometry();
  let shape: THREE.BufferGeometry | null = null;
  const useShape = (g: THREE.BufferGeometry) => {
    if (g === shape) return;
    shape = g;
    geo.index = g.index;
    for (const k of ['position', 'normal', 'aPart', 'aFace', 'aMark', 'aAo']) geo.setAttribute(k, g.getAttribute(k));
  };
  useShape(base);
  const inst = (name: string) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  };
  const iXform = inst('iXform'), iAnim = inst('iAnim'), iLook = inst('iLook');
  geo.instanceCount = 0;

  const col = (hex: number) => new THREE.Color(hex);
  const mark = (hex: number, pattern: number) => {
    const c = col(hex);
    return new THREE.Vector4(c.r, c.g, c.b, pattern);
  };
  const own = {
    uPose: { value: texture },
    uFur: { value: [...FLAVOURS.map((f) => col(f.fur)), ...FRIENDS.map((f) => col(f.fur))] },
    uDeepC: { value: [...FLAVOURS.map((f) => col(f.deep)), ...FRIENDS.map((f) => col(f.deep))] },
    uCoat: { value: [...FLAVOURS.map((f) => new THREE.Vector4(f.coat.stripes, f.coat.patches, f.coat.points, f.coat.socks)), ...FRIENDS.map((f) => new THREE.Vector4(...f.coat))] },
    uMarkC: { value: [...FLAVOURS.map(() => new THREE.Vector4(0, 0, 0, 0)), ...FRIENDS.map((f) => mark(f.mark, f.pattern))] },
    uCream: { value: col(KITTEN.cream) }, uPink: { value: col(KITTEN.pink) }, uBlush: { value: col(KITTEN.blush) },
    uEye: { value: col(KITTEN.eye) }, uPoint: { value: col(KITTEN.pointBrown) }, uMouth: { value: col(KITTEN.mouth) },
    uEyeScale: { value: spec.eyeScale }, uDetail: { value: spec.detail ? 1 : 0 },
    uFurLen: { value: spec.furLen },
  };
  const make = (shell: number) =>
    new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS,
      uniforms: { ...look.uniforms, ...own, uShell: { value: shell } },
      defines: { ...look.defines, ...(shells ? { SHELLS: 1 } : {}) },
    });
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo, make(0));
  mesh.frustumCulled = false;
  group.add(mesh);
  const shellMeshes: THREE.Mesh[] = [];
  for (let k = 1; k <= shells; k++) {
    const m = new THREE.Mesh(geo, make(k / shells));
    m.frustumCulled = false;
    shellMeshes.push(m);
    group.add(m);
  }
  const depthMaterial = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: GLSL_DEPTH_FS,
    uniforms: { uPose: own.uPose, uFur: own.uFur, uDeepC: own.uDeepC, uCoat: own.uCoat, uMarkC: own.uMarkC, uShell: { value: 0 }, uFurLen: own.uFurLen, uTime: look.uniforms.uTime },
    colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3,
  });
  look.addCaster(mesh, depthMaterial);

  // blob shadows: one flat quad per critter
  const blobGeo = new THREE.InstancedBufferGeometry();
  blobGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], 3));
  blobGeo.setIndex([0, 2, 1, 0, 3, 2]);
  blobGeo.setAttribute('iXform', iXform);
  blobGeo.setAttribute('iAnim', iAnim);
  blobGeo.instanceCount = 0;
  const blobMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: BLOB_VS, fragmentShader: BLOB_FS,
    uniforms: { uBlob: { value: spec.blob }, uShadowTint: look.uniforms.uShadowTint, uShadowDepth: look.uniforms.uShadowDepth },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const blobs = new THREE.Mesh(blobGeo, blobMat);
  blobs.frustumCulled = false;
  blobs.renderOrder = -1;
  group.add(blobs);

  // dress-up (beans): one mesh a kind, drawing only the kittens that wear it (their own small instance lists)
  interface Wear { geo: THREE.InstancedBufferGeometry; mat: THREE.RawShaderMaterial; iX: THREE.InstancedBufferAttribute; iA: THREE.InstancedBufferAttribute; iW: THREE.InstancedBufferAttribute; n: number }
  const wear: Wear[] = [];
  if (kind === 'bean') {
    const shapes = buildDressGeometry(spec.headC, spec.headR);
    const tints = DRESS_TINTS.map((h) => new THREE.Color(h));
    for (let k = 1; k <= DRESS_KINDS; k++) {
      const g = new THREE.InstancedBufferGeometry();
      const b = shapes[k];
      g.index = b.index;
      for (const a of ['position', 'normal', 'aPart', 'aCol', 'aMat']) g.setAttribute(a, b.getAttribute(a));
      const at = (name: string, size: number) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        return a;
      };
      const iX = at('iXform', 4), iA = at('iAnim', 4), iW = at('iWear', 3);
      g.instanceCount = 0;
      const mat = new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: DRESS_VS, fragmentShader: DRESS_FS,
        uniforms: { ...look.uniforms, uPose: own.uPose, uTints: { value: tints }, uHead: { value: new THREE.Vector3(...spec.headC) }, uStripes: { value: (DRESS_STRIPED as readonly number[]).includes(k) ? 1 : 0 } },
        defines: { ...look.defines },
      });
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      group.add(m);
      wear[k] = { geo: g, mat, iX, iA, iW, n: 0 };
    }
    shapes[0].dispose();
  }

  const row = (id: string, time: number): number => {
    let c = clips[id];
    if (!c) {
      // a clip this model does not have (tests/clips.test.ts keeps the game from asking): said once, drawn at rest
      if (!missing.has(id)) {
        missing.add(id);
        console.warn(`no ${kind} clip "${id}"`);
      }
      c = clips[spec.clips[0].id];
    }
    const f = time * FPS;
    return c.row + (c.loop ? ((f % c.frames) + c.frames) % c.frames : Math.min(Math.max(f, 0), c.frames - 0.001));
  };

  const missing = new Set<string>();
  // this frame's kittens as they are set, twelve numbers each; commit() puts them in the order they are drawn in
  const now = new Float32Array(capacity * 12);
  const near = new Float32Array(capacity);
  const order = Array.from({ length: capacity }, (_, i) => i);
  let sorted = 0;
  const crowd: Critters = {
    object3d: group,
    capacity,
    clips,
    spec,
    missing,
    size: 'normal',
    count: 0,
    set(i, s) {
      const blend = s.clipB && s.blend ? s.blend : 0;
      const ra = row(s.clip, s.time);
      const rb = blend ? row(s.clipB!, s.timeB ?? 0) : 0;
      const o = i * 12;
      now[o] = s.x; now[o + 1] = s.y; now[o + 2] = s.z; now[o + 3] = s.yaw;
      now[o + 4] = ra; now[o + 5] = rb; now[o + 6] = blend; now[o + 7] = s.scale;
      now[o + 8] = s.color; now[o + 9] = s.full ?? 0; now[o + 10] = s.eyes ?? -1; now[o + 11] = ((s.seed ?? i) * 0.6180339) % 1 + 0.07;
      const w = s.dress ? wear[s.dress] : undefined;
      if (w && w.n < capacity) {
        w.iX.setXYZW(w.n, s.x, s.y, s.z, s.yaw);
        w.iA.setXYZW(w.n, ra, rb, blend, s.scale);
        w.iW.setXYZ(w.n, s.tint ?? 0, s.full ?? 0, s.grow ?? 1);
        w.n++;
      }
    },
    commit() {
      const n = Math.min(crowd.count, capacity);
      useShape(shapes[crowd.size]);
      // nearest the camera first: in a basket ten kittens deep, what the upper ones hide is never shaded. The order of
      // the last frame is almost right again, so a few steps of an insertion sort do
      for (let i = 0; i < n; i++) near[i] = now[i * 12 + 1] * 0.83 + now[i * 12 + 2] * 0.56;
      if (n !== sorted) {
        for (let i = 0; i < n; i++) order[i] = i;
        sorted = n;
      }
      for (let i = 1; i < n; i++) {
        const k = order[i];
        const d = near[k];
        let j = i - 1;
        while (j >= 0 && near[order[j]] < d) {
          order[j + 1] = order[j];
          j--;
        }
        order[j + 1] = k;
      }
      const X = iXform.array, A = iAnim.array, L = iLook.array;
      for (let i = 0; i < n; i++) {
        const o = order[i] * 12;
        const to = i * 4;
        for (let k = 0; k < 4; k++) {
          X[to + k] = now[o + k];
          A[to + k] = now[o + 4 + k];
          L[to + k] = now[o + 8 + k];
        }
      }
      geo.instanceCount = n;
      blobGeo.instanceCount = n;
      iXform.needsUpdate = iAnim.needsUpdate = iLook.needsUpdate = true;
      for (const w of wear) {
        if (!w) continue;
        w.geo.instanceCount = w.n;
        if (w.n) w.iX.needsUpdate = w.iA.needsUpdate = w.iW.needsUpdate = true;
        w.n = 0;
      }
    },
    dispose() {
      look.removeCaster(mesh);
      geo.dispose(); shapes.normal.dispose(); shapes.tiny.dispose(); shapes.close.dispose(); blobGeo.dispose(); texture.dispose();
      (mesh.material as THREE.Material).dispose();
      shellMeshes.forEach((m) => (m.material as THREE.Material).dispose());
      depthMaterial.dispose(); blobMat.dispose();
      for (const w of wear) if (w) { w.geo.dispose(); w.mat.dispose(); }
    },
  };
  return crowd;
}
