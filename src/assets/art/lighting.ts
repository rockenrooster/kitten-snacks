/**
 * The shared lighting model (art bible section 8): GLSL chunks every material includes, the
 * uniforms they share, and the light rig of each world. One key light with a shadow map, a
 * shadowless fill, hemisphere ambient, an analytic environment (sky gradient plus a soft window
 * reflection), tinted shadows, haze toward the back. No textures.
 */
import * as THREE from 'three';

export type Tier = 'low' | 'mid' | 'high';

export interface WorldRig {
  id: 1 | 2 | 3 | 4 | 5;
  name: string;
  keyDir: [number, number, number];
  keyCol: number;
  keyStrength: number;
  fillDir: [number, number, number];
  fillCol: number;
  fillStrength: number;
  sky: number;
  skyK: number;
  bounce: number;
  bounceK: number;
  rim: number;
  rimK: number;
  shadowTint: number;
  shadowDepth: number;
  fog: number;
  fogDensity: number;
  /** 0..1 moving leaf shadow on the key light */
  dapple: number;
  /** 0..1 firelight flicker on the key light */
  flicker: number;
  exposure: number;
  saturation: number;
  /** colour added to the darks / multiplied into the lights */
  lift: number;
  gain: number;
  bloom: number;
  vignette: number;
  /** clear colour behind everything */
  backdrop: number;
}

export const RIGS: WorldRig[] = [
  {
    id: 1, name: 'Sunny Bakery',
    keyDir: [-0.5, 0.72, -0.48], keyCol: 0xffe9c4, keyStrength: 2.6,
    fillDir: [0.4, 0.5, 0.75], fillCol: 0xffe6cf, fillStrength: 0.25,
    sky: 0xcfe4ff, skyK: 0.85, bounce: 0xffd9a8, bounceK: 0.55,
    rim: 0xfff4e0, rimK: 0.6, shadowTint: 0x8c7fb0, shadowDepth: 0.55,
    fog: 0xffefd6, fogDensity: 0.05, dapple: 0, flicker: 0,
    exposure: 1.0, saturation: 1.08, lift: 0x0b0710, gain: 0xfffaf2, bloom: 0.3, vignette: 0.22, backdrop: 0xf4dfc0,
  },
  {
    id: 2, name: 'Orchard Picnic',
    keyDir: [0.35, 0.86, -0.36], keyCol: 0xfff6da, keyStrength: 2.9,
    fillDir: [-0.4, 0.5, 0.75], fillCol: 0xe6ffd8, fillStrength: 0.2,
    sky: 0xbfe3ff, skyK: 0.95, bounce: 0xb9e08a, bounceK: 0.5,
    rim: 0xffffff, rimK: 0.5, shadowTint: 0x6f8fb5, shadowDepth: 0.5,
    fog: 0xe9f7d8, fogDensity: 0.04, dapple: 0.55, flicker: 0,
    exposure: 1.05, saturation: 1.12, lift: 0x06100c, gain: 0xfffff4, bloom: 0.3, vignette: 0.2, backdrop: 0xcfeab0,
  },
  {
    id: 3, name: 'Rainy Tea Room',
    keyDir: [-0.55, 0.7, -0.45], keyCol: 0xdce6f2, keyStrength: 1.9,
    fillDir: [0.5, 0.6, 0.62], fillCol: 0xffcf9e, fillStrength: 1.0,
    sky: 0xb8c4d6, skyK: 0.95, bounce: 0xe8c9a8, bounceK: 0.5,
    rim: 0xeaf2ff, rimK: 0.6, shadowTint: 0x6e7396, shadowDepth: 0.5,
    fog: 0xc9d1dc, fogDensity: 0.06, dapple: 0, flicker: 0,
    exposure: 0.98, saturation: 1.06, lift: 0x0a0c14, gain: 0xfff8f0, bloom: 0.35, vignette: 0.26, backdrop: 0xb9c2cc,
  },
  {
    id: 4, name: 'Starlight Sweet Shop',
    keyDir: [-0.3, 0.8, -0.52], keyCol: 0xbfd0ff, keyStrength: 1.5,
    fillDir: [0.55, 0.45, 0.7], fillCol: 0xffc58a, fillStrength: 0.9,
    sky: 0x5b5fa8, skyK: 0.9, bounce: 0xff9fb0, bounceK: 0.35,
    rim: 0xffd6f2, rimK: 0.8, shadowTint: 0x2b2452, shadowDepth: 0.6,
    fog: 0x1e1b3a, fogDensity: 0.09, dapple: 0, flicker: 0,
    exposure: 1.15, saturation: 1.05, lift: 0x0c0818, gain: 0xfff4ff, bloom: 0.55, vignette: 0.35, backdrop: 0x1a1733,
  },
  {
    id: 5, name: 'Snowy Cocoa Cabin',
    keyDir: [0.55, 0.55, -0.63], keyCol: 0xffb27a, keyStrength: 2.2,
    fillDir: [-0.6, 0.5, 0.4], fillCol: 0xa9c4ff, fillStrength: 0.7,
    sky: 0x6a6fa0, skyK: 0.8, bounce: 0xffb088, bounceK: 0.5,
    rim: 0xffe2c2, rimK: 0.8, shadowTint: 0x3a2a4a, shadowDepth: 0.55,
    fog: 0x2a2238, fogDensity: 0.08, dapple: 0, flicker: 0.08,
    exposure: 1.12, saturation: 1.08, lift: 0x100808, gain: 0xfff2e4, bloom: 0.5, vignette: 0.34, backdrop: 0x241c2c,
  },
];

