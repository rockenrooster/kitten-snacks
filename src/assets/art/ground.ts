/**
 * The table everything stands on (art bible sections 7 and 8.1): one plane, one shader. The world's
 * table surface, the serving board, the doily under the picture, the tray under the cushions and
 * the lane mats are all drawn as shapes in the fragment shader, so they cost no geometry.
 * Blocks darken the doily around them through the block field's occupancy texture.
 */
import * as THREE from 'three';
import { LAYOUT } from './layout.ts';
import { GLSL_HEAD_FS, GLSL_HEAD_VS, GLSL_LIGHT } from './lighting.ts';
import type { Look } from './look.ts';

const VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position;
out vec3 vWorld;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;

const FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld;
uniform int uWorld;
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
  fragColor = finish(shade(s, vWorld), vWorld);
}`;

export interface Ground {
  readonly object3d: THREE.Mesh;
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
  const geo = new THREE.PlaneGeometry(80, 90).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(0, 0, -6);
  mesh.frustumCulled = false;
  return {
    object3d: mesh,
    setWorld(world) {
      own.uWorld.value = world;
    },
    setPicture(w, h, cell, occupancy) {
      own.uPicture.value.set(0, LAYOUT.pictureZ, (w * cell) / 2, (h * cell) / 2);
      own.uOccMap.value.set((-w * cell) / 2, LAYOUT.pictureZ - (h * cell) / 2, cell, occupancy ? 1 : 0);
      own.uOcc.value = occupancy;
    },
    setTray(slots) {
      const pitch = slots <= 5 ? LAYOUT.cushionPitch5 : LAYOUT.cushionPitch6;
      own.uTray.value.set(((slots - 1) * pitch) / 2 + 1.25, LAYOUT.trayZ, slots > 0 ? 1 : 0);
    },
    setLanes(lanes, rows = 4) {
      own.uLanes.value.set(lanes, LAYOUT.lanePitch, LAYOUT.laneZ, rows * LAYOUT.laneRow);
    },
    dispose() {
      geo.dispose();
      material.dispose();
    },
  };
}
