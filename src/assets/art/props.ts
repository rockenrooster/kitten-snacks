/**
 * Props (art bible section 7): wicker baskets, holding cushions, and the badges (numbers and
 * symbols) that float over them. Each is one instanced mesh.
 */
import * as THREE from 'three';
import { FLAVOURS } from '../palette.ts';
import { ATLAS, atlasCell, glyphAtlas } from './glyphs.ts';
import { LAYOUT } from './layout.ts';
import { GLSL_DEPTH_FS, GLSL_HEAD_FS, GLSL_HEAD_VS, GLSL_LIGHT } from './lighting.ts';
import type { Look } from './look.ts';

const WICKER = [0xcc9a57, 0xdbc28f, 0xe6e0d6, 0x6b4830, 0x8c4d33];
const CUSHION = [0xf7c9cf, 0x9fd0f5, 0xc9b6ee, 0xb04a86, 0x4f8a5a];
/** Rim glow of a cushion by state. */
export const CUSHION_STATE = { free: 0x7fe0c4, busy: 0xffd86b, last: 0xff8a6b, off: 0x000000 };

function instanced(base: THREE.BufferGeometry, capacity: number, names: string[]) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  for (const k of Object.keys(base.attributes)) geo.setAttribute(k, base.getAttribute(k));
  const attrs = names.map((n) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(n, a);
    return a;
  });
  geo.instanceCount = 0;
  return { geo, attrs };
}

// ---- baskets --------------------------------------------------------------------------------------

