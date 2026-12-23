/**
 * Food blocks (art bible section 6): one instanced mesh draws the whole picture. Every block has
 * its own colour, food material, neighbour mask (for the grooves and contact shade), a variation
 * seed, and start times for the pop, wobble and drop-in animations, which run in the vertex shader.
 */
import * as THREE from 'three';
import { FLAVOURS, FOOD_MATERIALS, type FoodMaterial, LETTERS } from '../palette.ts';
import { atlasCell, ATLAS, glyphAtlas } from './glyphs.ts';
import { LAYOUT, cellSize, cellToWorld } from './layout.ts';
import { GLSL_DEPTH_FS, GLSL_HEAD_FS, GLSL_HEAD_VS, GLSL_LIGHT, GLSL_NOISE } from './lighting.ts';
import type { Look } from './look.ts';

/**
 * Per food: wrap, gloss power, gloss strength, reflection | light-through, rim, pattern id, unused.
 * Order = FOOD_MATERIALS.
 */
export const FOOD_LOOK: Record<FoodMaterial, [number, number, number, number, number, number]> = {
  frosting: [0.35, 90, 0.55, 0.35, 0.1, 0.25],
  jelly: [0.6, 220, 0.9, 0.6, 0.65, 0.35],
  sponge: [0.5, 12, 0.05, 0.0, 0.05, 0.15],
  glaze: [0.3, 300, 1.0, 0.7, 0.25, 0.3],
  crust: [0.45, 20, 0.12, 0.05, 0.0, 0.12],
  chocolate: [0.25, 60, 0.45, 0.3, 0.0, 0.2],
  cream: [0.7, 30, 0.15, 0.1, 0.2, 0.3],
  candy: [0.3, 400, 1.2, 0.8, 0.5, 0.4],
};

/**
 * Rounded box: x and z in -0.5..0.5, y in 0..1, no bottom face.
 * `arc` = segments across each bevel (1 = 90 triangles, 2 = 250).
 */
export function roundedBlockGeometry(arc: number, bevel = LAYOUT.bevel): THREE.BufferGeometry {
  const b = 0.5 - bevel;
  const coords: number[] = [-0.5];
  for (let k = arc - 1; k >= 1; k--) coords.push(-(b + bevel * Math.tan((k / arc) * (Math.PI / 4))));
  coords.push(-b, b);
  for (let k = 1; k < arc; k++) coords.push(b + bevel * Math.tan((k / arc) * (Math.PI / 4)));
  coords.push(0.5);
  const n = coords.length;
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  // faces: +x, -x, +y, +z, -z (u, v axes chosen so triangles face outward)
  const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)],
    [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)],
    [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)],
    [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)],
    [new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)],
  ];
  const v = new THREE.Vector3();
  const inner = new THREE.Vector3();
  for (const [axis, ua, va] of faces) {
    const base = pos.length / 3;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        v.copy(axis).multiplyScalar(0.5).addScaledVector(ua, coords[i]).addScaledVector(va, coords[j]);
        inner.set(THREE.MathUtils.clamp(v.x, -b, b), THREE.MathUtils.clamp(v.y, -b, b), THREE.MathUtils.clamp(v.z, -b, b));
        const d = v.clone().sub(inner).normalize();
        const p = inner.clone().addScaledVector(d, bevel);
        // sides keep a square foot: no rounding under the block
        if (p.y < 0) { d.y = 0; if (d.lengthSq() < 1e-6) d.copy(axis); d.normalize(); }
        pos.push(p.x, p.y + 0.5, p.z);
        nor.push(d.x, d.y, d.z);
      }
    }
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        const a = base + j * n + i;
        idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/**
 * A block for big pictures on small phones (a block is a dozen pixels wide there): 12 corners instead of 80, its bevel
 * in the way the light runs from the top over the edges, not in the shape.
 */
