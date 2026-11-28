/**
 * Effects (art bible section 10). One instanced mesh of quads; a particle is written once when it
 * is emitted and then moves entirely in the vertex shader (start point, velocity, gravity, one
 * bounce, life). Shapes are drawn by the fragment shader, so there are no textures except the
 * glyph atlas for the paw, the note and the Z.
 *
 *   const fx = createVfx(look);  scene.add(fx.object3d);
 *   fx.emit('fx.crumbs', position, { color: 0xf06fb0 });   each frame: fx.update(time);
 */
import * as THREE from 'three';
import { ATLAS, atlasCell, glyphAtlas } from './glyphs.ts';
import { GLSL_HEAD_VS } from './lighting.ts';
import type { Look } from './look.ts';

const SHAPE = { puff: 0, crumb: 1, star: 2, heart: 3, ring: 4, strip: 5, glyph: 6 } as const;

const VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position;
in vec4 aOrigin;  // start x, y, z; start time
in vec4 aVel;     // velocity; life in seconds
in vec4 aCol;     // colour (may exceed 1: it then glows); size
in vec4 aMisc;    // shape, gravity, spin, seed (or atlas cell for glyphs)
uniform float uTime;
out vec2 vUv; out vec4 vCol; out vec4 vMisc; out float vAge;
void main(){
  float t = uTime - aOrigin.w, life = aVel.w;
  float k = t / max(life, 0.001);
  vUv = position.xy * 2.0; vMisc = aMisc; vAge = k;
  if (t < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec4(0.0); return; }
  int shape = int(aMisc.x + 0.5);
  vec3 p = aOrigin.xyz + aVel.xyz * t * (1.0 - 0.35 * k);
  p.y += -0.5 * aMisc.y * t * t;
  if (aMisc.y > 0.0 && p.y < 0.03) p.y = 0.03 + abs(p.y - 0.03) * 0.3;      // one soft bounce on the table
  float size = aCol.a;
  float fade = 1.0;
  if (shape == ${SHAPE.puff}) { size *= 0.35 + 0.9 * k; fade = (1.0 - k) * 0.55; }
  else if (shape == ${SHAPE.ring}) { size *= 0.2 + 1.0 * sqrt(k); fade = 1.0 - k; }
  else if (shape == ${SHAPE.star}) { size *= sin(k * 3.1416) * (0.75 + 0.25 * sin(t * 30.0 + aMisc.w * 40.0)); }
  else if (shape == ${SHAPE.heart} || shape == ${SHAPE.glyph}) { size *= min(1.0, k * 6.0); fade = 1.0 - smoothstep(0.65, 1.0, k); p.x += sin(t * 5.0 + aMisc.w * 20.0) * 0.06 * aCol.a; }
  else if (shape == ${SHAPE.strip}) { fade = 1.0 - smoothstep(0.8, 1.0, k); p.x += sin(t * 4.0 + aMisc.w * 30.0) * 0.35; }
  else { size *= 1.0 - 0.6 * k * k; fade = 1.0 - smoothstep(0.75, 1.0, k); }
  vCol = vec4(aCol.rgb, fade);
  float a = aMisc.z * t + aMisc.w * 6.2832 * step(0.5, abs(aMisc.z));
  vec2 q = vec2(cos(a) * position.x - sin(a) * position.y, sin(a) * position.x + cos(a) * position.y);
  if (shape == ${SHAPE.strip}) q.y *= 0.4 + 0.6 * abs(cos(t * 9.0 + aMisc.w * 50.0));   // confetti tumbling
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  if (shape == ${SHAPE.ring}) { right = vec3(1.0, 0.0, 0.0); up = vec3(0.0, 0.0, -1.0); }  // rings lie on the table
  gl_Position = projectionMatrix * viewMatrix * vec4(p + (right * q.x + up * q.y) * size, 1.0);
}`;

const FS = /* glsl */ `precision highp float;
uniform sampler2D uGlyphs;
in vec2 vUv; in vec4 vCol; in vec4 vMisc; in float vAge;
out vec4 fragColor;
void main(){
  int shape = int(vMisc.x + 0.5);
  vec2 p = vUv; float r = length(p); float a;
  if (shape == ${SHAPE.puff}) a = smoothstep(1.0, 0.1, r);
  else if (shape == ${SHAPE.crumb}) a = smoothstep(0.06, 0.0, r - 0.72 - 0.2 * sin(atan(p.y, p.x) * 5.0 + vMisc.w * 30.0));
  else if (shape == ${SHAPE.star}) a = smoothstep(0.08, 0.0, pow(abs(p.x), 0.55) + pow(abs(p.y), 0.55) - 1.0);
  else if (shape == ${SHAPE.heart}) { vec2 h = vec2(abs(p.x), p.y * 1.1 - 0.1) * 1.25; /* lobes up, point down */ float e = h.y - sqrt(h.x) * 0.75 + 0.15; /* squared by hand: pow() of a negative number is NaN on phones */ float d = h.x * h.x + e * e; a = smoothstep(1.0, 0.86, d); }
  else if (shape == ${SHAPE.ring}) a = smoothstep(0.14, 0.04, abs(r - 0.82));
  else if (shape == ${SHAPE.strip}) a = step(abs(p.x), 0.45) * step(abs(p.y), 0.95);
  else { float cell = floor(vMisc.w + 0.5); vec2 uv = (vec2(mod(cell, ${ATLAS.cols}.0), floor(cell / ${ATLAS.cols}.0)) + vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5)) / vec2(${ATLAS.cols}.0, ${ATLAS.rows}.0); vec4 g = texture(uGlyphs, uv); a = g.a * g.r; }
  a *= vCol.a;
  if (a < 0.004) discard;
  vec3 col = vCol.rgb;
