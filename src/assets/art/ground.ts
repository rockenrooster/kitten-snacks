/**
 * The table everything stands on (art bible sections 7 and 8.1): one plane, one shader. The world's
 * table surface, the serving board, the doily under the picture, the tray under the cushions and
 * the lane mats are all drawn as shapes in the fragment shader, so they cost no geometry.
 * Blocks darken the doily around them through the block field's occupancy texture.
 *
 * Painted once (review, 2026-12-22: these patterns, worked out for every pixel of every frame, were the most expensive
 * thing in the game: the table alone took a phone's graphics from 60 frames a second to 43). The part of the table in
 * view is painted into a texture, once fully lit and once fully in the shade (the colour is linear between the two:
 * lighting.ts shadeVis); every frame then only looks the two up and mixes them by the moving shadows, the leaves and the
 * firelight. A block that is eaten repaints the few cells round it. Where the painting does not reach, or the camera has
 * come much closer than it was painted for, the full shader draws the table as before (`live`), until the camera rests
 * and the part in view is painted again.
 */
import * as THREE from 'three';
import { LAYOUT, frameCamera } from './layout.ts';
import { GLSL_HEAD_FS, GLSL_HEAD_VS, GLSL_LIGHT, GLSL_TONE } from './lighting.ts';
import type { Look } from './look.ts';

const VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position;
out vec3 vWorld;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;

/** Painting: rectangles of the table (world x, z) into the texture that covers uRegion. */
const PAINT_VS = /* glsl */ `precision highp float;
in vec3 position;        // a unit square
in vec4 iRect;           // min x, min z, max x, max z
uniform vec4 uRegion;
out vec3 vWorld;
void main(){
  vec2 p = mix(iRect.xy, iRect.zw, position.xy);
  vWorld = vec3(p.x, 0.0, p.y);
  gl_Position = vec4((p - uRegion.xy) / (uRegion.zw - uRegion.xy) * 2.0 - 1.0, 0.0, 1.0);
}`;

/** The painted table: a grid over uRegion; the leaves' moving shade and (on the low tier) the vignette by the vertex. */
const SHOW_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position;        // a unit square, finely divided
uniform vec4 uRegion;
uniform float uDapple, uTime;
out vec3 vWorld; out vec2 vUv; out float vLeaf; out vec3 vDim;
#ifdef DIRECT_OUT
${GLSL_TONE}
#endif
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  vUv = position.xy;
  vec2 p = mix(uRegion.xy, uRegion.zw, position.xy);
  vWorld = vec3(p.x, 0.0, p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  // (lighting.ts keyDapple, its noise worked out here: the leaves are far larger than the grid)
  vLeaf = uDapple <= 0.0 ? 0.0 : vnoise(p * 0.34 + vec2(uTime * 0.03, 0.0)) * 0.62 + vnoise(p * 0.9 - vec2(0.0, uTime * 0.021)) * 0.38;
#ifdef DIRECT_OUT
  vDim = pow(vignetteAt(gl_Position.xy / gl_Position.w * 0.5 + 0.5), vec3(0.4545));
#else
  vDim = vec3(1.0);
#endif
}`;

const SHOW_FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec2 vUv; in float vLeaf; in vec3 vDim;
uniform sampler2D uLit, uDark;
uniform float uFlick, uRaw;
void main(){
  vec3 lit = texture(uLit, vUv).rgb;
  float vis = uFlick * (uDapple <= 0.0 ? 1.0 : 1.0 - uDapple * smoothstep(0.38, 0.62, vLeaf));
#ifdef DIRECT_OUT
  // painted as the screen shows it, tone and all; only the vignette stays with the screen. Where the light moves (leaves,
  // firelight) it is mixed first and toned after, as the materials do
  if (uRaw > 0.5) { vec3 dark = texture(uDark, vUv).rgb; lit = toSRGB(gradeFlat(toneMap(mix(dark * dark, lit * lit, vis) * 2.0))); }
  fragColor = vec4(lit * vDim, 1.0);
#else
  vis *= shadowAt(vWorld, vec3(0.0, 1.0, 0.0));
  vec3 dark = texture(uDark, vUv).rgb;
  fragColor = vec4(mix(dark * dark, lit * lit, vis) * 2.0, 1.0);   // (stored as its square root, halved: 8 bits do)
#endif
}`;