const BASKET_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec3 normal; in float aIn;
in vec4 iPos;   // world x, y, z; size (diameter)
in vec4 iCol;   // ribbon colour; squash (1 = rest, < 1 = pressed flat)
out vec3 vWorld; out vec3 vNormal; out vec3 vLocal; out vec3 vCol; out float vIn;
void main(){
  float s = iPos.w / 1.84, q = iCol.a;
  vec3 p = position * vec3(1.0 / sqrt(max(q, 0.2)), q, 1.0 / sqrt(max(q, 0.2)));
  vec3 wp = iPos.xyz + p * s;
  vWorld = wp; vNormal = normal; vLocal = position; vCol = iCol.rgb; vIn = aIn;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const BASKET_FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vLocal; in vec3 vCol; in float vIn;
uniform vec3 uWicker;
void main(){
  vec3 n = normalize(vNormal);
  float u = atan(vLocal.z, vLocal.x) * 5.5 / 3.14159, v = vLocal.y * 10.0;
  float over = mod(floor(u) + floor(v), 2.0);
  vec2 f = vec2(fract(u), fract(v));
  float strand = over > 0.5 ? sin(f.x * 3.14159) : sin(f.y * 3.14159);
  vec3 alb = uWicker * (0.66 + 0.44 * strand) * (0.92 + 0.14 * vnoise(vec2(u, v) * 3.0));
#ifndef TIER_LOW
  n = normalize(n + vec3(cos(atan(vLocal.z, vLocal.x)), 0.0, sin(atan(vLocal.z, vLocal.x))) * (strand - 0.6) * 0.5);
#endif
  float band = smoothstep(0.5, 0.52, vLocal.y) * smoothstep(0.66, 0.64, vLocal.y) * (1.0 - vIn);
  alb = mix(alb, vCol, band);
  alb = mix(alb, vec3(1.0, 0.965, 0.9), vIn);
  Surf s; s.albedo = alb; s.n = n; s.wrap = 0.45; s.shin = mix(24.0, 60.0, band); s.spec = mix(0.12, 0.35, band); s.refl = 0.04;
  s.trans = 0.0; s.rim = 0.2; s.ao = mix(1.0, 0.5 + 0.5 * smoothstep(0.26, 0.7, vLocal.y), vIn) * (0.7 + 0.3 * smoothstep(0.0, 0.3, vLocal.y)); s.transCol = vec3(0.0);
  fragColor = finish(shade(s, vWorld), vWorld);
}`;

function basketGeometry(segments: number): THREE.BufferGeometry {
  // profile: outer wall up, over the rim, inner wall down to a raised floor
  const pts: [number, number, number][] = [
    [0.0, 0.0, 0], [0.66, 0.0, 0], [0.74, 0.06, 0], [0.86, 0.32, 0], [0.9, 0.62, 0], [0.92, 0.7, 0], [0.88, 0.74, 0],
    [0.83, 0.72, 1], [0.8, 0.5, 1], [0.72, 0.3, 1], [0.0, 0.3, 1],
  ];
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const n = pts.length;
  const aIn = new Float32Array(g.getAttribute('position').count);
  for (let i = 0; i < aIn.length; i++) aIn[i] = pts[i % n][2];
  g.setAttribute('aIn', new THREE.Float32BufferAttribute(aIn, 1));
  g.deleteAttribute('uv');
  return g;
}

export interface Baskets {
  readonly object3d: THREE.Mesh;
  count: number;
  /** `squash` 1 = at rest; animate it for hops and landings. */
  set(i: number, x: number, y: number, z: number, color: number, squash?: number, size?: number): void;
  commit(): void;
  setWorld(world: number): void;
  dispose(): void;
}

export function createBaskets(look: Look, capacity = 64): Baskets {
  const base = basketGeometry(look.tier === 'high' ? 24 : look.tier === 'mid' ? 16 : 12);
  const { geo, attrs: [iPos, iCol] } = instanced(base, capacity, ['iPos', 'iCol']);
  const own = { uWicker: { value: new THREE.Color(WICKER[0]) } };
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: BASKET_VS, fragmentShader: BASKET_FS,
    uniforms: { ...look.uniforms, ...own }, defines: { ...look.defines }, side: THREE.DoubleSide,
  });
  const depth = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BASKET_VS, fragmentShader: GLSL_DEPTH_FS, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  look.addCaster(mesh, depth);
  const c = new THREE.Color();
  const baskets: Baskets = {
    object3d: mesh,
    count: 0,
    set(i, x, y, z, color, squash = 1, size = LAYOUT.basketSize) {
      iPos.setXYZW(i, x, y, z, size);
      c.set(FLAVOURS[color].block);
      iCol.setXYZW(i, c.r, c.g, c.b, squash);
    },
    commit() {
      geo.instanceCount = Math.min(baskets.count, capacity);
      iPos.needsUpdate = iCol.needsUpdate = true;
    },
    setWorld(world) {
      own.uWicker.value.set(WICKER[world - 1]);
    },
    dispose() {
      look.removeCaster(mesh);
      geo.dispose(); base.dispose(); material.dispose(); depth.dispose();
    },
  };
  return baskets;
}

// ---- cushions -------------------------------------------------------------------------------------

const CUSHION_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec3 normal;
in vec4 iPos;   // world x, y, z; diameter
in vec4 iCol;   // rim glow colour; squash
out vec3 vWorld; out vec3 vNormal; out vec3 vLocal; out vec3 vGlow;
void main(){
  float q = iCol.a;
  vec3 p = position;
  float r = length(p.xz);
  p.y *= 0.36 * q;
  p.y -= 0.1 * exp(-r * r * 9.0) * step(0.0, position.y);       // the button pinch
  p.xz *= 1.0 + (1.0 - q) * 0.35;
  p.y += 0.3 * 0.36;
  vec3 wp = iPos.xyz + p * iPos.w;
  vWorld = wp; vLocal = position; vGlow = iCol.rgb;
  vNormal = normalize(vec3(normal.x, normal.y * 2.2 + 0.25, normal.z));
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const CUSHION_FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vLocal; in vec3 vGlow;
uniform vec3 uFabric; uniform int uWorld;
void main(){
  vec3 n = normalize(vNormal);
  float a = atan(vLocal.z, vLocal.x), r = length(vLocal.xz) * 2.0;
  float seam = pow(abs(sin(a * 4.0)), 24.0) * smoothstep(0.1, 0.5, r);
  vec3 alb = uFabric;
  vec2 g = step(0.5, fract(vWorld.xz * 2.4));
  if (uWorld == 1 || uWorld == 5) alb = mix(alb, alb * 0.72 + vec3(0.2), (g.x + g.y) * 0.25);      // gingham / plaid
  alb *= (1.0 - 0.22 * seam) * (0.93 + 0.1 * vnoise(vWorld.xz * 40.0));
  alb *= 1.0 - 0.3 * smoothstep(0.2, 0.0, r);                                                       // the button dimple
  Surf s; s.albedo = alb; s.n = n; s.wrap = uWorld == 4 ? 0.75 : 0.5; s.shin = 14.0; s.spec = 0.05; s.refl = 0.0;
  s.trans = 0.0; s.rim = uWorld == 4 ? 0.7 : 0.3; s.ao = 0.75 + 0.25 * smoothstep(-0.3, 0.3, vLocal.y); s.transCol = vec3(0.0);
  vec3 col = shade(s, vWorld);
  col += vGlow * smoothstep(0.7, 1.0, r) * (0.55 + 0.25 * sin(uTime * 3.0));
  fragColor = finish(col, vWorld);
}`;

export interface Cushions {
  readonly object3d: THREE.Mesh;
  count: number;
  /** `glow`: one of CUSHION_STATE; `squash` 1 = puffed up, lower under a basket. */
  set(i: number, x: number, y: number, z: number, glow: number, squash?: number): void;
  commit(): void;
  setWorld(world: number): void;
  dispose(): void;
}

export function createCushions(look: Look, capacity = 8): Cushions {
  const base = new THREE.SphereGeometry(0.5, look.tier === 'low' ? 14 : 22, look.tier === 'low' ? 8 : 12);
  base.deleteAttribute('uv');
  const { geo, attrs: [iPos, iCol] } = instanced(base, capacity, ['iPos', 'iCol']);
  const own = { uFabric: { value: new THREE.Color(CUSHION[0]) }, uWorld: { value: 1 } };
  const material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CUSHION_VS, fragmentShader: CUSHION_FS, uniforms: { ...look.uniforms, ...own }, defines: { ...look.defines } });
  const depth = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CUSHION_VS, fragmentShader: GLSL_DEPTH_FS, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  look.addCaster(mesh, depth);
  const c = new THREE.Color();
  const cushions: Cushions = {
    object3d: mesh,
    count: 0,
    set(i, x, y, z, glow, squash = 1) {
      iPos.setXYZW(i, x, y, z, LAYOUT.cushionSize);
      c.set(glow);
      iCol.setXYZW(i, c.r, c.g, c.b, squash);
    },
    commit() {
      geo.instanceCount = Math.min(cushions.count, capacity);
      iPos.needsUpdate = iCol.needsUpdate = true;
    },
    setWorld(world) {
      own.uFabric.value.set(CUSHION[world - 1]);
      own.uWorld.value = world;
    },
    dispose() {
      look.removeCaster(mesh);
      geo.dispose(); base.dispose(); material.dispose(); depth.dispose();
    },
  };
  return cushions;
}

