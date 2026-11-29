/**
 * The five world dioramas (art bible 8.1). The camera looks down from high up, so a "set" is the
 * still life on the table behind the picture: a few large simple shapes, Mama's perch, things that
 * glow, and the light in the air. Everything is built from primitives with vertex colours and
 * merged into one mesh; it sits in the blurred part of the frame, so shape and colour are what count.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT } from './layout.ts';
import { GLSL_DEPTH_FS, GLSL_HEAD_FS, GLSL_HEAD_VS, GLSL_LIGHT } from './lighting.ts';
import type { Look } from './look.ts';

const VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec3 normal; in vec3 color; in float aGlow;
out vec3 vWorld; out vec3 vNormal; out vec3 vCol; out float vGlow;
void main(){ vWorld = position; vNormal = normal; vCol = color; vGlow = aGlow; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vCol; in float vGlow;
void main(){
  Surf s; s.albedo = vCol; s.n = normalize(vNormal); s.wrap = 0.45; s.shin = 30.0; s.spec = 0.12; s.refl = 0.06;
  s.trans = 0.0; s.rim = 0.25; s.ao = 0.7 + 0.3 * smoothstep(0.0, 1.2, vWorld.y); s.transCol = vec3(0.0);
  vec3 col = shade(s, vWorld);
  // things that glow: twinkling a little, each on its own phase
  float tw = 0.78 + 0.22 * sin(uTime * 2.3 + vWorld.x * 3.1 + vWorld.z * 1.7);
  col += vCol * vGlow * 2.6 * tw;
  fragColor = finish(col, vWorld);
}`;

const BEAM_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec2 uv;
out vec2 vUv; out vec3 vWorld;
void main(){ vUv = uv; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const BEAM_FS = /* glsl */ `precision highp float;
uniform float uTime; uniform vec3 uCol;
in vec2 vUv; in vec3 vWorld; out vec4 fragColor;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  float edge = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
  float drift = 0.75 + 0.25 * sin(vUv.x * 9.0 + uTime * 0.4) * sin(vUv.y * 5.0 - uTime * 0.25);
  fragColor = vec4(uCol * edge * drift * 0.16, 1.0);
}`;

class Builder {
  parts: THREE.BufferGeometry[] = [];
  private add(g: THREE.BufferGeometry, color: number, at: [number, number, number], rot: [number, number, number] = [0, 0, 0], glow = 0): this {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
    const n = g.getAttribute('position').count;
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    const gl = new Float32Array(n).fill(glow);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(gl, 1));
    g.deleteAttribute('uv');
    this.parts.push(g);
    return this;
  }
  box(w: number, h: number, d: number, color: number, at: [number, number, number], rot?: [number, number, number], glow = 0) { return this.add(new THREE.BoxGeometry(w, h, d), color, [at[0], at[1] + h / 2, at[2]], rot, glow); }
  cyl(rTop: number, rBot: number, h: number, color: number, at: [number, number, number], rot?: [number, number, number], glow = 0) { return this.add(new THREE.CylinderGeometry(rTop, rBot, h, 14), color, [at[0], at[1] + h / 2, at[2]], rot, glow); }
  ball(r: number, color: number, at: [number, number, number], scale: [number, number, number] = [1, 1, 1], glow = 0) { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(...scale); return this.add(g, color, at, undefined, glow); }
  cone(r: number, h: number, color: number, at: [number, number, number], glow = 0) { return this.add(new THREE.ConeGeometry(r, h, 12), color, [at[0], at[1] + h / 2, at[2]], undefined, glow); }
  build(): THREE.BufferGeometry { return mergeGeometries(this.parts, false)!; }
}

export interface WorldSet {
  readonly object3d: THREE.Group;
  update(time: number): void;
  dispose(): void;
}