/** PAINT: into two textures, lit and in the shade; else straight to the screen. */
const FS = /* glsl */ `#ifdef PAINT
precision highp float;
precision highp int;
precision highp sampler2DShadow;
uniform vec3 cameraPosition;
layout(location = 0) out vec4 outLit;
layout(location = 1) out vec4 outDark;
#else
${GLSL_HEAD_FS}
#endif
${GLSL_LIGHT}
in vec3 vWorld;
uniform int uWorld;
uniform float uRaw;      // painting for the low tier: 1 = keep the light as it is (it moves: SHOW_FS tones it), 0 = toned
uniform vec4 uPicture;   // centre x, centre z, half width, half depth of the picture
uniform vec4 uOccMap;    // min x, min z of the picture, cell size, 1 = occupancy valid
uniform sampler2D uOcc;
uniform vec3 uTray;      // half width, z, 1 = shown
uniform vec4 uLanes;     // count, pitch, front z, depth
float rbox(vec2 p, vec2 c, vec2 h, float r){ vec2 d = abs(p - c) - h + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }

vec3 wood(vec2 p, vec3 a, vec3 b){
  float g = vnoise(vec2(p.x * 0.33, p.y * 3.1));
  float rings = sin((p.y + g * 1.7) * 6.5) * 0.5 + 0.5;
  float seam = smoothstep(0.03, 0.0, abs(fract(p.y / 2.7) - 0.5) - 0.47);
  return mix(a, b, rings * 0.5 + g * 0.35) * (1.0 - 0.3 * seam) * (0.94 + 0.12 * vnoise(p * 9.0));
}

void main(){
  vec2 p = vWorld.xz;
  vec3 alb; float spec = 0.06, shin = 20.0, refl = 0.0, wrap = 0.3;
  // ---- the table of this world ----
  if (uWorld == 1) {                       // honey wood counter
    alb = wood(p, vec3(0.80, 0.56, 0.30), vec3(0.62, 0.38, 0.17)); spec = 0.12; refl = 0.05;
  } else if (uWorld == 2) {                // gingham blanket on grass
    vec2 c = step(0.5, fract(p / 1.3));
    alb = mix(vec3(0.96, 0.92, 0.84), vec3(0.86, 0.20, 0.20), (c.x + c.y) * 0.5);
    alb *= 0.93 + 0.1 * vnoise(p * 26.0);
    float cloth = rbox(p, vec2(0.0, 3.2), vec2(8.6, 13.8), 0.6);
    vec3 grass = mix(vec3(0.30, 0.56, 0.18), vec3(0.50, 0.74, 0.26), vnoise(p * 1.7)) * (0.85 + 0.3 * vnoise(p * 11.0));
    alb = mix(alb, grass, smoothstep(-0.05, 0.05, cloth));
    alb *= 1.0 - 0.35 * smoothstep(0.5, 0.0, abs(cloth)) * step(0.0, cloth);
    wrap = 0.5;
  } else if (uWorld == 3) {                // linen tablecloth with a stitched pattern
    alb = vec3(0.93, 0.90, 0.86) * (0.95 + 0.07 * vnoise(p * vec2(60.0, 4.0)) * vnoise(p * vec2(4.0, 60.0)) * 2.0);
    vec2 g = abs(fract(p / 1.6) - 0.5);
    float stitch = smoothstep(0.1, 0.06, length(g)) + smoothstep(0.02, 0.0, min(g.x, g.y)) * 0.25;
    alb = mix(alb, vec3(0.55, 0.66, 0.84), stitch * 0.5);
    wrap = 0.5;
  } else if (uWorld == 4) {                // dark marble counter
    float v = abs(sin((p.x + vnoise(p * 0.55) * 4.2) * 1.25 + vnoise(p * 2.1) * 2.2));
    alb = mix(vec3(0.10, 0.09, 0.20), vec3(0.20, 0.17, 0.34), vnoise(p * 0.8));
    alb = mix(alb, vec3(0.50, 0.45, 0.75), pow(max(1.0 - v, 0.0), 22.0) * 0.3);
    spec = 0.5; shin = 120.0; refl = 0.35;
  } else {                                 // dark cabin planks with a knitted runner
    alb = wood(p.yx * vec2(1.0, 1.0), vec3(0.44, 0.27, 0.17), vec3(0.30, 0.17, 0.10)); spec = 0.1;
    float run = rbox(p, vec2(0.0, 3.2), vec2(7.6, 14.0), 0.3);
    vec2 k = fract(p * vec2(3.2, 3.2));
    vec3 knit = vec3(0.70, 0.14, 0.14) * (0.8 + 0.3 * sin((k.x + abs(k.y - 0.5)) * 6.2832));
    vec2 sn = abs(fract(p / 2.2) - 0.5);
    knit = mix(knit, vec3(0.96, 0.95, 0.92), smoothstep(0.09, 0.06, min(sn.x, sn.y)) * smoothstep(0.34, 0.28, max(sn.x, sn.y)) * 0.8);
    alb = mix(knit, alb, smoothstep(-0.04, 0.04, run));
    wrap = 0.45;
  }
  float ao = 1.0;

  // ---- lane mats and the tray ----
  if (uLanes.x > 0.5) {
    float lx = (p.x / uLanes.y) + (uLanes.x - 1.0) * 0.5;
    float li = clamp(floor(lx + 0.5), 0.0, uLanes.x - 1.0);
    float d = rbox(p, vec2((li - (uLanes.x - 1.0) * 0.5) * uLanes.y, uLanes.z + uLanes.w * 0.5 - 0.9), vec2(0.98, uLanes.w * 0.5 + 0.2), 0.7);
    alb = mix(alb, alb * 0.72 + vec3(0.16, 0.14, 0.12), smoothstep(0.03, -0.03, d) * 0.55);
    ao *= 1.0 - 0.25 * smoothstep(0.35, 0.0, d) * step(0.0, d);
  }
  if (uTray.z > 0.5) {
    float d = rbox(p, vec2(0.0, uTray.y), vec2(uTray.x, 1.12), 0.9);
    vec3 trayCol = uWorld == 4 ? vec3(0.42, 0.30, 0.55) : uWorld == 2 ? vec3(0.78, 0.60, 0.36) : uWorld == 5 ? vec3(0.30, 0.42, 0.30) : vec3(0.90, 0.84, 0.74);
    alb = mix(alb, trayCol * (0.94 + 0.1 * vnoise(p * 8.0)), smoothstep(0.03, -0.03, d));
    alb *= 1.0 + 0.18 * smoothstep(0.1, 0.0, abs(d + 0.1));
    ao *= 1.0 - 0.3 * smoothstep(0.4, 0.0, d) * step(0.0, d);
  }

  // ---- the serving board and the doily ----
  vec2 pc = uPicture.xy;
  float db = rbox(p, vec2(0.0, ${LAYOUT.pictureZ.toFixed(1)}), vec2(${(LAYOUT.boardW / 2 + 0.75).toFixed(2)}, ${(LAYOUT.boardD / 2 + 0.75).toFixed(2)}), 1.0);
  vec3 boardCol = uWorld == 1 ? vec3(0.72, 0.80, 0.84) : uWorld == 2 ? wood(p * 1.4, vec3(0.86, 0.68, 0.44), vec3(0.74, 0.54, 0.32))
                : uWorld == 3 ? vec3(0.78, 0.80, 0.84) : uWorld == 4 ? vec3(0.95, 0.80, 0.90) : vec3(0.30, 0.31, 0.36);
  if (uWorld == 1) boardCol = mix(boardCol, vec3(0.92, 0.95, 0.97), pow(max(1.0 - abs(sin((p.x + vnoise(p * 0.7) * 3.0) * 1.6)), 0.0), 10.0) * 0.5);
  float onBoard = smoothstep(0.03, -0.03, db);
  alb = mix(alb, boardCol, onBoard);
  if (onBoard > 0.5) { spec = uWorld == 2 ? 0.08 : 0.3; shin = 70.0; refl = uWorld == 2 ? 0.02 : 0.14; }
  alb *= 1.0 + 0.22 * smoothstep(0.12, 0.0, abs(db + 0.14));             // bevel light on the rim
  ao *= 1.0 - 0.38 * smoothstep(0.55, 0.0, db) * step(0.0, db);            // the board's own shadow on the table
  // doily: cream lace with a scalloped edge, a little larger than the picture
  vec2 q = p - pc;
  float sc = 0.16 * (sin(q.x * 6.2832 / 0.9) * step(abs(q.x), uPicture.z) + sin(q.y * 6.2832 / 0.9) * step(abs(q.y), uPicture.w)) * 0.5;
  float dd = rbox(p, pc, uPicture.zw + 0.42 + sc, 0.5);
  float lace = smoothstep(0.03, -0.03, dd);
  vec2 hole = abs(fract(q / 0.45) - 0.5);
  float holes = smoothstep(0.16, 0.12, length(hole)) * smoothstep(-0.55, -0.2, dd) ;
  vec3 doily = vec3(1.0, 0.975, 0.93) * (0.96 + 0.05 * vnoise(p * 30.0));
  alb = mix(alb, mix(doily, boardCol * 0.96, holes * 0.8), lace * 0.95);
  if (lace > 0.5) { spec = 0.04; refl = 0.0; wrap = 0.55; }

  // ---- contact shade from the blocks ----
  if (uOccMap.w > 0.5) {
    vec2 cu = (p - uOccMap.xy) / uOccMap.z;
    float o = 0.0;
    o += texture(uOcc, (cu + vec2(0.45, 0.0)) / 64.0).r + texture(uOcc, (cu + vec2(-0.45, 0.0)) / 64.0).r;
    o += texture(uOcc, (cu + vec2(0.0, 0.45)) / 64.0).r + texture(uOcc, (cu + vec2(0.0, -0.45)) / 64.0).r;
    o += texture(uOcc, cu / 64.0).r * 2.0;
    ao *= 1.0 - 0.5 * clamp(o / 6.0 * 1.4, 0.0, 1.0);
  }

  Surf s; s.albedo = alb; s.n = vec3(0.0, 1.0, 0.0); s.wrap = wrap; s.shin = shin; s.spec = spec; s.refl = refl;
  s.trans = 0.0; s.rim = 0.0; s.ao = ao; s.transCol = vec3(0.0);
#ifdef PAINT
  vec3 lit = hazed(shadeVis(s, vWorld, 1.0), vWorld), dark = hazed(shadeVis(s, vWorld, 0.0), vWorld);
  bool toned = false;
#ifdef DIRECT_OUT
  if (uRaw < 0.5) { lit = toSRGB(gradeFlat(toneMap(lit))); dark = toSRGB(gradeFlat(toneMap(dark))); toned = true; }
#endif
  if (!toned) { lit = sqrt(clamp(lit * 0.5, 0.0, 1.0)); dark = sqrt(clamp(dark * 0.5, 0.0, 1.0)); }
  float grain = (hash12(gl_FragCoord.xy * 1.7) - 0.5) / 255.0;  // no steps in a smooth gradient of 8 bits
  outLit = vec4(lit + grain, 1.0);
  outDark = vec4(dark + grain, 1.0);
#else
  fragColor = finish(shade(s, vWorld), vWorld);
#endif
}`;