const U = <T>(value: T) => ({ value });

/** One set of uniform objects shared by reference by every material of the kit. */
export function createLightUniforms() {
  return {
    uKeyDir: U(new THREE.Vector3(0, 1, 0)),
    uKeyTx: U(new THREE.Vector3(1, 0, 0)),
    uKeyTy: U(new THREE.Vector3(0, 0, 1)),
    uKeyCol: U(new THREE.Color()),
    uFillDir: U(new THREE.Vector3(0, 1, 0)),
    uFillCol: U(new THREE.Color()),
    uSky: U(new THREE.Color()),
    uBounce: U(new THREE.Color()),
    uRimCol: U(new THREE.Color()),
    uShadowTint: U(new THREE.Color()),
    uShadowDepth: U(0.5),
    uFogCol: U(new THREE.Color()),
    uFogDensity: U(0.05),
    uDapple: U(0),
    uTime: U(0),
    /** the firelight now (1 = its middle): in uKeyCol already; the painted table (ground.ts) needs it by itself */
    uFlick: U(1),
    uShadowMap: U<THREE.Texture | null>(null),
    uShadowMat: U(new THREE.Matrix4()),
    uShadowTexel: U(1 / 1024),
    // tone and grade (used by the composite pass, and inside materials on the low tier)
    uExposure: U(1),
    uSaturation: U(1),
    uLift: U(new THREE.Color()),
    uGain: U(new THREE.Color(1, 1, 1)),
    uVignette: U(0.2),
    uRes: U(new THREE.Vector2(1, 1)),
  };
}
export type LightUniforms = ReturnType<typeof createLightUniforms>;

const lin = (c: THREE.Color, hex: number, k = 1) => c.set(hex).multiplyScalar(k);
/** Rig strengths are written in the art bible's units; this brings a lit white surface to about 1.0 before the tone curve. */
const LIGHT_SCALE = 0.44;

