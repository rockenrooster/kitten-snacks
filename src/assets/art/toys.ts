/**
 * Toys for the Playroom (docs/12_PLAYROOM.md): a ball of yarn, wound in crossing bands of soft strands, with a loose
 * end lying on the table (one instanced mesh, lit and shadowed like the baskets, props.ts); and soap bubbles, drawn
 * like a picture book's: clear in the middle, a rainbow rim that swirls, a white window glint, a gentle wobble; milk
 * bowls; and a wind-up toy mouse in lilac felt with pink ears and a gold key that turns while it runs.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from './dress.ts';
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

/** the toy mouse's key: the height of its stem, about which it turns (the body's long axis) */
const KEY_Y = 0.15;

// ---- the cardboard box and the music box (docs/13 phase 3) ----------------------------------------------------------
// Vertex-coloured, lit like the sets. Part 1 (the music box's crank) turns about the x axis through KIT_CRANK, part 2
// (its little figure) spins about the y axis; then the squash (1 at rest), the size, the heading, the place.
const KIT_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec3 normal; in vec3 color; in float aPart;
in vec4 iPos;   // x, z, heading, squash
in vec4 iMore;  // size, crank angle, figure angle, -
uniform vec3 uCrank;
out vec3 vWorld; out vec3 vNormal; out vec3 vCol;
vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
void main(){
  vec3 p = position, n = normal;
  if (aPart > 0.5 && aPart < 1.5) { p = rotX(p - uCrank, iMore.y) + uCrank; n = rotX(n, iMore.y); }
  else if (aPart > 1.5) { p = rotY(p, iMore.z); n = rotY(n, iMore.z); }
  float sq = iPos.w;
  p *= vec3(inversesqrt(sq), sq, inversesqrt(sq)) * iMore.x;
  vWorld = vec3(iPos.x, 0.0, iPos.y) + rotY(p, iPos.z);
  vNormal = rotY(n, iPos.z);
  vCol = color;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;
const KIT_FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vCol;
void main(){
  Surf s; s.albedo = vCol; s.n = normalize(vNormal); s.wrap = 0.45; s.shin = 36.0; s.spec = 0.16; s.refl = 0.07;
  s.trans = 0.0; s.rim = 0.25; s.ao = 0.75 + 0.25 * smoothstep(0.0, 0.35, vWorld.y); s.transCol = vec3(0.0);
  fragColor = finish(shade(s, vWorld), vWorld);
}`;
/** the music box's crank: its pivot (local, before the size), on the box's right side */
const KIT_CRANK = new THREE.Vector3(0.5, 0.21, 0);

type V3 = [number, number, number];
/** One piece of a kit model: its colour and part, moved by `move` (a geometry's own translate/rotate calls). */
function piece(g: THREE.BufferGeometry, color: number, part: number, move: (g: THREE.BufferGeometry) => void): THREE.BufferGeometry {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  move(g);
  const n = g.getAttribute('position').count;
  const c = new THREE.Color(color);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  return g;
}

/** A cardboard box, 1.6 across, 0.4 high, open: four flaps leaning out, tape on two, a pink paw print on the front. */
function buildBox(): THREE.BufferGeometry {
  const W = 1.6, H = 0.4, T = 0.045;
  const out = 0xc9955c, inside = 0xa5733f, flapIn = 0xd8ac74, tape = 0xeadcb4, paw = 0xf08cb4;
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY((k * Math.PI) / 2);
    // the wall, its inside, and the flap on it (leaning out by a little more or less each)
    parts.push(piece(new THREE.BoxGeometry(W, H, T), out, 0, (g) => turn(g.translate(0, H / 2, W / 2 - T / 2))));
    parts.push(piece(new THREE.BoxGeometry(W - 2 * T, H - 0.01, 0.006), inside, 0, (g) => turn(g.translate(0, H / 2, W / 2 - T - 0.004))));
    const lean = [0.55, 0.32, 0.7, 0.42][k];
    const flap = (w: number, color: number, lift = 0) => piece(new THREE.BoxGeometry(w, 0.025, 0.52), color, 0, (g) => turn(g.translate(0, lift, 0.27).rotateX(-lean).translate(0, H, W / 2 - 0.01)));
    parts.push(flap(W - 0.06, k % 2 ? flapIn : out));
    if (k % 2 === 0) parts.push(flap(0.24, tape, 0.016));
  }
  parts.push(piece(new THREE.BoxGeometry(W - 2 * T, 0.02, W - 2 * T), inside, 0, (g) => g.translate(0, 0.01, 0)));
  // a paw print on the front: a pad and three toes
  const dot = (r: number, x: number, y: number) => piece(new THREE.CylinderGeometry(r, r, 0.008, 14), paw, 0, (g) => g.rotateX(Math.PI / 2).translate(x, y, W / 2 + 0.004));
  parts.push(dot(0.075, 0, 0.16), dot(0.034, -0.08, 0.27), dot(0.034, 0, 0.3), dot(0.034, 0.08, 0.27));
  return mergeGeometries(parts, false)!;
}

/**
 * A music box about a kitten's size: a wooden box with a gold band and gold feet, its lid open at the back (pink
 * velvet inside), a crank on the right (part 1) and on a post in the middle a little white kitten in a pink tutu
 * (part 2).
 */
function buildMusicBox(): THREE.BufferGeometry {
  const wood = 0xb4683f, dark = 0x8a4a2a, gold = 0xe8c050, velvet = 0xf2a2c2, white = 0xfdf6ee, pink = 0xff8fbd;
  const W = 0.9, H = 0.4, D = 0.62;
  const parts: THREE.BufferGeometry[] = [
    piece(new THREE.BoxGeometry(W, H, D), wood, 0, (g) => g.translate(0, 0.05 + H / 2, 0)),
    piece(new THREE.BoxGeometry(W + 0.02, 0.05, D + 0.02), gold, 0, (g) => g.translate(0, 0.05 + H * 0.55, 0)),
    piece(new THREE.BoxGeometry(W + 0.03, 0.04, D + 0.03), dark, 0, (g) => g.translate(0, 0.05 + H, 0)),
    piece(new THREE.BoxGeometry(W - 0.08, 0.01, D - 0.08), velvet, 0, (g) => g.translate(0, 0.05 + H + 0.022, 0)),
    // the lid, open back past upright, velvet on its inside
    piece(new THREE.BoxGeometry(W + 0.02, 0.04, D), dark, 0, (g) => g.translate(0, 0.02, D / 2).rotateX(-1.9).translate(0, 0.05 + H + 0.02, -D / 2)),
    piece(new THREE.BoxGeometry(W - 0.1, 0.01, D - 0.1), velvet, 0, (g) => g.translate(0, -0.006, D / 2).rotateX(-1.9).translate(0, 0.05 + H + 0.02, -D / 2)),
  ];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(piece(new THREE.SphereGeometry(0.05, 10, 6), gold, 0, (g) => g.translate(x * (W / 2 - 0.06), 0.045, z * (D / 2 - 0.06))));
  // the crank: an axle out of the right side, an arm, a knob
  parts.push(piece(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8), gold, 1, (g) => g.rotateZ(Math.PI / 2).translate(KIT_CRANK.x - 0.04, KIT_CRANK.y, 0)));
  parts.push(piece(new THREE.BoxGeometry(0.03, 0.16, 0.035), gold, 1, (g) => g.translate(KIT_CRANK.x + 0.03, KIT_CRANK.y + 0.07, 0)));
  parts.push(piece(new THREE.SphereGeometry(0.035, 10, 6), gold, 1, (g) => g.translate(KIT_CRANK.x + 0.08, KIT_CRANK.y + 0.14, 0)));
  // the dancer: a post, a tutu, a little white kitten on its hind legs, arms up (big enough to read from above)
  const top = 0.05 + H + 0.03;
  const k = 1.5;
  parts.push(piece(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), gold, 2, (g) => g.translate(0, top + 0.06, 0)));
  parts.push(piece(new THREE.CylinderGeometry(0.12 * k, 0.05 * k, 0.05 * k, 16), pink, 2, (g) => g.translate(0, top + 0.12 + 0.05 * k, 0)));
  parts.push(piece(new THREE.SphereGeometry(0.065 * k, 12, 8), white, 2, (g) => g.scale(1, 1.25, 1).translate(0, top + 0.12 + 0.09 * k, 0)));
  parts.push(piece(new THREE.SphereGeometry(0.068 * k, 12, 8), white, 2, (g) => g.translate(0, top + 0.12 + 0.21 * k, 0.01 * k)));
  for (const sx of [1, -1]) {
    parts.push(piece(new THREE.ConeGeometry(0.03 * k, 0.06 * k, 6), white, 2, (g) => g.rotateZ(-0.35 * sx).translate(0.04 * k * sx, top + 0.12 + 0.28 * k, 0)));
    parts.push(piece(new THREE.ConeGeometry(0.016 * k, 0.03 * k, 6), pink, 2, (g) => g.rotateZ(-0.35 * sx).translate(0.04 * k * sx, top + 0.12 + 0.275 * k, 0.012 * k)));
    parts.push(piece(new THREE.CapsuleGeometry(0.014 * k, 0.08 * k, 2, 6), white, 2, (g) => g.rotateZ(0.5 * sx).translate(0.07 * k * sx, top + 0.12 + 0.17 * k, 0)));
    // its eyes, looking out
    parts.push(piece(new THREE.SphereGeometry(0.012 * k, 6, 4), 0x3a2a30, 2, (g) => g.translate(0.026 * k * sx, top + 0.12 + 0.225 * k, 0.07 * k)));
  }
  return mergeGeometries(parts, false)!;
}

const MOUSE_VS = /* glsl */ `${GLSL_HEAD_VS}
in vec3 position; in vec3 normal; in vec3 aCol; in float aMat;
uniform vec4 uMouse;    // world x, z; heading (the body's +x along (cos, sin) on the table); lift
uniform vec4 uMouseAt;  // waddle (a roll about its long axis), the key's angle, squash, size
out vec3 vWorld; out vec3 vNormal; out vec3 vCol; out float vMat; out vec3 vLocal;
vec2 turn2(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
void main(){
  vec3 p = position; vec3 n = normal;
  if (aMat > 3.5) { p.yz = turn2(p.yz - vec2(${KEY_Y}, 0.0), uMouseAt.y) + vec2(${KEY_Y}, 0.0); n.yz = turn2(n.yz, uMouseAt.y); }
  float sq = uMouseAt.z;
  p *= vec3(inversesqrt(sq), sq, inversesqrt(sq));
  p.yz = turn2(p.yz, uMouseAt.x); n.yz = turn2(n.yz, uMouseAt.x);
  float ch = cos(uMouse.z), sh = sin(uMouse.z);
  vWorld = vec3(uMouse.x, uMouse.w, uMouse.y) + vec3(ch * p.x - sh * p.z, p.y, sh * p.x + ch * p.z) * uMouseAt.w;
  vNormal = vec3(ch * n.x - sh * n.z, n.y, sh * n.x + ch * n.z);
  vCol = aCol; vMat = aMat; vLocal = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const MOUSE_FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vCol; in float vMat; in vec3 vLocal;
void main(){
  Surf su; su.n = normalize(vNormal); su.albedo = vCol; su.transCol = vCol; su.ao = 1.0;
  if (vMat < 1.5) {
    // felt: soft, a little fuzzy
    float fz = vnoise3(vLocal * 90.0);
    su.albedo = vCol * (0.93 + 0.12 * fz);
    su.n = normalize(su.n + (vec3(fz) - 0.5) * 0.2);
    su.wrap = 0.6; su.shin = 10.0; su.spec = 0.05; su.refl = 0.0; su.trans = 0.2; su.rim = 0.5;
  } else if (vMat < 3.5) {
    su.wrap = 0.3; su.shin = 70.0; su.spec = 0.8; su.refl = 0.35; su.trans = 0.0; su.rim = 0.3;
  } else {
    su.wrap = 0.25; su.shin = 48.0; su.spec = 1.1; su.refl = 0.7; su.trans = 0.0; su.rim = 0.2;
  }
  fragColor = finish(shade(su, vWorld), vWorld);
}`;

/** The toy mouse: +x forward, on the table at y 0, about half a unit nose to key; lilac felt, pink ears, a gold key. */
function buildMouse(): THREE.BufferGeometry {
  const b = new Builder();
  const I = new THREE.Matrix4();
  const felt = 0xcdc1e0;
  const pink = 0xffa3c4;
  b.blob(I, [-0.03, 0.12, 0], [0.2, 0.12, 0.135], [0, 0, 0.08], felt, 0, [16, 10]);
  b.blob(I, [0.12, 0.1, 0], [0.12, 0.08, 0.09], [0, 0, -0.18], felt, 0, [12, 8]);
  b.blob(I, [0.238, 0.088, 0], [0.026, 0.024, 0.026], [0, 0, 0], 0xff6f9f, 3, [8, 6]);
  for (const s of [1, -1]) {
    b.blob(I, [0.168, 0.135, 0.05 * s], [0.018, 0.024, 0.017], [0, 0, 0], 0x2a2530, 3, [6, 4]);
    b.blob(I, [0.05, 0.215, 0.078 * s], [0.02, 0.064, 0.062], [0.4 * s, 0, 0.1], felt, 0, [10, 6]);
    b.blob(I, [0.063, 0.212, 0.08 * s], [0.008, 0.046, 0.044], [0.4 * s, 0, 0.1], pink, 0, [8, 5]);
  }
  // a string tail curling up behind
  const tail = new THREE.CatmullRomCurve3([[-0.2, 0.08, 0], [-0.3, 0.035, 0.03], [-0.39, 0.06, 0.08], [-0.44, 0.14, 0.06], [-0.41, 0.2, 0.01]]
    .map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  b.add(new THREE.TubeGeometry(tail, 18, 0.013, 5, false), I, pink, 0);
  // the key on its back: a stem and a flat bow of two round wings, turning about the body's long axis
  b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8).rotateZ(Math.PI / 2).translate(-0.24, KEY_Y, 0), I, 0xf5c242, 4);
  for (const s of [1, -1]) b.blob(I, [-0.3, KEY_Y + 0.048 * s, 0], [0.034, 0.042, 0.011], [0, 0, 0], 0xf5c242, 4, [10, 6]);
  b.blob(I, [-0.3, KEY_Y, 0], [0.018, 0.018, 0.018], [0, 0, 0], 0xf5c242, 4, [6, 4]);
  return b.done();
}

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
  /** The wind-up mouse is drawn this frame. */
  mouse: boolean;
  /** The mouse: where it is, the way it faces, how high it hops, its waddle, the key's turn, squash (1 at rest), size. */
  setMouse(x: number, z: number, head: number, lift: number, roll: number, key: number, squash: number, size: number): void;
  /** A yarn ball: its middle, radius, and its roll (an axis and an angle). */
  setYarn(i: number, x: number, y: number, z: number, r: number, ax: number, az: number, angle: number): void;
  /** The yarn's colour (one at a time: the Playroom's pink ball, Yarn Rewind's lilac one). */
  setColor(hex: number): void;
  /** Cardboard boxes drawn this frame (up to three, and the parcel of someone at the door). */
  boxes: number;
  /** A box: its middle on the table, heading, squash (1 at rest), size (0..1 as it lands). */
  setBox(i: number, x: number, z: number, yaw: number, squash: number, size: number): void;
  /** The music box is drawn this frame. */
  music: boolean;
  /** The music box: where, heading, squash, size, the crank's turn and the dancer's. */
  setMusic(x: number, z: number, yaw: number, squash: number, size: number, crank: number, spin: number): void;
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
  // the wind-up mouse: one, lit and shadowed like the yarn
  const mouseGeo = buildMouse();
  const mouseU = { uMouse: { value: new THREE.Vector4() }, uMouseAt: { value: new THREE.Vector4(0, 0, 1, 1) } };
  const mouseMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: MOUSE_VS, fragmentShader: MOUSE_FS,
    uniforms: { ...look.uniforms, ...mouseU }, defines: { ...look.defines },
  });
  const mouseDepth = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: MOUSE_VS, fragmentShader: GLSL_DEPTH_FS, uniforms: { ...mouseU }, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
  const mouseMesh = new THREE.Mesh(mouseGeo, mouseMat);
  mouseMesh.frustumCulled = false;
  mouseMesh.visible = false;
  look.addCaster(mouseMesh, mouseDepth);
  // the box and the music box: one lit material each (the crank's pivot), drawn instanced, with shadows
  const kit = (base: THREE.BufferGeometry, n: number) => {
    const g = new THREE.InstancedBufferGeometry();
    for (const k of ['position', 'normal', 'color', 'aPart']) g.setAttribute(k, base.getAttribute(k));
    const p = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    const m = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    p.setUsage(THREE.DynamicDrawUsage);
    m.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', p);
    g.setAttribute('iMore', m);
    g.instanceCount = 0;
    const u = { uCrank: { value: KIT_CRANK } };
    const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: KIT_VS, fragmentShader: KIT_FS, uniforms: { ...look.uniforms, ...u }, defines: { ...look.defines } });
    const dm = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: KIT_VS, fragmentShader: GLSL_DEPTH_FS, uniforms: { ...u }, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
    const mm = new THREE.Mesh(g, mat);
    mm.frustumCulled = false;
    look.addCaster(mm, dm);
    return { base, g, p, m, mat, dm, mm };
  };
  const box = kit(buildBox(), 4);
  const musicBox = kit(buildMusicBox(), 1);
  const tint = new THREE.Color();
  const group = new THREE.Group();
  group.add(mesh, bMesh, bowl.m, milk.m, mouseMesh, box.mm, musicBox.mm);
  const toys: Toys = {
    object3d: group,
    count: 0,
    bubbles: 0,
    bowls: 0,
    mouse: false,
    boxes: 0,
    music: false,
    setBox(i, x, z, yaw, squash, size) {
      if (i >= 3) return;
      box.p.setXYZW(i, x, z, yaw, squash);
      box.m.setXYZW(i, size, 0, 0, 0);
    },
    setMusic(x, z, yaw, squash, size, crank, spin) {
      musicBox.p.setXYZW(0, x, z, yaw, squash);
      musicBox.m.setXYZW(0, size, crank, spin, 0);
    },
    setMouse(x, z, head, lift, roll, key, squash, size) {
      mouseU.uMouse.value.set(x, z, head, lift);
      mouseU.uMouseAt.value.set(roll, key, squash, size);
    },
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
      mouseMesh.visible = toys.mouse;
      box.g.instanceCount = Math.min(toys.boxes, 4);
      if (toys.boxes) box.p.needsUpdate = box.m.needsUpdate = true;
      musicBox.g.instanceCount = toys.music ? 1 : 0;
      if (toys.music) musicBox.p.needsUpdate = musicBox.m.needsUpdate = true;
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
      look.removeCaster(mouseMesh);
      mouseGeo.dispose(); mouseMat.dispose(); mouseDepth.dispose();
      for (const k of [box, musicBox]) { look.removeCaster(k.mm); k.g.dispose(); k.base.dispose(); k.mat.dispose(); k.dm.dispose(); }
    },
  };
  return toys;
}