// ---- badges: numbers, symbols and marks, always sharp -------------------------------------------

const BADGE_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position;
in vec4 iPos;   // world anchor x, y, z; height of the glyph in world units
in vec4 iGlyph; // atlas cell (-1 = round plate), offset x, offset y in glyph heights, alpha
in vec4 iTint;  // colour, ring strength
out vec2 vUv; out vec4 vTint; out float vCell; out float vAlpha;
void main(){
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec2 o = (position.xy + iGlyph.yz) * iPos.w;
  vec3 wp = iPos.xyz + right * o.x + up * o.y;
  vUv = position.xy + 0.5; vTint = iTint; vCell = iGlyph.x; vAlpha = iGlyph.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const BADGE_FS = /* glsl */ `precision highp float;
uniform sampler2D uGlyphs;
in vec2 vUv; in vec4 vTint; in float vCell; in float vAlpha;
out vec4 fragColor;
void main(){
  if (vCell < -0.5) {                                   // a round plate with a coloured ring
    float d = length(vUv - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.94, d);
    vec3 c = mix(vec3(1.0, 0.975, 0.93), vTint.rgb, smoothstep(0.74, 0.8, d) * vTint.a);
    fragColor = vec4(pow(c, vec3(0.4545)), a * vAlpha);   // drawn after the composite pass: encode to sRGB here
  } else {
    float cell = floor(vCell + 0.5);   // the varying is interpolated: snap it back to a whole cell
    vec2 uv = (vec2(mod(cell, ${ATLAS.cols}.0), floor(cell / ${ATLAS.cols}.0)) + vec2(vUv.x, 1.0 - vUv.y)) / vec2(${ATLAS.cols}.0, ${ATLAS.rows}.0);
    vec4 g = texture(uGlyphs, uv);
    fragColor = vec4(pow(mix(vec3(0.045, 0.015, 0.01), vTint.rgb, g.r), vec3(0.4545)), g.a * vAlpha);
  }
}`;

export interface Badges {
  readonly object3d: THREE.Mesh;
  /** Start a new frame's list. */
  begin(): void;
  /** A plate with a number and the colour's symbol, anchored at a world point. `mark`: 'tick' | 'hourglass' replaces the number. */
  basket(x: number, y: number, z: number, value: number, color: number, size?: number, alpha?: number, mark?: 'tick' | 'hourglass'): void;
  /** A thought bubble: the colour's symbol under a cross ("their food is buried"). */
  waiting(x: number, y: number, z: number, color: number, size?: number, alpha?: number): void;
  /** A sleepy basket: a lilac plate with a Z over the number of baskets it still sleeps through. */
  nap(x: number, y: number, z: number, left: number, size?: number, alpha?: number): void;
  /** One glyph, any atlas cell (see glyphs.ts atlasCell). */
  glyph(x: number, y: number, z: number, cell: number, tint: number, size: number, alpha?: number): void;
  end(): void;
  dispose(): void;
}

/** Add `badges.object3d` to `look.overlay`, not to the scene. */
export function createBadges(capacity = 256): Badges {
  const base = new THREE.PlaneGeometry(1, 1);
  base.deleteAttribute('uv');
  base.deleteAttribute('normal');
  const { geo, attrs: [iPos, iGlyph, iTint] } = instanced(base, capacity, ['iPos', 'iGlyph', 'iTint']);
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: BADGE_VS, fragmentShader: BADGE_FS, uniforms: { uGlyphs: { value: glyphAtlas() } },
    transparent: true, depthTest: false, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  let n = 0;
  const c = new THREE.Color();
  const put = (x: number, y: number, z: number, size: number, cell: number, ox: number, oy: number, tint: number, alpha: number, ring = 0) => {
    if (n >= capacity) return;
    iPos.setXYZW(n, x, y, z, size);
    iGlyph.setXYZW(n, cell, ox, oy, alpha);
    c.set(tint);
    iTint.setXYZW(n, c.r, c.g, c.b, ring);
    n++;
  };
  const badges: Badges = {
    object3d: mesh,
    begin() {
      n = 0;
    },
    basket(x, y, z, value, color, size = 0.62, alpha = 1, mark) {
      const f = FLAVOURS[color];
      const ink = 0x5b3a2e;
      put(x, y, z, size * 1.9, -1, 0, 0, f.block, alpha, 1);
      put(x, y, z, size * 0.62, atlasCell.symbol(color), 0, 0.82, f.block, alpha);
      if (mark) put(x, y, z, size * 0.95, mark === 'tick' ? atlasCell.tick : atlasCell.hourglass, 0, -0.22, mark === 'tick' ? 0x3fae7a : ink, alpha);
      else {
        const s = String(Math.max(0, Math.round(value)));
        const w = 0.6;
        [...s].forEach((ch, i) => put(x, y, z, size * (s.length > 2 ? 0.8 : 1), atlasCell.digit(Number(ch)), (i - (s.length - 1) / 2) * w, -0.2, ink, alpha));
      }
    },
    waiting(x, y, z, color, size = 0.5, alpha = 1) {
      const f = FLAVOURS[color];
      put(x, y, z, size * 1.7, -1, 0, 0, 0xffffff, alpha * 0.92, 0);
      put(x, y, z, size, atlasCell.symbol(color), 0, 0, f.block, alpha);
      put(x, y, z, size * 1.15, atlasCell.cross, 0, 0, 0xff8a6b, alpha * 0.9);
    },
    nap(x, y, z, left, size = 0.5, alpha = 1) {
      put(x, y, z, size * 1.95, -1, 0, 0, 0x8f7fe0, alpha, 1);
      const s = String(Math.max(0, Math.round(left)));
      [...s].forEach((ch, i) => put(x, y, z, size * 0.95, atlasCell.digit(Number(ch)), (i - (s.length - 1) / 2) * 0.6 - 0.12, -0.1, 0x5b3a8e, alpha));
      put(x, y, z, size * 0.78, atlasCell.zed, 0.15, 1.35, 0xb9a8ff, alpha);
      put(x, y, z, size * 0.52, atlasCell.zed, 1.25, 3.0, 0xc9bcff, alpha * 0.85);
    },
    glyph(x, y, z, cell, tint, size, alpha = 1) {
      put(x, y, z, size, cell, 0, 0, tint, alpha);
    },
    end() {
      geo.instanceCount = n;
      iPos.needsUpdate = iGlyph.needsUpdate = iTint.needsUpdate = true;
    },
    dispose() {
      geo.dispose(); base.dispose(); material.dispose();
    },
  };
  return badges;
}