export function pillowBlockGeometry(bevel = LAYOUT.bevel): THREE.BufferGeometry {
  const t = 0.5 - bevel * 0.7;
  const pos: number[] = [];
  const nor: number[] = [];
  const rings: [half: number, y: number, up: number][] = [[t, 1, 1], [0.5, 1 - bevel * 0.7, 0.45], [0.5, 0, 0]];
  for (const [h, y, up] of rings) {
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      const side = Math.sqrt((1 - up * up) / 2);
      pos.push(sx * h, y, sz * h);
      nor.push(sx * side, up, sz * side);
    }
  }
  const idx = [0, 1, 2, 0, 2, 3];
  for (const a of [0, 4]) for (let k = 0; k < 4; k++) {
    const p = a + k, q = a + ((k + 1) % 4);
    idx.push(p, p + 4, q + 4, p, q + 4, q);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

const VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec3 normal;
in vec4 iPos;   // world x, y, z of the block's foot centre; cell size
in vec4 iCol;   // linear colour; food material id
in vec4 iDeep;  // shaded-edge colour; neighbour mask 0..255
in vec4 iAnim;  // pop start, wobble start, wobble strength, drop-in start (seconds)
in vec4 iMisc;  // seed, claimed, atlas cell of the symbol, unused
uniform float uTime, uBlockH;
uniform vec4 uMatA[8]; uniform vec4 uMatB[8];
out vec3 vWorld; out vec3 vNormal; out vec3 vLocal; out vec3 vCol; out vec3 vDeep;
out vec4 vMatA; out vec4 vMatB; out vec4 vMisc; out float vMask;
float h11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
void main(){
  float c = iPos.w, seed = iMisc.x;
  vec3 p = position;
  vec3 sc = vec3(1.0); float lift = 0.0, spin = 0.0;
  float tp = uTime - iAnim.x;
  if (tp > 0.0) {
    if (tp < 0.06) sc = mix(vec3(1.0), vec3(1.15, 0.75, 1.15), tp / 0.06);
    else if (tp < 0.14) { float k = (tp - 0.06) / 0.08; sc = mix(vec3(1.15, 0.75, 1.15), vec3(0.85, 1.25, 0.85), k); lift = 0.15 * k; }
    else if (tp < 0.22) { float k = (tp - 0.14) / 0.08; sc = vec3(0.85, 1.25, 0.85) * (1.0 - k * k); lift = 0.15; spin = 0.7 * k; }
    else sc = vec3(0.0);
  }
  float ta = uTime - iAnim.w;
  if (ta < 0.0) sc = vec3(0.0);
  else if (ta < 0.35) { float k = ta / 0.35; float e = 1.0 - pow(1.0 - k, 3.0); float bo = sin(k * 3.1416) * 0.18; sc *= vec3(e * (1.0 + bo * 0.5), e * (1.0 - bo), e * (1.0 + bo * 0.5)); lift += (1.0 - e) * 1.4; }
  float tw = uTime - iAnim.y; vec2 lean = vec2(0.0);
  if (tw > 0.0 && tw < 0.6) { float a = iAnim.z * exp(-tw * 7.0) * sin(tw * 56.5); lean = vec2(a, a * 0.6); }
  float yaw = (h11(seed * 3.17) - 0.5) * 0.042 + spin;
  float cy = cos(yaw), sy = sin(yaw);
  p.xz = vec2(cy * p.x - sy * p.z, sy * p.x + cy * p.z);
  vec3 n = vec3(cy * normal.x - sy * normal.z, normal.y, sy * normal.x + cy * normal.z);
  p *= sc; p.y *= 1.0 + (h11(seed * 7.31) - 0.5) * 0.06;
  p.xz += lean * p.y;
  vec3 wp = iPos.xyz + vec3(p.x, p.y * uBlockH + lift, p.z) * c;
  vWorld = wp; vNormal = n; vLocal = position;
  float tint = 1.0 + (h11(seed * 1.93) - 0.5) * 0.08;
  vCol = iCol.rgb * tint; vDeep = iDeep.rgb * tint;
  int m = int(iCol.a + 0.5);
  vMatA = uMatA[m]; vMatB = uMatB[m];
  vMisc = iMisc; vMask = iDeep.a;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vLocal; in vec3 vCol; in vec3 vDeep;
in vec4 vMatA; in vec4 vMatB; in vec4 vMisc; in float vMask;
uniform sampler2D uGlyphs; uniform float uSymbols, uShimmer;
float bit(int m, int b){ return float((m >> b) & 1); }
void main(){
  vec3 n = normalize(vNormal);
  vec3 alb = vCol;
  vec2 q = vLocal.xz;
  float seed = vMisc.x;
  float top = smoothstep(0.55, 0.9, n.y);
  float edge = max(abs(q.x), abs(q.y)) * 2.0;
  vec2 bump = vec2(0.0);
  int pat = int(vMatB.z + 0.5);
#ifndef TIER_LOW
  if (pat == 0) {            // frosting: soft swirl
    float a = atan(q.y, q.x) + seed * 6.28, r = length(q);
    float w = sin(a * 2.0 + r * 9.0);
    bump = vec2(cos(a), sin(a)) * w * 0.16 * top; alb *= 1.0 + 0.05 * w * top;
  } else if (pat == 1) {     // jelly: glowing core
    alb = mix(alb * 1.25 + 0.05, alb * 0.9, smoothstep(0.2, 1.0, edge));
  } else if (pat == 2) {     // sponge: pores
    vec3 pp = vec3(q * 9.0 + seed * 17.0, vLocal.y * 7.0);
    float pores = smoothstep(0.6, 0.88, vnoise3(pp * 1.7));
    alb *= (1.0 - 0.24 * pores) * (0.93 + 0.14 * vnoise3(pp * 0.6));
    bump = (vec2(vnoise3(pp * 1.7 + vec3(0.3, 0.0, 0.0)), vnoise3(pp * 1.7 + vec3(0.0, 0.0, 0.3))) - 0.5) * 0.55 * top;
  } else if (pat == 3) {     // glaze: clean, slightly deeper rim
    alb *= mix(1.06, 0.9, smoothstep(0.5, 1.0, edge));
  } else if (pat == 4) {     // crust: baked edges, flour
    alb = mix(alb, vDeep, smoothstep(0.45, 1.0, edge) * 0.55) * (0.93 + 0.14 * vnoise(q * 14.0 + seed * 9.0));
    alb = mix(alb, vec3(1.0, 0.97, 0.9), smoothstep(0.78, 0.9, vnoise(q * 31.0 + seed * 5.0)) * 0.35 * top);
  } else if (pat == 5) {     // chocolate: embossed panel
    float ring = smoothstep(0.5, 0.58, edge) - smoothstep(0.7, 0.78, edge);
    vec2 dir = abs(q.x) > abs(q.y) ? vec2(sign(q.x), 0.0) : vec2(0.0, sign(q.y));
    bump = dir * (smoothstep(0.5, 0.58, edge) * (1.0 - smoothstep(0.58, 0.64, edge)) - smoothstep(0.66, 0.72, edge) * (1.0 - smoothstep(0.74, 0.8, edge))) * 0.6 * top;
    alb *= 1.0 - 0.1 * ring * top;
  } else if (pat == 6) {     // cream: piped ridges
    float w = sin((q.x + q.y * 0.3) * 20.0 + seed * 6.0);
    bump = vec2(w * 0.12, 0.0) * top; alb *= 1.0 + 0.03 * w;
  } else {                   // candy: paler swirl inside
    float a = atan(q.y, q.x), r = length(q);
    float w = smoothstep(0.2, 0.8, sin(a * 3.0 + r * 10.0 + seed * 6.0) * 0.5 + 0.5);
    alb = mix(alb, alb * 1.35 + 0.08, w * 0.45);
  }
#else
  alb = mix(alb, vDeep, smoothstep(0.55, 1.0, edge) * 0.25);
#endif
  n = normalize(n + vec3(bump.x, 0.0, bump.y));
  // sides: deeper toward the board
  alb = mix(alb, vDeep, (1.0 - top) * smoothstep(1.0, 0.0, vLocal.y) * 0.4);

  // ambient occlusion from the neighbour mask: grooves between blocks, contact on exposed sides
  int m = int(vMask + 0.5);
  float topness = smoothstep(0.7, 1.0, vLocal.y);
  float g = max(max(smoothstep(0.3, 0.5, q.x) * bit(m, 1), smoothstep(0.3, 0.5, -q.x) * bit(m, 3)),
                max(smoothstep(0.3, 0.5, q.y) * bit(m, 2), smoothstep(0.3, 0.5, -q.y) * bit(m, 0)));
  float cg = max(max(smoothstep(0.5, 1.0, q.x + q.y + 0.2) * bit(m, 5), smoothstep(0.5, 1.0, q.x - q.y + 0.2) * bit(m, 4)),
                 max(smoothstep(0.5, 1.0, -q.x + q.y + 0.2) * bit(m, 6), smoothstep(0.5, 1.0, -q.x - q.y + 0.2) * bit(m, 7)));
  float ao = 1.0 - 0.42 * max(g, cg * 0.7) * topness;
  ao *= mix(0.6, 1.0, smoothstep(0.0, 0.75, vLocal.y) + top);
  ao = clamp(ao, 0.0, 1.0);

  // marks on the top face: colour-blind symbol, "claimed" paw
  vec2 uv = q + 0.5;
  if (top > 0.5) {
    float cell = uSymbols > 0.5 ? floor(vMisc.z + 0.5) : (vMisc.y > 0.5 ? ${atlasCell.paw}.0 : -1.0);
    if (cell >= 0.0) {
      vec2 guv = (vec2(mod(cell, ${ATLAS.cols}.0), floor(cell / ${ATLAS.cols}.0)) + clamp((uv - 0.5) * 1.5 + 0.5, 0.0, 1.0)) / vec2(${ATLAS.cols}.0, ${ATLAS.rows}.0);
      vec4 gl = texture(uGlyphs, guv);
      float lum = dot(alb, vec3(0.3, 0.6, 0.1));
      alb = mix(alb, lum > 0.45 ? alb * 0.45 : alb * 1.6 + 0.25, gl.a * gl.r * 0.85);
    }
  }

  Surf s; s.albedo = alb; s.n = n; s.wrap = vMatA.x; s.shin = vMatA.y; s.spec = vMatA.z; s.refl = vMatA.w;
  s.trans = vMatB.x; s.rim = vMatB.y; s.ao = ao; s.transCol = alb * 1.3 + 0.05;
  vec3 col = shade(s, vWorld);
  // the sweep of light when the picture is cleared
  col += vec3(1.0, 0.96, 0.85) * smoothstep(1.4, 0.0, abs(vWorld.x * 0.6 + vWorld.z - uShimmer)) * 1.6;
  fragColor = finish(col, vWorld);
}`;

export interface BlockField {
  readonly object3d: THREE.Mesh;
  readonly depthMaterial: THREE.Material;
  w: number;
  h: number;
  cell: number;
  /** R8, one texel per cell, 255 where a block stands: the board uses it for contact shade */
  readonly occupancy: THREE.DataTexture;
  /** Lays out a picture. `dropIn`: blocks fall in row by row from `time`. */
  setPicture(rows: string[], materials: Record<string, FoodMaterial>, opts?: { time?: number; dropIn?: boolean; cvd?: boolean }): void;
  /** The block is eaten: squash, stretch, vanish (220 ms). */
  pop(x: number, y: number, time: number): void;
  /** Puts an eaten block back (Yarn Rewind, retry) with the drop-in bounce. */
  restore(x: number, y: number, time: number): void;
  wobble(x: number, y: number, time: number, strength?: number): void;
  /** Paw mark on a block a kitten is already running to. */
  claim(x: number, y: number, on: boolean): void;
  setSymbols(on: boolean): void;
  /** The sweep of light on a clear, about 0.8 s. */
  shimmer(time: number): void;
  has(x: number, y: number): boolean;
  update(time: number): void;
  dispose(): void;
}

export const MAX_BLOCKS = 40 * 40;
/** Above this many blocks even the high tier draws the 90-triangle block. */
export const LIGHT_MESH_ABOVE = 800;
/** ... and above this many the low tier draws the 12-corner one. */
export const PILLOW_ABOVE = 380;
/** Side of the square occupancy texture, in cells. */
export const OCC = 64;

export function createBlockField(look: Look): BlockField {
  const base = roundedBlockGeometry(look.tier === 'high' ? 2 : 1);
  const light = look.tier === 'high' ? roundedBlockGeometry(1) : look.tier === 'low' ? pillowBlockGeometry() : base;
  const lightAbove = look.tier === 'low' ? PILLOW_ABOVE : LIGHT_MESH_ABOVE;
  const geo = new THREE.InstancedBufferGeometry();
  const useMesh = (g: THREE.BufferGeometry) => {
    geo.index = g.index;
    geo.setAttribute('position', g.getAttribute('position'));
    geo.setAttribute('normal', g.getAttribute('normal'));
  };
  useMesh(base);
  const attr = (name: string) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BLOCKS * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  };
  const iPos = attr('iPos'), iCol = attr('iCol'), iDeep = attr('iDeep'), iAnim = attr('iAnim'), iMisc = attr('iMisc');
  geo.instanceCount = 0;

  const order = FOOD_MATERIALS;
  const matA = order.map((k) => new THREE.Vector4(FOOD_LOOK[k][0], FOOD_LOOK[k][1], FOOD_LOOK[k][2], FOOD_LOOK[k][3]));
  const matB = order.map((k, i) => new THREE.Vector4(FOOD_LOOK[k][4], FOOD_LOOK[k][5], i, 0));
  const own = {
    uBlockH: { value: LAYOUT.blockH },
    uMatA: { value: matA },
    uMatB: { value: matB },
    uGlyphs: { value: glyphAtlas() },
    uSymbols: { value: 0 },
    uShimmer: { value: 1e4 },
  };
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS,
    uniforms: { ...look.uniforms, ...own }, defines: { ...look.defines },
  });
  const depthMaterial = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: GLSL_DEPTH_FS,
    uniforms: { uTime: look.uniforms.uTime, uBlockH: own.uBlockH, uMatA: own.uMatA, uMatB: own.uMatB },
    colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  look.addCaster(mesh, depthMaterial);

  const occ = new THREE.DataTexture(new Uint8Array(OCC * OCC), OCC, OCC, THREE.RedFormat);
  occ.minFilter = occ.magFilter = THREE.LinearFilter;
  let index = new Int16Array(0); // cell -> instance, -1 = empty
  let alive = new Uint8Array(0);
  let shimmerAt = -100;
  const tmp = new THREE.Vector3();
  const c1 = new THREE.Color();

  const field: BlockField = {
    object3d: mesh,
    depthMaterial,
    w: 0,
    h: 0,
    cell: 1,
    occupancy: occ,
    setPicture(rows, materials, opts = {}) {
      const w = rows[0].length, h = rows.length;
      field.w = w; field.h = h; field.cell = cellSize(w, h);
      index = new Int16Array(w * h).fill(-1);
      alive = new Uint8Array(w * h);
      const t0 = opts.time ?? -10;
      const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? '.' : rows[y][x]);
      let n = 0;
      // the nearest row first: the sides hidden behind it are never shaded
      for (let y = h - 1; y >= 0; y--) {
        for (let x = 0; x < w; x++) {
          const ch = rows[y][x];
          if (ch === '.') continue;
          const f = FLAVOURS[LETTERS.indexOf(ch)];
          cellToWorld(x, y, w, h, tmp);
          iPos.setXYZW(n, tmp.x, 0, tmp.z, field.cell);
          c1.set(opts.cvd ? f.cvd : f.block);
          iCol.setXYZW(n, c1.r, c1.g, c1.b, Math.max(0, order.indexOf(materials[ch] ?? 'frosting')));
          const mask = (at(x, y - 1) !== '.' ? 1 : 0) | (at(x + 1, y) !== '.' ? 2 : 0) | (at(x, y + 1) !== '.' ? 4 : 0) | (at(x - 1, y) !== '.' ? 8 : 0)
            | (at(x + 1, y - 1) !== '.' ? 16 : 0) | (at(x + 1, y + 1) !== '.' ? 32 : 0) | (at(x - 1, y + 1) !== '.' ? 64 : 0) | (at(x - 1, y - 1) !== '.' ? 128 : 0);
          c1.set(opts.cvd ? f.cvd : f.deep);
          if (opts.cvd) c1.multiplyScalar(0.7);
          iDeep.setXYZW(n, c1.r, c1.g, c1.b, mask);
          iAnim.setXYZW(n, 1e9, -10, 0, opts.dropIn ? t0 + (h - 1 - y) * 0.03 + x * 0.004 : -10);
          iMisc.setXYZW(n, (x * 37 + y * 101) % 251 + 1.37, 0, atlasCell.symbol(f.id), 0);
          index[y * w + x] = n;
          alive[y * w + x] = 1;
          n++;
        }
      }
      useMesh(n > lightAbove ? light : base);
      geo.instanceCount = n;
      for (const a of [iPos, iCol, iDeep, iAnim, iMisc]) a.needsUpdate = true;
      // (the table's shade under the new blocks: it used to stay the last picture's until the first block was eaten)
      occDirty = true;
      field.update(t0);
    },
    pop(x, y, time) {
      const i = index[y * field.w + x];
      if (i < 0) return;
      iAnim.setX(i, time);
      iAnim.needsUpdate = true;
      alive[y * field.w + x] = 0;
      occDirty = true;
    },
    restore(x, y, time) {
      const i = index[y * field.w + x];
      if (i < 0) return;
      iAnim.setX(i, 1e9);
      iAnim.setW(i, time);
      iAnim.needsUpdate = true;
      alive[y * field.w + x] = 1;
      occDirty = true;
    },
    wobble(x, y, time, strength = 0.07) {
      if (x < 0 || y < 0 || x >= field.w || y >= field.h) return;
      const i = index[y * field.w + x];
      if (i < 0 || !alive[y * field.w + x]) return;
      iAnim.setY(i, time);
      iAnim.setZ(i, strength);
      iAnim.needsUpdate = true;
    },
    claim(x, y, on) {
      const i = index[y * field.w + x];
      if (i < 0) return;
      iMisc.setY(i, on ? 1 : 0);
      iMisc.needsUpdate = true;
    },
    setSymbols(on) {
      own.uSymbols.value = on ? 1 : 0;
    },
    shimmer(time) {
      shimmerAt = time;
    },
    has: (x, y) => x >= 0 && y >= 0 && x < field.w && y < field.h && alive[y * field.w + x] === 1,
    update(time) {
      const k = (time - shimmerAt) / 0.8;
      own.uShimmer.value = k >= 0 && k <= 1 ? -14 + 28 * k : 1e4;
      if (occDirty) {
        const d = occ.image.data as Uint8Array;
        d.fill(0);
        for (let y = 0; y < field.h; y++) for (let x = 0; x < field.w; x++) d[y * OCC + x] = alive[y * field.w + x] ? 255 : 0;
        occ.needsUpdate = true;
        occDirty = false;
      }
    },
    dispose() {
      look.removeCaster(mesh);
      geo.dispose();
      base.dispose();
      light.dispose();
      material.dispose();
      depthMaterial.dispose();
      occ.dispose();
    },
  };
  let occDirty = true;
  return field;
}

export { GLSL_NOISE };