#ifdef DIRECT_OUT
  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));   // low tier: no composite pass, so encode here
#endif
  fragColor = vec4(col, a);
}`;

export type FxId =
  | 'fx.crumbs' | 'fx.sugar' | 'fx.popring' | 'fx.splat' | 'fx.sparkle' | 'fx.heart' | 'fx.sneeze' | 'fx.zzz' | 'fx.note'
  | 'fx.land' | 'fx.fullglow' | 'fx.confetti' | 'fx.shimmer' | 'fx.starburst' | 'fx.pawtrail' | 'fx.whistle' | 'fx.poof' | 'fx.tap' | 'fx.bonk';

export interface FxOptions {
  /** main colour (sRGB hex) */
  color?: number;
  /** size multiplier: pass the cell size for effects on the picture */
  scale?: number;
  /** direction for the effects that have one (sneeze, paw trail): radians, 0 = toward the player */
  yaw?: number;
}

export interface Vfx {
  readonly object3d: THREE.Mesh;
  emit(id: FxId, at: THREE.Vector3, opts?: FxOptions): void;
  /** The world's slow drifting specks. Call every frame; it emits a few when needed. */
  ambient(world: number, time: number): void;
  update(time: number): void;
  dispose(): void;
}

const CONFETTI = [0xff7fb0, 0xffd86b, 0x7fe0c4, 0x8ec9ff, 0xb79cf2, 0xff8a6b, 0xffffff, 0x7cc43a];

export function createVfx(look: Look): Vfx {
  const capacity = look.tier === 'high' ? 1536 : look.tier === 'mid' ? 768 : 320;
  const amount = look.tier === 'high' ? 1 : look.tier === 'mid' ? 0.6 : 0.3;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const make = (name: string) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  };
  const aOrigin = make('aOrigin'), aVel = make('aVel'), aCol = make('aCol'), aMisc = make('aMisc');
  for (let i = 0; i < capacity; i++) aOrigin.setW(i, -1e6);
  geo.instanceCount = capacity;
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS,
    uniforms: { uTime: look.uniforms.uTime, uGlyphs: { value: glyphAtlas() } }, defines: { ...look.defines },
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;

  let head = 0;
  let now = 0;
  let dirty = false;
  let seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const c = new THREE.Color();
  const put = (shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, color: number, glow: number, size: number, gravity = 0, spin = 0, extra = -1, delay = 0) => {
    const i = head;
    head = (head + 1) % capacity;
    aOrigin.setXYZW(i, x, y, z, now + delay);
    aVel.setXYZW(i, vx, vy, vz, life);
    c.set(color).multiplyScalar(glow);
    aCol.setXYZW(i, c.r, c.g, c.b, size);
    aMisc.setXYZW(i, shape, gravity, spin, extra >= 0 ? extra : rnd());
    dirty = true;
  };
  const n = (count: number) => Math.max(1, Math.round(count * amount));
  let lastAmbient = 0;

  const fx: Vfx = {
    object3d: mesh,
    emit(id, at, o = {}) {
      const s = o.scale ?? 1;
      const col = o.color ?? 0xffffff;
      const { x, y, z } = at;
      switch (id) {
        case 'fx.crumbs':
          for (let i = 0; i < n(8); i++) { const a = rnd() * 6.283, v = (1.2 + rnd() * 1.2) * s; put(SHAPE.crumb, x, y + 0.4 * s, z, Math.cos(a) * v, (2.6 + rnd() * 1.6) * s, Math.sin(a) * v, 0.45 + rnd() * 0.15, col, 0.85 + rnd() * 0.3, (0.1 + rnd() * 0.08) * s, 9 * s, 6 * (rnd() - 0.5)); }
          break;
        case 'fx.sugar':
          for (let i = 0; i < n(6); i++) { const a = rnd() * 6.283; put(SHAPE.puff, x + Math.cos(a) * 0.2 * s, y + 0.5 * s, z + Math.sin(a) * 0.2 * s, Math.cos(a) * 0.5 * s, 0.4 * s, Math.sin(a) * 0.5 * s, 0.5, 0xfffaf0, 1, (0.5 + rnd() * 0.4) * s); }
          break;
        case 'fx.popring':
          put(SHAPE.ring, x, y + 0.85 * s, z, 0, 0, 0, 0.25, col, 1.6, 1.1 * s);
          break;
        case 'fx.splat':
          for (let i = 0; i < 3; i++) { const a = rnd() * 6.283; put(SHAPE.puff, x + Math.cos(a) * 0.9 * s, y + 0.84 * s, z + Math.sin(a) * 0.9 * s, 0, 0, 0, 1.5, col, 1.1, 0.3 * s); }
          break;
        case 'fx.sparkle':
          for (let i = 0; i < n(3); i++) put(SHAPE.star, x + (rnd() - 0.5) * 0.7 * s, y + (0.6 + rnd() * 0.6) * s, z + (rnd() - 0.5) * 0.7 * s, 0, 0.3 * s, 0, 0.6, col, 2.4, (0.3 + rnd() * 0.25) * s, 0, 0, -1, rnd() * 0.2);
          break;
        case 'fx.heart':
          put(SHAPE.heart, x, y + 1.0 * s, z, 0, 1.3 * s, 0, 0.9, o.color ?? 0xff7fb0, 1.3, 0.45 * s);
          break;
        case 'fx.sneeze': {
          const yaw = o.yaw ?? 0;
          const dx = Math.sin(yaw), dz = Math.cos(yaw);
          put(SHAPE.puff, x + dx * 0.4 * s, y + 0.5 * s, z + dz * 0.4 * s, dx * 1.2 * s, 0.2, dz * 1.2 * s, 0.4, 0xffffff, 1, 0.6 * s);
          for (let i = 0; i < n(5); i++) put(SHAPE.crumb, x + dx * 0.3 * s, y + 0.5 * s, z + dz * 0.3 * s, (dx * 2.4 + (rnd() - 0.5)) * s, (1 + rnd()) * s, (dz * 2.4 + (rnd() - 0.5)) * s, 0.4, col, 1, 0.09 * s, 9 * s, 5);
          break;
        }
        case 'fx.zzz':
          for (let i = 0; i < 3; i++) put(SHAPE.glyph, x + i * 0.14 * s, y + (0.9 + i * 0.22) * s, z, 0.12 * s, 0.5 * s, 0, 1.5, 0xffffff, 1.2, (0.22 + i * 0.07) * s, 0, 0, atlasCell.zed, i * 0.35);
          break;
        case 'fx.note':
          put(SHAPE.glyph, x, y + 1.2 * s, z, 0.2 * s, 1.1 * s, 0, 1.0, col, 1.6, 0.5 * s, 0, 0, atlasCell.note);
          break;
        case 'fx.land':
          for (let i = 0; i < n(10); i++) { const a = (i / n(10)) * 6.283; put(SHAPE.puff, x + Math.cos(a) * 0.8, y + 0.1, z + Math.sin(a) * 0.8, Math.cos(a) * 1.3, 0.25, Math.sin(a) * 1.3, 0.45, 0xfff4e0, 1, 0.5); }
          break;
        case 'fx.fullglow':
          put(SHAPE.ring, x, y + 0.5, z, 0, 0, 0, 0.5, col, 2.2, 2.6);
          for (let i = 0; i < n(6); i++) { const a = rnd() * 6.283; put(SHAPE.star, x + Math.cos(a) * 0.8, y + 0.8 + rnd() * 0.6, z + Math.sin(a) * 0.8, 0, 0.6, 0, 0.7, 0xfff2b0, 2.6, 0.34, 0, 0, -1, rnd() * 0.25); }
          break;
        case 'fx.confetti':
          for (let i = 0; i < n(160); i++) { const side = i % 2 ? -1 : 1; put(SHAPE.strip, side * 6.5 + (rnd() - 0.5), y + 0.5 + rnd(), z + (rnd() - 0.5) * 8, -side * (2.5 + rnd() * 4.5), 7 + rnd() * 5, (rnd() - 0.5) * 3, 2.5, CONFETTI[i % 8], 1.1, 0.2 + rnd() * 0.12, 5.5, 4 * (rnd() - 0.5), -1, rnd() * 0.25); }
          break;
        case 'fx.shimmer':
          for (let i = 0; i < n(40); i++) { const px = (rnd() - 0.5) * 11; const pz = (rnd() - 0.5) * 12; put(SHAPE.star, x + px, y + 0.9 + rnd() * 0.5, z + pz, 0, 0.35, 0, 0.7, 0xfff6c8, 3, 0.3 + rnd() * 0.3, 0, 0, -1, ((px * 0.6 + pz + 14) / 28) * 0.8); }
          break;
        case 'fx.starburst':
          for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; put(SHAPE.star, x, y, z, Math.cos(a) * 2.4 * s, Math.sin(a) * 2.4 * s + 1, 0, 0.6, o.color ?? 0xffd86b, 2.6, 0.4 * s); }
          break;
        case 'fx.pawtrail':
          put(SHAPE.glyph, x, 0.05, z, 0, 0, 0, 0.8, col, 0.9, 0.3 * s, 0, 0, atlasCell.paw);
          break;
        case 'fx.whistle':
          for (let i = 0; i < 3; i++) put(SHAPE.ring, x, y + 0.6, z, 0, 0, 0, 0.7, col, 2, 3.2, 0, 0, -1, i * 0.16);
          for (let i = 0; i < 3; i++) put(SHAPE.glyph, x + (i - 1) * 0.5, y + 1.2, z, (i - 1) * 0.4, 1.2, 0, 1.0, col, 1.6, 0.42, 0, 0, atlasCell.note, i * 0.12);
          break;
        case 'fx.poof':
          for (let i = 0; i < n(12); i++) { const a = rnd() * 6.283; put(SHAPE.puff, x, y + 0.4, z, Math.cos(a) * 1.6, 0.6 + rnd(), Math.sin(a) * 1.6, 0.55, 0xffffff, 1, 0.7 + rnd() * 0.4); }
          break;
        case 'fx.bonk':
          // head bonk: `at` is the top of the head, scale the kitten's height (the game passes at least 0.85). Made to be
          // seen in a crowd: a white flash, an impact ring, three stars thrown out, then three dizzy stars in turn
          put(SHAPE.puff, x, y, z, 0, 0.3 * s, 0, 0.25, 0xffffff, 1.8, 0.9 * s);
          put(SHAPE.ring, x, y - 0.1 * s, z, 0, 0, 0, 0.32, o.color ?? 0xffe07a, 2.2, 1.5 * s);
          for (let i = 0; i < 3; i++) { const a = 0.5 + i * 1.07 + rnd() * 0.3; put(SHAPE.star, x, y + 0.1 * s, z, Math.cos(a) * 1.5 * s, (0.9 + Math.sin(a) * 1.1) * s, 0, 0.45, 0xffffff, 2.8, 0.34 * s, 3 * s); }
          for (let i = 0; i < 3; i++) { const a = i * 2.094 + rnd() * 0.6; put(SHAPE.star, x + Math.cos(a) * 0.34 * s, y + (0.22 + i * 0.07) * s, z + Math.sin(a) * 0.14 * s, Math.cos(a) * 0.2 * s, 0.25 * s, 0, 0.7, o.color ?? 0xffe07a, 2.6, 0.36 * s, 0, 0, -1, 0.25 + i * 0.25); }
          break;
        case 'fx.tap':
          put(SHAPE.ring, x, y + 0.06, z, 0, 0, 0, 0.35, 0xffffff, 1.8, 1.7 * s);
          break;
      }
    },
    ambient(world, time) {
      if (look.tier === 'low' || time - lastAmbient < 0.5) return;
      lastAmbient = time;
      const x = (rnd() - 0.5) * 16, z = -12 + rnd() * 22;
      if (world === 1) put(SHAPE.puff, x - 3, 2 + rnd() * 4, z - 4, 0.12, -0.05, 0.05, 7, 0xfff0c8, 1.4, 0.05 + rnd() * 0.05);            // dust in the sunbeams
      else if (world === 2) put(SHAPE.puff, x, 1 + rnd() * 3, z, 0.35, 0.04, 0.1, 8, 0xffffff, 1.1, 0.07 + rnd() * 0.05);              // pollen fluff
      else if (world === 3) put(SHAPE.puff, -5 + rnd() * 0.6, 3 + rnd() * 0.4, -11.8, 0.06, 0.55, 0, 3.5, 0xffffff, 0.9, 0.45 + rnd() * 0.3); // steam from the teapot
      else if (world === 4) put(SHAPE.star, x, 1.5 + rnd() * 4, z - 3, 0, 0.05, 0, 2.2, [0xffd27a, 0xff9ad0, 0x9af0e0][Math.floor(rnd() * 3)], 2.2, 0.16 + rnd() * 0.14); // slow twinkles
      else put(SHAPE.puff, x, 6 + rnd() * 2, z - 2, 0.2, -0.9, 0.15, 7, 0xffffff, 1.3, 0.07 + rnd() * 0.06);                         // drifting snow
    },
    update(time) {
      now = time;
      if (dirty) {
        aOrigin.needsUpdate = aVel.needsUpdate = aCol.needsUpdate = aMisc.needsUpdate = true;
        dirty = false;
      }
    },
    dispose() {
      geo.dispose();
      material.dispose();
    },
  };
  return fx;
}