export function createSet(look: Look, world: number): WorldSet {
  const b = new Builder();
  const [mx, my, mz] = [LAYOUT.mama.x, LAYOUT.mama.y, LAYOUT.mama.z];
  const group = new THREE.Group();
  let beamCol: number | null = null;

  if (world === 1) {
    // Sunny Bakery: bread box (Mama's perch), loaves, a baguette, a cookie jar, a flour sack, a rolling pin
    b.box(4.6, my, 2.6, 0xc98a4b, [mx, 0, mz]).box(4.9, 0.16, 2.9, 0xa86a34, [mx, my - 0.16, mz]);
    b.ball(1.2, 0xd9a050, [-5.2, 0.75, -11.2], [1.5, 0.75, 1]).ball(1.0, 0xc98440, [-3.0, 0.62, -12.6], [1.4, 0.7, 1]);
    b.cyl(0.33, 0.33, 5.2, 0xe0b068, [-6.6, 0.33, -13.4], [0, 0.5, Math.PI / 2]);
    b.cyl(0.95, 0.95, 2.0, 0xbfe3ee, [-0.6, 0, -13.2]).cyl(1.0, 1.0, 0.3, 0xe85c96, [-0.6, 2.0, -13.2]).ball(0.24, 0xe85c96, [-0.6, 2.44, -13.2]);
    b.ball(1.1, 0xf4ead8, [7.6, 0.95, -14.1], [1, 1.15, 0.9]).cyl(0.4, 0.55, 0.5, 0xf4ead8, [7.6, 1.9, -14.1]);
    b.cyl(0.26, 0.26, 3.2, 0xb98450, [-7.4, 0.26, -9.6], [0, 0.3, Math.PI / 2]);
    beamCol = 0xffe6b0;
  } else if (world === 2) {
    // Orchard Picnic: hamper (perch), tree trunk and roots, apples, a thermos, daisies
    b.box(4.8, my - 0.25, 2.8, 0xc9a66b, [mx, 0, mz]).box(5.0, 0.25, 3.0, 0xb08a4e, [mx, my - 0.25, mz]);
    b.cyl(1.5, 2.0, 7, 0x7a5a3c, [-6.4, 0, -14.6]).ball(1.4, 0x7a5a3c, [-4.9, 0.2, -13.4], [1.6, 0.5, 1]);
    for (const [x, z, c] of [[-2.6, -11.0, 0xe8413c], [-1.5, -12.2, 0xe8413c], [-3.4, -12.6, 0x7cc43a], [0.4, -11.6, 0xf7ce2b]] as const) b.ball(0.55, c, [x, 0.52, z]);
    b.cyl(0.5, 0.5, 2.2, 0x8ec9ff, [7.6, 0, -13.8]).cyl(0.55, 0.55, 0.4, 0xfff7ea, [7.6, 2.2, -13.8]);
    for (let i = 0; i < 14; i++) { const x = -9 + ((i * 7.3) % 18), z = -15.5 + ((i * 3.1) % 4); b.ball(0.16, 0xffffff, [x, 0.14, z], [1, 0.4, 1]).ball(0.08, 0xf7ce2b, [x, 0.2, z]); }
  } else if (world === 3) {
    // Rainy Tea Room: books (perch), a big teapot, stacked cups, a lamp that glows
    b.box(4.8, 0.6, 3.0, 0x8a55d8, [mx, 0, mz], [0, 0.06, 0]).box(4.5, 0.55, 2.8, 0x2fbfa8, [mx, 0.6, mz], [0, -0.05, 0]).box(4.3, my - 1.15, 2.7, 0xf06fb0, [mx, 1.15, mz], [0, 0.04, 0]);
    b.ball(1.5, 0xe9eef6, [-5.0, 1.25, -11.8], [1.1, 0.85, 1.1]).cyl(0.5, 0.6, 0.3, 0xe9eef6, [-5.0, 2.4, -11.8]).ball(0.2, 0x3f7be0, [-5.0, 2.86, -11.8]);
    b.cyl(0.14, 0.24, 1.6, 0xe9eef6, [-3.2, 1.0, -11.8], [0, 0, -0.9]);
    b.cyl(0.62, 0.42, 0.7, 0xf7c9cf, [-1.2, 0, -13.0]).cyl(0.62, 0.42, 0.7, 0xbfe3ee, [-1.2, 0.72, -13.0]);
    b.cyl(0.5, 0.7, 0.25, 0x5b3a2e, [7.7, 0, -14.0]).cyl(0.1, 0.1, 2.2, 0x5b3a2e, [7.7, 0.25, -14.0]).cone(1.2, 1.3, 0xffd9a0, [7.7, 2.3, -14.0], 0.9);
  } else if (world === 4) {
    // Starlight Sweet Shop: velvet cushion on a cake stand (perch), glowing candy jars, fairy lights
    b.cyl(0.5, 1.4, my - 0.5, 0xb79cf2, [mx, 0, mz]).cyl(2.7, 2.7, 0.2, 0xd8c8ff, [mx, my - 0.5, mz]).ball(2.4, 0xb04a86, [mx, my - 0.15, mz], [1, 0.22, 0.7]);
    const jars: [number, number, number, number][] = [[-7.2, -12.6, 0xffd27a, 2.6], [-5.0, -13.6, 0x9af0e0, 3.2], [-2.8, -12.4, 0xff9ad0, 2.2], [-0.6, -13.8, 0xb79cf2, 2.9], [7.9, -14.6, 0x9af0e0, 2.4]];
    for (const [x, z, c, h] of jars) b.cyl(0.85, 0.85, h, c, [x, 0, z], undefined, 0.55).cyl(0.9, 0.9, 0.3, 0x3a3442, [x, h, z]);
    for (let i = 0; i <= 16; i++) { const t = i / 16; const x = -10 + 20 * t; b.ball(0.2, [0xffd27a, 0xff9ad0, 0x9af0e0, 0xb79cf2][i % 4], [x, 3.6 - Math.sin(t * Math.PI * 3) * 0.35 - Math.sin(t * Math.PI) * 0.9, -14.6], [1, 1, 1], 1.6); }
  } else {
    // Snowy Cocoa Cabin: presents (perch), a little lit tree, a lantern, mugs, pine cones
    b.box(4.8, my * 0.55, 2.9, 0xe8413c, [mx, 0, mz]).box(4.2, my * 0.45, 2.5, 0x4f8a5a, [mx, my * 0.55, mz], [0, 0.08, 0]);
    b.box(0.5, my + 0.02, 2.95, 0xffd86b, [mx, 0, mz]).box(4.85, 0.3, 0.5, 0xffd86b, [mx, my * 0.55 - 0.3, mz]);
    b.cyl(0.3, 0.3, 0.8, 0x6b4830, [-5.4, 0, -12.2]).cone(1.9, 1.6, 0x3d7a4c, [-5.4, 0.7, -12.2]).cone(1.5, 1.5, 0x4f8a5a, [-5.4, 1.7, -12.2]).cone(1.0, 1.3, 0x5d9a62, [-5.4, 2.7, -12.2]);
    for (let i = 0; i < 12; i++) { const a = i * 2.4, h = 0.9 + (i % 4) * 0.65; const r = 1.55 - h * 0.36; b.ball(0.14, [0xffd86b, 0xff7fb0, 0x8ec9ff][i % 3], [-5.4 + Math.cos(a) * r, h, -12.2 + Math.sin(a) * r], [1, 1, 1], 1.8); }
    b.ball(0.2, 0xffd86b, [-5.4, 4.05, -12.2], [1, 1, 1], 1.5);
    b.box(1.0, 0.2, 1.0, 0x3a3442, [-1.4, 0, -13.2]).box(0.8, 1.3, 0.8, 0xffc27a, [-1.4, 0.2, -13.2], undefined, 1.1).cone(0.75, 0.5, 0x3a3442, [-1.4, 1.5, -13.2]);
    b.cyl(0.6, 0.5, 1.0, 0xfff7ea, [7.6, 0, -14.0]).cyl(0.6, 0.5, 1.0, 0xe8413c, [8.4, 0, -11.4]);
  }

  const material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { ...look.uniforms }, defines: { ...look.defines } });
  const depth = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: GLSL_DEPTH_FS, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
  const geo = b.build();
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  look.addCaster(mesh, depth);
  group.add(mesh);

  // sunbeams (world 1): three slanted sheets of soft light, added on top. Not on the low tier.
  let beams: THREE.Mesh | null = null;
  const beamU = { uTime: look.uniforms.uTime, uCol: { value: new THREE.Color(beamCol ?? 0xffffff) } };
  if (beamCol !== null && look.tier !== 'low') {
    const sheets: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.PlaneGeometry(4.2, 16);
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(-7.4 + i * 2.6, 4.2, -9.5 + i * 0.8), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0.5, -0.62)), new THREE.Vector3(1, 1, 1)));
      sheets.push(g);
    }
    const bg = mergeGeometries(sheets, false)!;
    bg.deleteAttribute('normal');
    beams = new THREE.Mesh(bg, new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: BEAM_VS, fragmentShader: BEAM_FS, uniforms: beamU,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    beams.frustumCulled = false;
    beams.renderOrder = 5;
    group.add(beams);
  }

  return {
    object3d: group,
    update() {},
    dispose() {
      look.removeCaster(mesh);
      geo.dispose(); material.dispose(); depth.dispose();
      beams?.geometry.dispose();
      (beams?.material as THREE.Material | undefined)?.dispose();
    },
  };
}