export function applyRig(u: LightUniforms, rig: WorldRig, time = 0): void {
  const flick = rig.flicker ? 1 + rig.flicker * (Math.sin(time * 9.1) * 0.5 + Math.sin(time * 15.7 + 1.3) * 0.3 + Math.sin(time * 4.3) * 0.2) : 1;
  u.uKeyDir.value.set(...rig.keyDir).normalize();
  u.uKeyTx.value.crossVectors(u.uKeyDir.value, new THREE.Vector3(0, 0, 1)).normalize();
  u.uKeyTy.value.crossVectors(u.uKeyTx.value, u.uKeyDir.value).normalize();
  lin(u.uKeyCol.value, rig.keyCol, rig.keyStrength * flick * LIGHT_SCALE);
  u.uFlick.value = flick;
  u.uFillDir.value.set(...rig.fillDir).normalize();
  lin(u.uFillCol.value, rig.fillCol, rig.fillStrength * LIGHT_SCALE);
  lin(u.uSky.value, rig.sky, rig.skyK * LIGHT_SCALE);
  lin(u.uBounce.value, rig.bounce, rig.bounceK * LIGHT_SCALE);
  lin(u.uRimCol.value, rig.rim, rig.rimK);
  lin(u.uShadowTint.value, rig.shadowTint);
  u.uShadowDepth.value = rig.shadowDepth;
  lin(u.uFogCol.value, rig.fog);
  u.uFogDensity.value = rig.fogDensity;
  u.uDapple.value = rig.dapple;
  u.uTime.value = time;
  u.uExposure.value = rig.exposure;
  u.uSaturation.value = rig.saturation;
  lin(u.uLift.value, rig.lift);
  lin(u.uGain.value, rig.gain);
  u.uVignette.value = rig.vignette;
}

// ---- GLSL -------------------------------------------------------------------------------------

export const GLSL_HEAD_VS = /* glsl */ `precision highp float;
precision highp int;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform mat4 modelMatrix;
`;

export const GLSL_HEAD_FS = /* glsl */ `precision highp float;
precision highp int;
precision highp sampler2DShadow;
uniform vec3 cameraPosition;
out vec4 fragColor;
`;

export const GLSL_NOISE = /* glsl */ `
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x), b = mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x), d = mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z); }
`;

/** Tone curve, grade, vignette, sRGB. Shared by the composite pass and by materials on the low tier. */
export const GLSL_TONE = /* glsl */ `
uniform float uExposure, uSaturation, uVignette;
uniform vec3 uLift, uGain;
uniform vec2 uRes;
vec3 toneMap(vec3 x){ x *= uExposure; vec3 a = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); return mix(clamp(a, 0.0, 1.0), clamp(x, 0.0, 1.0), 0.2); }
vec3 gradeFlat(vec3 c){
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSaturation);
  c = c * uGain + uLift * (1.0 - c) * 1.5;
  return mix(c, c * c * (3.0 - 2.0 * c), 0.22);       // a gentle S-curve: pastel, not washed out
}
vec3 vignetteAt(vec2 uv){
  vec2 q = (uv - 0.5) * vec2(1.0, uRes.y / max(uRes.x, 1.0) * 0.62);
  float v = smoothstep(0.42, 1.05, length(q) * 1.55);
  return mix(vec3(1.0), uLift * 6.0 + 0.32, v * uVignette * 2.2);
}
vec3 gradeColor(vec3 c, vec2 uv){ return gradeFlat(c) * vignetteAt(uv); }
vec3 toSRGB(vec3 c){ return pow(clamp(c, 0.0, 1.0), vec3(0.4545)); }
`;

/**
 * Lighting. Defines:
 *   struct Surf { albedo, n, wrap, shin, spec, refl, trans, rim, ao, transCol }
 *   vec3 shade(Surf s, vec3 worldPos)     lit colour, linear
 *   vec3 shadeVis(Surf s, vec3 wp, float vis)  the same with the key light's visibility given (0 in shadow .. 1 lit); the
 *                                         colour is linear in it, which is what the painted table (ground.ts) rests on
 *   vec3 hazed(vec3 col, vec3 worldPos)   haze toward the back
 *   vec4 finish(vec3 col, vec3 worldPos)  haze, and on the low tier tone + grade + sRGB
 * Switches: USE_SHADOW, SHADOW_TAPS (4 or 9), DIRECT_OUT (low tier: no post-processing).
 */