/** The plane's edges (world x and z). */
const EDGE = { x: 40, z0: -51, z1: 39 };
/** at most this many rectangles repainted in a frame (more: one round all of them) */
const RECTS = 24;
/** a rectangle on the table: min x, min z, max x, max z */
type Rect = [number, number, number, number];

export interface Ground {
  readonly object3d: THREE.Group;
  /**
   * Every frame, before the scene is drawn: keeps the painting of the table up to date for this camera. `live`: do not
   * paint, draw it in full (a camera that never rests). Never called (the lab): always in full.
   */
  update(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, dt: number, live?: boolean): void;
  /** The painting is lost (the graphics context came back): paint it again. */
  invalidate(): void;
  /** for the checks: paintings made, cells repainted, and what is in view now ('painted', 'both', 'live') */
  readonly stats: { paints: number; patches: number; now: string; w: number; h: number };
  setWorld(world: number): void;
  /** Size of the picture in cells and its cell size; pass the block field's occupancy texture. */
  setPicture(w: number, h: number, cell: number, occupancy: THREE.Texture | null): void;
  setTray(slots: number): void;
  setLanes(lanes: number, rows?: number): void;
  dispose(): void;
}

export function createGround(look: Look): Ground {
  const own = {
    uWorld: { value: 1 },
    uPicture: { value: new THREE.Vector4(0, LAYOUT.pictureZ, 3, 3) },
    uOccMap: { value: new THREE.Vector4(0, 0, 1, 0) },
    uOcc: { value: null as THREE.Texture | null },
    uTray: { value: new THREE.Vector3(5, LAYOUT.trayZ, 0) },
    uLanes: { value: new THREE.Vector4(0, LAYOUT.lanePitch, LAYOUT.laneZ, 8) },
  };
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS,
    uniforms: { ...look.uniforms, ...own }, defines: { ...look.defines },
  });
  // the whole plane, or (with a painting in the middle) the ring round it: two rectangles, eight corners
  const geo = new THREE.BufferGeometry();
  const corners = new Float32Array(24);
  geo.setAttribute('position', new THREE.BufferAttribute(corners, 3));
  geo.setIndex([0, 1, 4, 1, 5, 4, 1, 2, 5, 2, 6, 5, 2, 3, 6, 3, 7, 6, 3, 0, 7, 0, 4, 7]);
  let hole = true;
  const ring = (r: Rect | null) => {
    if (!r && !hole) return;
    hole = !!r;
    const [x0, z0, x1, z1] = r ?? [0, 0, 0, 0];
    corners.set([-EDGE.x, 0, EDGE.z0, -EDGE.x, 0, EDGE.z1, EDGE.x, 0, EDGE.z1, EDGE.x, 0, EDGE.z0, x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0]);
    geo.getAttribute('position').needsUpdate = true;
  };
  ring(null);
  const live = new THREE.Mesh(geo, material);
  live.frustumCulled = false;
  // drawn after everything that stands on it: what is under the food and the kittens is never worked out
  live.renderOrder = 8;
  const group = new THREE.Group();
  group.add(live);

  // ---- the painting ----
  const paint = { uRegion: { value: new THREE.Vector4() }, uLit: { value: null as THREE.Texture | null }, uDark: { value: null as THREE.Texture | null }, uRaw: { value: 0 } };
  const rects = new THREE.InstancedBufferAttribute(new Float32Array(RECTS * 4), 4);
  rects.setUsage(THREE.DynamicDrawUsage);
  const paintGeo = new THREE.InstancedBufferGeometry();
  paintGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  paintGeo.setIndex([0, 1, 2, 0, 2, 3]);
  paintGeo.setAttribute('iRect', rects);
  const paintMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: PAINT_VS, fragmentShader: FS, uniforms: { ...look.uniforms, ...own, uRegion: paint.uRegion, uRaw: paint.uRaw },
    defines: { ...look.defines, PAINT: 1 }, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  });
  const painter = new THREE.Mesh(paintGeo, paintMat);
  painter.frustumCulled = false;
  const easel = new THREE.Scene();
  easel.add(painter);
  const showGeo = new THREE.PlaneGeometry(1, 1, 40, 88).translate(0.5, 0.5, 0);
  const showMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: SHOW_VS, fragmentShader: SHOW_FS, uniforms: { ...look.uniforms, ...paint }, defines: { ...look.defines }, side: THREE.DoubleSide,
  });
  const show = new THREE.Mesh(showGeo, showMat);
  show.frustumCulled = false;
  show.renderOrder = 8;
  show.visible = false;
  group.add(show);
  let target: THREE.WebGLRenderTarget | null = null;
  /** what is painted: the rectangle, how fine (pixels a unit), and the blocks as they were then */
  let region: Rect | null = null;
  let fine = 0;
  let stale = true;
  /** how long the camera has rested, and how long ago the last whole painting was */
  let still = 0;
  let since = 0;
  let lastPx = 1;
  const seen = new Uint8Array(64 * 64);
  let seenVersion = -1;
  const lastPos = new THREE.Vector3();
  const home = new THREE.PerspectiveCamera(28, 0.5, 1, 300);
  const ray = new THREE.Vector3();
  const stats = { paints: 0, patches: 0, now: 'live', w: 0, h: 0 };

  /** The part of the table a camera sees (its corners' rays down to the table), within the plane. */
  const footprint = (cam: THREE.PerspectiveCamera, out: Rect): Rect => {
    cam.updateMatrixWorld();
    out[0] = out[1] = Infinity;
    out[2] = out[3] = -Infinity;
    for (let k = 0; k < 4; k++) {
      ray.set(k & 1 ? 1 : -1, k & 2 ? 1 : -1, 0.5).unproject(cam).sub(cam.position);
      // (a corner above the horizon: as far as the plane goes)
      const f = ray.y < -1e-4 ? -cam.position.y / ray.y : 1e4;
      const x = Math.max(-EDGE.x, Math.min(EDGE.x, cam.position.x + ray.x * f));
      const z = Math.max(EDGE.z0, Math.min(EDGE.z1, cam.position.z + ray.z * f));
      out[0] = Math.min(out[0], x);
      out[1] = Math.min(out[1], z);
      out[2] = Math.max(out[2], x);
      out[3] = Math.max(out[3], z);
    }
    return out;
  };
  /** Pixels a unit of the table covers in the middle of the screen. */
  const fineness = (cam: THREE.PerspectiveCamera): number => {
    ray.set(0, 0, 0.5).unproject(cam).sub(cam.position).normalize();
    const dist = ray.y < -1e-3 ? -cam.position.y / ray.y : cam.position.length();
    return look.uniforms.uRes.value.y / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * Math.max(1, dist));
  };
  const F: Rect = [0, 0, 0, 0];
  const H: Rect = [0, 0, 0, 0];

  /** Draws the first n rectangles of `rects` into the painting, as the table looks from the play camera (its sheen). */
  const draw = (renderer: THREE.WebGLRenderer, n: number) => {
    paintGeo.instanceCount = n;
    rects.needsUpdate = true;
    // (painted in the firelight's middle: the flicker is mixed in every frame)
    const key = look.uniforms.uKeyCol.value;
    const flick = look.uniforms.uFlick.value;
    key.multiplyScalar(1 / flick);
    renderer.setRenderTarget(target);
    renderer.render(easel, home);
    renderer.setRenderTarget(null);
    key.multiplyScalar(flick);
  };

  /** The blocks as they are now, kept to see later which were eaten or came back. */
  const remember = () => {
    const occ = own.uOcc.value as THREE.DataTexture | null;
    if (!occ) return;
    seen.set(occ.image.data as Uint8Array);
    seenVersion = occ.version;
  };

  const paintAll = (renderer: THREE.WebGLRenderer, r: Rect, px: number) => {
    // a little finer than the screen; down the table less, by its tilt
    const max = 4096;
    const w = Math.min(max, Math.max(64, Math.round((r[2] - r[0]) * px * 1.1)));
    const h = Math.min(max, Math.max(64, Math.round((r[3] - r[1]) * px * 0.95)));
    if (!target || target.width !== w || target.height !== h) {
      target?.dispose();
      target = new THREE.WebGLRenderTarget(w, h, { count: 2, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
      paint.uLit.value = target.textures[0];
      paint.uDark.value = target.textures[1];
    }
    region = [r[0], r[1], r[2], r[3]];
    fine = px;
    since = 0;
    paint.uRaw.value = look.rig && (look.rig.dapple || look.rig.flicker) ? 1 : 0;
    paint.uRegion.value.set(...region);
    rects.setXYZW(0, ...region);
    draw(renderer, 1);
    remember();
    stale = false;
    stats.paints++;
    stats.w = w;
    stats.h = h;
  };

  /** Blocks eaten or back since the last frame: the table round each is painted again (its shade is gone, or back). */
  const patch = (renderer: THREE.WebGLRenderer) => {
    const occ = own.uOcc.value as THREE.DataTexture | null;
    if (!occ || occ.version === seenVersion) return;
    const now = occ.image.data as Uint8Array;
    const m = own.uOccMap.value;
    const reach = 1.6 * m.z;
    let n = 0;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < now.length; i++) {
      if (now[i] === seen[i]) continue;
      const x = m.x + ((i % 64) + 0.5) * m.z;
      const z = m.y + ((i >> 6) + 0.5) * m.z;
      if (n < RECTS) rects.setXYZW(n, x - reach, z - reach, x + reach, z + reach);
      n++;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, z);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, z);
    }
    if (n > RECTS) rects.setXYZW(0, x0 - reach, y0 - reach, x1 + reach, y1 + reach);
    if (n) draw(renderer, n > RECTS ? 1 : n);
    stats.patches += n;
    remember();
  };

  return {
    object3d: group,
    stats,
    invalidate() {
      stale = true;
    },
    update(renderer, camera, dt, alive = false) {
      if (alive) {
        // (what is painted may be out of date when it is needed again)
        if (show.visible) {
          show.visible = false;
          live.visible = true;
          ring(null);
          stale = true;
        }
        stats.now = 'live';
        return;
      }
      footprint(camera, F);
      const px = fineness(camera);
      const move = lastPos.distanceTo(camera.position);
      // drifting slowly (up close in the Playroom the camera follows the kittens), not zooming
      const gentle = move < 0.08 && Math.abs(px / lastPx - 1) < 0.004;
      lastPos.copy(camera.position);
      lastPx = px;
      still = move > 1e-4 ? 0 : still + dt;
      since += dt;
      const inside = () => !!region && F[0] >= region[0] - 0.01 && F[1] >= region[1] - 0.01 && F[2] <= region[2] + 0.01 && F[3] <= region[3] + 0.01;
      if (stale || !region) {
        // painted for the play camera, and for as much more as this one sees now
        frameCamera(home, camera.aspect);
        footprint(home, H);
        paintAll(renderer, [Math.min(F[0], H[0]), Math.min(F[1], H[1]), Math.max(F[2], H[2]), Math.max(F[3], H[3])], fineness(home));
      } else {
        const fits = inside() && px < fine * 1.4 && px > fine * 0.5;
        if (!fits && (still > 0.25 || (gentle && since > 1.2))) {
          // the camera rests somewhere else, or drifts there (up close in the Playroom, another screen size): painted
          // again for it, with a little to spare round the view
          home.copy(camera, false);
          const mx = (F[2] - F[0]) * 0.12;
          const mz = (F[3] - F[1]) * 0.12;
          paintAll(renderer, [Math.max(-EDGE.x, F[0] - mx), Math.max(EDGE.z0, F[1] - mz), Math.min(EDGE.x, F[2] + mx), Math.min(EDGE.z1, F[3] + mz)], px);
        } else patch(renderer);
      }
      // much closer than it was painted for it would be a blur: drawn in full until it is painted again
      show.visible = px < fine * 1.4;
      live.visible = !show.visible || !inside();
      ring(show.visible ? region : null);
      stats.now = !show.visible ? 'live' : live.visible ? 'both' : 'painted';
    },
    setWorld(world) {
      own.uWorld.value = world;
      stale = true;
    },
    setPicture(w, h, cell, occupancy) {
      own.uPicture.value.set(0, LAYOUT.pictureZ, (w * cell) / 2, (h * cell) / 2);
      own.uOccMap.value.set((-w * cell) / 2, LAYOUT.pictureZ - (h * cell) / 2, cell, occupancy ? 1 : 0);
      own.uOcc.value = occupancy;
      stale = true;
    },
    setTray(slots) {
      const pitch = slots <= 5 ? LAYOUT.cushionPitch5 : LAYOUT.cushionPitch6;
      const x = ((slots - 1) * pitch) / 2 + 1.25;
      if (own.uTray.value.x === x && own.uTray.value.z === (slots > 0 ? 1 : 0)) return;
      own.uTray.value.set(x, LAYOUT.trayZ, slots > 0 ? 1 : 0);
      stale = true;
    },
    setLanes(lanes, rows = 4) {
      own.uLanes.value.set(lanes, LAYOUT.lanePitch, LAYOUT.laneZ, rows * LAYOUT.laneRow);
      stale = true;
    },
    dispose() {
      geo.dispose();
      material.dispose();
      paintGeo.dispose();
      paintMat.dispose();
      showGeo.dispose();
      showMat.dispose();
      target?.dispose();
    },
  };
}
