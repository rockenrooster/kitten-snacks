/**
 * Toys for the Playroom (docs/12_PLAYROOM.md): a ball of yarn, wound in crossing bands of soft strands, with a loose
 * end lying on the table (one instanced mesh, lit and shadowed like the baskets, props.ts); and soap bubbles, drawn
 * like a picture book's: clear in the middle, a rainbow rim that swirls, a white window glint, a gentle wobble.
 */
import * as THREE from 'three';
import { GLSL_DEPTH_FS, GLSL_HEAD_FS, GLSL_HEAD_VS, GLSL_LIGHT } from './lighting.ts';
import type { Look } from './look.ts';

const YARN_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec3 normal;
in vec4 iPos;   // world x, y (its middle), z; radius
in vec4 iRot;   // roll angle about the axis (iRot.xyz, unit); iRot.w = the angle
out vec3 vWorld; out vec3 vNormal; out vec3 vLocal;
mat3 rot(vec3 a, float t){ float c = cos(t), s = sin(t), k = 1.0 - c;
  return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s,
              a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s,
              a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }
void main(){
  mat3 R = rot(normalize(iRot.xyz + vec3(1e-4)), iRot.w);
  vec3 p = R * position;
  vWorld = iPos.xyz + p * iPos.w;
  vNormal = R * normal;
  vLocal = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const YARN_FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vLocal;
uniform vec3 uYarn;
// one band of strands wound round axis a: the strands run across it
float band(vec3 p, vec3 a, float k){ float t = dot(p, a); return 0.5 + 0.5 * sin(t * k); }
void main(){
  vec3 p = normalize(vLocal);
  // three windings at angles to each other; the top one hides the others where it lies
  float w1 = band(p, normalize(vec3(1.0, 0.25, 0.1)), 46.0);
  float w2 = band(p, normalize(vec3(-0.2, 1.0, 0.45)), 46.0);
  float w3 = band(p, normalize(vec3(0.3, -0.35, 1.0)), 46.0);
  float which = vnoise3(p * 2.3) * 3.0;
  float s = which < 1.0 ? w1 : which < 2.0 ? w2 : w3;
  float fluff = vnoise3(p * 40.0);
  vec3 alb = uYarn * (0.72 + 0.34 * s) * (0.92 + 0.12 * fluff);
  vec3 n = normalize(vNormal + vec3(fluff - 0.5) * 0.25);
  Surf su; su.albedo = alb; su.n = n; su.wrap = 0.6; su.shin = 10.0; su.spec = 0.04; su.refl = 0.0;
  su.trans = 0.25; su.rim = 0.5; su.ao = 0.75 + 0.25 * s; su.transCol = uYarn * 1.2;
  fragColor = finish(shade(su, vWorld), vWorld);
}`;

const BUBBLE_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec3 normal;
in vec4 iBub;   // world x, y, z; radius
in float iSeed;
uniform float uTime;
out vec3 vWorld; out vec3 vView; out float vSeed;
void main(){
  // a bubble wobbles as it drifts: a slow squash and stretch
  float w = sin(uTime * 5.3 + iSeed * 7.1) * 0.06;
  vec3 p = position * vec3(1.0 + w, 1.0 - w, 1.0 + w * 0.5);
  vWorld = iBub.xyz + p * iBub.w;
  vView = mat3(viewMatrix) * normal;   // the normal as the camera sees it: z toward the eye
  vSeed = iSeed;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const BUBBLE_FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vView; in float vSeed;
void main(){
  vec3 nv = normalize(vView);
  float ring = smoothstep(0.15, 0.85, 1.0 - clamp(nv.z, 0.0, 1.0));
  // a rainbow film round the rim that swirls slowly
  float hue = atan(nv.y, nv.x + 1e-4) * 0.159 + uTime * 0.07 + vSeed * 0.37 + vnoise(nv.xy * 2.5 + vec2(uTime * 0.3, vSeed)) * 0.4;
  vec3 film = 0.52 + 0.48 * cos(6.2832 * (hue + vec3(0.0, 0.33, 0.67)));
  // a soft window glint at the top left and a small dot at the bottom right
  float g1 = smoothstep(0.26, 0.1, length((nv.xy - vec2(-0.36, 0.4)) * vec2(1.0, 1.5)));
  float g2 = smoothstep(0.11, 0.04, length(nv.xy - vec2(0.4, -0.34)));
  float glint = max(g1, g2 * 0.85);
  vec3 col = mix(film * 1.1, vec3(1.5), glint);
  fragColor = vec4(finish(col, vWorld).rgb, clamp(0.06 + ring * 0.78 + glint * 0.9, 0.0, 0.95));
}`;

const BOWL_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec3 normal;
in vec4 iPos;   // world x, y, z; radius
in vec4 iCol;   // colour; squash (the bounce when it lands)
out vec3 vWorld; out vec3 vNormal; out vec3 vLocal; out vec3 vCol;
void main(){
  vec3 p = position * vec3(1.0 / sqrt(iCol.w), iCol.w, 1.0 / sqrt(iCol.w));
  vWorld = iPos.xyz + p * iPos.w;
  vNormal = normal;
  vLocal = position;
  vCol = iCol.rgb;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const BOWL_FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vLocal; in vec3 vCol;
uniform float uMilk;
void main(){
  Surf su; su.n = normalize(vNormal); su.wrap = 0.4; su.trans = 0.0; su.rim = 0.3; su.ao = 1.0;
  if (uMilk > 0.5) {
    // milk: creamy, glossy, a slow ripple
    float rip = sin(length(vLocal.xz) * 18.0 - uTime * 3.0) * 0.04;
    su.n = normalize(vec3(rip * vLocal.x, 1.0, rip * vLocal.z));
    // a cooler white than the tablecloth, a little darker where it meets the bowl
    su.albedo = mix(vec3(0.99, 0.99, 1.0), vec3(0.84, 0.85, 0.9), smoothstep(0.7, 1.0, length(vLocal.xz)) * 0.7);
    su.shin = 60.0; su.spec = 0.6; su.refl = 0.25; su.trans = 0.3; su.transCol = vec3(1.0);
  } else {
    // glazed pottery in its colour (seen from above: the rim and the inside), a white band round its middle
    float white = step(0.2, vLocal.y) * step(vLocal.y, 0.25) * step(0.9, length(vLocal.xz));
    su.albedo = mix(vCol, vec3(1.0, 0.97, 0.93), white) * (0.92 + 0.12 * step(0.36, vLocal.y));
    su.shin = 50.0; su.spec = 0.5; su.refl = 0.2; su.transCol = su.albedo;
  }
  fragColor = finish(shade(su, vWorld), vWorld);
}`;

export interface Toys {
  readonly object3d: THREE.Object3D;
  count: number;
  /** Soap bubbles drawn this frame. */
  bubbles: number;
  /** Milk bowls drawn this frame. */
  bowls: number;
  /** A bowl: its middle on the table, radius, colour, how full (0..1) and its squash (1 at rest). */
  setBowl(i: number, x: number, z: number, r: number, color: number, milk: number, squash: number): void;
  /** A bubble: its middle, radius, and a number that sets its wobble and colours. */
  setBubble(i: number, x: number, y: number, z: number, r: number, seed: number): void;
  /** A yarn ball: its middle, radius, and its roll (an axis and an angle). */
  setYarn(i: number, x: number, y: number, z: number, r: number, ax: number, az: number, angle: number): void;
  /** The yarn's colour (one at a time: the Playroom's pink ball, Yarn Rewind's lilac one). */
  setColor(hex: number): void;
  commit(): void;
  dispose(): void;
}

export function createToys(look: Look, capacity = 4): Toys {
  const base = new THREE.IcosahedronGeometry(1, look.tier === 'high' ? 4 : 3);
  base.deleteAttribute('uv');
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  for (const k of Object.keys(base.attributes)) geo.setAttribute(k, base.getAttribute(k));
  const attr = (name: string) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  };
  const iPos = attr('iPos');
  const iRot = attr('iRot');
  geo.instanceCount = 0;
  const own = { uYarn: { value: new THREE.Color(0xf29bc4) } };
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: YARN_VS, fragmentShader: YARN_FS,
    uniforms: { ...look.uniforms, ...own }, defines: { ...look.defines },
  });
  const depth = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: YARN_VS, fragmentShader: GLSL_DEPTH_FS, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  look.addCaster(mesh, depth);
  // bubbles: see-through, no shadow, drawn after everything solid
  const BUBBLES = 32;
  const bBase = new THREE.IcosahedronGeometry(1, look.tier === 'high' ? 3 : 2);
  bBase.deleteAttribute('uv');
  const bGeo = new THREE.InstancedBufferGeometry();
  bGeo.index = bBase.index;
  for (const k of Object.keys(bBase.attributes)) bGeo.setAttribute(k, bBase.getAttribute(k));
  const iBub = new THREE.InstancedBufferAttribute(new Float32Array(BUBBLES * 4), 4);
  const iSeed = new THREE.InstancedBufferAttribute(new Float32Array(BUBBLES), 1);
  iBub.setUsage(THREE.DynamicDrawUsage);
  iSeed.setUsage(THREE.DynamicDrawUsage);
  bGeo.setAttribute('iBub', iBub);
  bGeo.setAttribute('iSeed', iSeed);
  bGeo.instanceCount = 0;
  const bMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: BUBBLE_VS, fragmentShader: BUBBLE_FS,
    uniforms: { ...look.uniforms }, defines: { ...look.defines },
    transparent: true, depthWrite: false,
  });
  const bMesh = new THREE.Mesh(bGeo, bMat);
  bMesh.frustumCulled = false;
  bMesh.renderOrder = 2;
  // milk bowls: a glazed bowl (turned on a lathe) and the milk's surface, at its level
  const BOWLS = 4;
  const prof = [[0, 0], [0.72, 0], [0.92, 0.08], [1.0, 0.24], [1.02, 0.38], [0.97, 0.42], [0.9, 0.39], [0.84, 0.22], [0.7, 0.12], [0, 0.12]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const wBase = new THREE.LatheGeometry(prof, look.tier === 'low' ? 16 : 28);
  wBase.deleteAttribute('uv');
  const mBase = new THREE.CircleGeometry(1, look.tier === 'low' ? 16 : 28).rotateX(-Math.PI / 2);
  mBase.deleteAttribute('uv');
  const ring = (base: THREE.BufferGeometry, milk: boolean) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const k of ['position', 'normal']) g.setAttribute(k, base.getAttribute(k));
    const p = new THREE.InstancedBufferAttribute(new Float32Array(BOWLS * 4), 4);
    const c = new THREE.InstancedBufferAttribute(new Float32Array(BOWLS * 4), 4);
    p.setUsage(THREE.DynamicDrawUsage);
    c.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', p);
    g.setAttribute('iCol', c);
    g.instanceCount = 0;
    const mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: BOWL_VS, fragmentShader: BOWL_FS,
      uniforms: { ...look.uniforms, uMilk: { value: milk ? 1 : 0 } }, defines: { ...look.defines },
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    return { g, p, c, mat, m };
  };
  const bowl = ring(wBase, false);
  const milk = ring(mBase, true);
  const bowlDepth = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BOWL_VS, fragmentShader: GLSL_DEPTH_FS, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
  look.addCaster(bowl.m, bowlDepth);
  const tint = new THREE.Color();
  const group = new THREE.Group();
  group.add(mesh, bMesh, bowl.m, milk.m);
  const toys: Toys = {
    object3d: group,
    count: 0,
    bubbles: 0,
    bowls: 0,
    setBowl(i, x, z, r, color, level, squash) {
      if (i >= BOWLS) return;
      tint.set(color);
      bowl.p.setXYZW(i, x, 0, z, r);
      bowl.c.setXYZW(i, tint.r, tint.g, tint.b, squash);
      // the milk's surface: from the bowl's floor to just under its rim, as wide as the bowl is there
      const y = (0.13 + 0.23 * level) * r * squash;
      milk.p.setXYZW(i, x, y, z, level > 0.01 ? (0.72 + 0.16 * level) * r : 0);
      milk.c.setXYZW(i, 1, 1, 1, 1);
    },
    setBubble(i, x, y, z, r, seed) {
      if (i >= BUBBLES) return;
      iBub.setXYZW(i, x, y, z, r);
      iSeed.setX(i, seed % 97);
    },
    setYarn(i, x, y, z, r, ax, az, angle) {
      iPos.setXYZW(i, x, y, z, r);
      iRot.setXYZW(i, ax, 0, az, angle);
    },
    setColor(hex) {
      own.uYarn.value.set(hex);
    },
    commit() {
      geo.instanceCount = Math.min(toys.count, capacity);
      iPos.needsUpdate = iRot.needsUpdate = true;
      bGeo.instanceCount = Math.min(toys.bubbles, BUBBLES);
      bowl.g.instanceCount = milk.g.instanceCount = Math.min(toys.bowls, BOWLS);
      if (toys.bowls) bowl.p.needsUpdate = bowl.c.needsUpdate = milk.p.needsUpdate = milk.c.needsUpdate = true;
      if (bGeo.instanceCount) iBub.needsUpdate = iSeed.needsUpdate = true;
    },
    dispose() {
      look.removeCaster(mesh);
      geo.dispose(); base.dispose(); material.dispose(); depth.dispose();
      bGeo.dispose(); bBase.dispose(); bMat.dispose();
      look.removeCaster(bowl.m);
      for (const o of [bowl, milk]) { o.g.dispose(); o.mat.dispose(); }
      wBase.dispose(); mBase.dispose(); bowlDepth.dispose();
    },
  };
  return toys;
}