export const GLSL_LIGHT = /* glsl */ `
uniform vec3 uKeyDir, uKeyTx, uKeyTy, uKeyCol, uFillDir, uFillCol, uSky, uBounce, uRimCol, uShadowTint, uFogCol;
uniform float uShadowDepth, uFogDensity, uDapple, uTime;
${GLSL_NOISE}
#ifdef DIRECT_OUT
${GLSL_TONE}
#endif
#ifdef USE_SHADOW
uniform sampler2DShadow uShadowMap;
uniform mat4 uShadowMat;
uniform float uShadowTexel;
float shadowAt(vec3 wp, vec3 n){
  vec3 p = (uShadowMat * vec4(wp + n * 0.07, 1.0)).xyz;
  if (p.x < 0.002 || p.x > 0.998 || p.y < 0.002 || p.y > 0.998 || p.z > 1.0) return 1.0;
  p.z -= 0.0012;
  float r = uShadowTexel * 1.7;
#if SHADOW_TAPS > 4
  float a = hash12(gl_FragCoord.xy) * 6.2832;
  vec2 c = vec2(cos(a), sin(a));
  mat2 R = mat2(c.x, c.y, -c.y, c.x);
  float s = texture(uShadowMap, p) * 2.0;
  s += texture(uShadowMap, vec3(p.xy + R * vec2(0.95, 0.10) * r, p.z));
  s += texture(uShadowMap, vec3(p.xy + R * vec2(-0.90, -0.25) * r, p.z));
  s += texture(uShadowMap, vec3(p.xy + R * vec2(0.20, 0.92) * r, p.z));
  s += texture(uShadowMap, vec3(p.xy + R * vec2(-0.15, -0.96) * r, p.z));
  s += texture(uShadowMap, vec3(p.xy + R * vec2(0.52, -0.50) * r, p.z));
  s += texture(uShadowMap, vec3(p.xy + R * vec2(-0.55, 0.48) * r, p.z));
  s += texture(uShadowMap, vec3(p.xy + R * vec2(0.42, 0.38) * r * 0.5, p.z));
  return s / 9.0;
#else
  float s = texture(uShadowMap, vec3(p.xy + vec2(0.5, 0.5) * r, p.z)) + texture(uShadowMap, vec3(p.xy + vec2(-0.5, 0.5) * r, p.z))
          + texture(uShadowMap, vec3(p.xy + vec2(0.5, -0.5) * r, p.z)) + texture(uShadowMap, vec3(p.xy + vec2(-0.5, -0.5) * r, p.z));
  return s * 0.25;
#endif
}
#else
float shadowAt(vec3 wp, vec3 n){ return 1.0; }
#endif

struct Surf { vec3 albedo; vec3 n; float wrap; float shin; float spec; float refl; float trans; float rim; float ao; vec3 transCol; };

/** What a glossy surface reflects: a soft sky gradient and a four-pane window around the key light. */
vec3 envColor(vec3 r){
  vec3 c = mix(uBounce, uSky, smoothstep(-0.3, 0.7, r.y)) * 1.15;
  float k = max(dot(r, uKeyDir), 0.0);
  float u = dot(r, uKeyTx), v = dot(r, uKeyTy);
  float win = smoothstep(0.30, 0.22, abs(u)) * smoothstep(0.30, 0.22, abs(v)) * step(0.0, k);
  win *= smoothstep(0.012, 0.035, abs(u)) * smoothstep(0.012, 0.035, abs(v));
  return c + uKeyCol * (win * 1.5 + pow(k, 6.0) * 0.18);
}

float keyDapple(vec3 wp){
  if (uDapple <= 0.0) return 1.0;
  float d = vnoise(wp.xz * 0.34 + vec2(uTime * 0.03, 0.0)) * 0.62 + vnoise(wp.xz * 0.9 - vec2(0.0, uTime * 0.021)) * 0.38;
  return 1.0 - uDapple * smoothstep(0.38, 0.62, d);
}

vec3 shadeVis(Surf s, vec3 wp, float vis){
  vec3 v = normalize(cameraPosition - wp);
  float nl = dot(s.n, uKeyDir);
  float diff = clamp((nl + s.wrap) / (1.0 + s.wrap), 0.0, 1.0);
  vec3 amb = mix(uBounce, uSky, s.n.y * 0.5 + 0.5) * s.ao;
  amb *= mix(vec3(1.0), uShadowTint * 1.45, (1.0 - vis * diff) * uShadowDepth);
  vec3 fill = uFillCol * clamp((dot(s.n, uFillDir) + 0.6) / 1.6, 0.0, 1.0) * (0.5 + 0.5 * s.ao);
  vec3 col = s.albedo * (amb + uKeyCol * diff * vis + fill);
  // clamped at 1 too: on phone GPUs dot() of two unit vectors can come out a hair above 1, and pow(1.0 - nv, ...) of
  // a negative number is NaN; the bloom blur then smears that pixel into a black blob for a frame (owner, 2026-11-27)
  float nv = clamp(dot(s.n, v), 0.0, 1.0);
  vec3 h = normalize(uKeyDir + v);
  col += uKeyCol * pow(max(dot(s.n, h), 0.0), s.shin) * s.spec * vis;
  if (s.refl > 0.0) {                                      // (fur, bread and cloth mirror nothing)
    float fres = 0.05 + 0.95 * pow(1.0 - nv, 5.0);
    col += envColor(reflect(-v, s.n)) * fres * s.refl * (0.45 + 0.55 * vis) * s.ao;
  }
  float back = pow(clamp(dot(v, -uKeyDir) * 0.5 + 0.5, 0.0, 1.0), 2.0) + clamp(-nl, 0.0, 1.0) * 0.35;
  col += uKeyCol * s.transCol * back * s.trans * (0.4 + 0.6 * vis);
  col += uRimCol * pow(1.0 - nv, 2.4) * s.rim * (0.35 + 0.65 * clamp(nl * 0.5 + 0.6, 0.0, 1.0));
  return col;
}

vec3 shade(Surf s, vec3 wp){ return shadeVis(s, wp, shadowAt(wp, s.n) * keyDapple(wp)); }

vec3 hazed(vec3 col, vec3 wp){ return mix(col, uFogCol, 1.0 - exp(-max(0.0, -wp.z - 10.5) * uFogDensity)); }

vec4 finish(vec3 col, vec3 wp){
  col = hazed(col, wp);
#ifdef DIRECT_OUT
  vec2 uv = gl_FragCoord.xy / uRes;
  return vec4(toSRGB(gradeColor(toneMap(col), uv)), 1.0);
#else
  return vec4(col, 1.0);
#endif
}
`;

/** `#define` lines for a tier. */
export function tierDefines(tier: Tier, shadows: boolean): Record<string, string | number> {
  const d: Record<string, string | number> = {};
  if (shadows && tier !== 'low') {
    d.USE_SHADOW = 1;
    d.SHADOW_TAPS = tier === 'high' ? 9 : 4;
  }
  if (tier === 'low') d.DIRECT_OUT = 1;
  d[tier === 'high' ? 'TIER_HIGH' : tier === 'mid' ? 'TIER_MID' : 'TIER_LOW'] = 1;
  return d;
}

/** Depth-only fragment shader for the shadow pass. */
export const GLSL_DEPTH_FS = /* glsl */ `precision highp float;
out vec4 fragColor;
void main(){ fragColor = vec4(1.0); }
`;
