/**
 * Dress-up for the Playroom's kittens (docs/12_PLAYROOM.md): a satin bow, a flower crown, a stripy party hat with a
 * pom-pom, a little gold crown with gems, a bow tie, a top hat, heart glasses, a scarf, a chef's hat, a bell collar, a
 * striped knit cap and a strawberry cap. Each is a small mesh on the kitten's head part: it takes the head's pose from
 * the same pose texture as the kitten (critters.ts), so it nods, tilts, hops and sleeps with it. One draw per kind, of
 * only the kittens wearing it. Cloth takes the kitten's tint (one of DRESS_TINTS).
 */
import * as THREE from 'three';
import { GLSL_HEAD_FS, GLSL_HEAD_VS, GLSL_LIGHT } from './lighting.ts';
import { PART } from './kittenClips.ts';

export const DRESS = { none: 0, bow: 1, flowers: 2, hat: 3, crown: 4, bowtie: 5, tophat: 6, glasses: 7, scarf: 8, chef: 9, bell: 10, knit: 11, berry: 12 } as const;
export const DRESS_KINDS = 12;
/** kinds whose cloth is striped (the party hat) */
export const DRESS_STRIPED = [DRESS.hat] as const;
/** cloth colours: pink, cherry, sky, lilac, mint, sunshine */
export const DRESS_TINTS = [0xff7eb6, 0xff5a6e, 0x6ec3ff, 0xb48cff, 0x5fdcb6, 0xffcf4d];

type V3 = [number, number, number];
/** material: 0 cloth (tinted), 1 petals and leaves (soft, matte), 2 gold, 3 glossy (gems, pom-pom); 4 the toy mouse's
 * turning key (toys.ts) */
export type Mat = 0 | 1 | 2 | 3 | 4;

export class Builder {
  pos: number[] = [];
  nrm: number[] = [];
  col: number[] = [];
  mat: number[] = [];
  idx: number[] = [];
  private m = new THREE.Matrix4();
  private nm = new THREE.Matrix3();
  private v = new THREE.Vector3();

  add(g: THREE.BufferGeometry, m: THREE.Matrix4, color: number, mat: Mat): void {
    this.nm.getNormalMatrix(m);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const base = this.pos.length / 3;
    const c = new THREE.Color(color);
    for (let i = 0; i < p.count; i++) {
      this.v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(m);
      this.pos.push(this.v.x, this.v.y, this.v.z);
      this.v.set(n.getX(i), n.getY(i), n.getZ(i)).applyMatrix3(this.nm).normalize();
      this.nrm.push(this.v.x, this.v.y, this.v.z);
      this.col.push(c.r, c.g, c.b);
      this.mat.push(mat);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    g.dispose();
  }

  /** An ellipsoid at c with radii r, turned by rot (x, y, z), inside the frame f. */
  blob(f: THREE.Matrix4, c: V3, r: V3, rot: V3, color: number, mat: Mat, seg: [number, number] = [8, 6]): void {
    this.m.compose(new THREE.Vector3(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...r));
    this.add(new THREE.SphereGeometry(1, seg[0], seg[1]), f.clone().multiply(this.m), color, mat);
  }

  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat, 1));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Array(this.pos.length / 3).fill(PART.head), 1));
    g.setIndex(this.idx);
    return g;
  }
}

const frame = (c: V3, rot: V3, s = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(s, s, s));

/** A flat flower: five round petals in a fan, both faces (it faces +z in its frame). */
function flower(b: Builder, f: THREE.Matrix4, r: number, petal: number, centre: number): void {
  const n = 25;
  const pos: number[] = [0, 0, 0];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.62 + 0.38 * Math.abs(Math.cos(a * 2.5)));
    pos.push(Math.cos(a) * rr, Math.sin(a) * rr, 0);
  }
  for (const side of [1, -1]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // the petals cup a little: normals lean out from the middle
    const nrm: number[] = [];
    for (let i = 0; i < pos.length; i += 3) nrm.push(pos[i] * 2 * side, pos[i + 1] * 2 * side, side);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    const idx: number[] = [];
    for (let i = 1; i <= n; i++) idx.push(...(side > 0 ? [0, i, i + 1] : [0, i + 1, i]));
    g.setIndex(idx);
    b.add(g, f.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, side * 0.002)), petal, 1);
  }
  b.blob(f, [0, 0, 0.008], [r * 0.32, r * 0.32, r * 0.2], [0, 0, 0], centre, 3, [6, 4]);
}

/** A flat heart (it faces +z in its frame), both faces. */
function heart(b: Builder, f: THREE.Matrix4, r: number, color: number, mat: Mat): void {
  const n = 28;
  const pos: number[] = [0, -0.1 * r, 0];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    pos.push((16 * Math.sin(t) ** 3 / 17) * r, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17) * r, 0);
  }
  for (const side of [1, -1]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const nrm: number[] = [];
    for (let i = 0; i < pos.length; i += 3) nrm.push(pos[i] * 1.5 * side, pos[i + 1] * 1.5 * side, side);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    const idx: number[] = [];
    for (let i = 1; i <= n; i++) idx.push(...(side > 0 ? [0, i, i + 1] : [0, i + 1, i]));
    g.setIndex(idx);
    b.add(g, f.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, side * 0.003)), color, mat);
  }
}

/** A little dome (a cap's crown) of radius r and height h, standing on y 0 in its frame. */
function dome(b: Builder, f: THREE.Matrix4, r: number, h: number, color: number, mat: Mat, seg = 16): void {
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI / 2;
    prof.push(new THREE.Vector2(Math.cos(a) * r + 0.0001, Math.sin(a) * h));
  }
  b.add(new THREE.LatheGeometry(prof, seg), f, color, mat);
}

/**
 * The twelve kinds for a critter whose head (part 1) has its middle at headC and radius hr (critters.ts kittenSpec: the
 * bean's is [0, 0.56, 0.14] and 0.34). Returns one geometry per kind, index 0 unused.
 */
export function buildDressGeometry(headC: V3, hr: number): THREE.BufferGeometry[] {
  const [hx, hy, hz] = headC;
  const top = hy + hr * 0.92;
  const out: THREE.BufferGeometry[] = [new THREE.BufferGeometry()];

  // a bow on top, a little to one side, leaning back with the head's curve
  {
    const b = new Builder();
    const f = frame([hx + hr * 0.32, top + 0.01, hz + hr * 0.12], [-0.35, 0.15, 0.32], 1.45);
    for (const s of [1, -1]) {
      b.blob(f, [0.085 * s, 0.004, 0], [0.085, 0.058, 0.036], [0, 0.2 * s, -0.28 * s], 0, 0, [10, 6]);
      b.blob(f, [0.038 * s, -0.062, -0.004], [0.022, 0.052, 0.012], [0, 0, 0.42 * s], 0, 0, [6, 4]);
    }
    b.blob(f, [0, 0, 0.012], [0.036, 0.036, 0.03], [0, 0, 0], 0, 0, [8, 6]);
    out.push(b.done());
  }

  // a crown of flowers round the forehead, tipped forward so the camera sees them
  {
    const b = new Builder();
    const cy = hy + hr * 0.8;
    const ring = frame([hx, cy, hz - hr * 0.02], [0.28, 0, 0]);
    const petals = [0xff8fc0, 0xfff4ee, 0xffd84d, 0xc29bff, 0xff9e7a, 0x8fd8ff];
    const R = hr * 0.6;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2;
      // a leaf between this flower and the next
      const la = a + Math.PI / n;
      b.blob(ring, [Math.cos(la) * R * 1.03, 0.004, Math.sin(la) * R * 1.03], [0.042, 0.016, 0.022], [0, -la, 0.3], 0x7cc46a, 1, [6, 3]);
      // the flower faces out from the head and up
      const f = ring.clone().multiply(frame([Math.cos(a) * R, 0.02, Math.sin(a) * R], [-1.05, Math.PI / 2 - a, 0]));
      flower(b, f, 0.09, petals[i], 0xffc23d);
    }
    out.push(b.done());
  }

  // a party hat, tipped to one side, with a pom-pom (the cloth gets stripes in the shader)
  {
    const b = new Builder();
    const f = frame([hx + hr * 0.12, top - 0.035, hz], [-0.12, 0, -0.24], 1.3);
    const cone = new THREE.ConeGeometry(0.105, 0.3, 14, 1, true);
    cone.translate(0, 0.15, 0);
    b.add(cone, f, 0, 0);
    b.blob(f, [0, 0.305, 0], [0.042, 0.042, 0.042], [0, 0, 0], 0xfff8f0, 3, [8, 6]);
    // the brim: a ruffle of little puffs round its foot
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      b.blob(f, [Math.cos(a) * 0.104, 0.008, Math.sin(a) * 0.104], [0.026, 0.018, 0.026], [0, 0, 0], 0xfff8f0, 3, [5, 3]);
    }
    out.push(b.done());
  }

  // a little gold crown with five points and three gems, a jaunty tilt
  {
    const b = new Builder();
    const f = frame([hx, top - 0.05, hz + 0.01], [-0.18, 0, 0.16], 1.3);
    const band = new THREE.CylinderGeometry(0.112, 0.104, 0.075, 18, 1, true);
    band.translate(0, 0.0375, 0);
    b.add(band, f, 0xf5c242, 2);
    const inner = new THREE.CylinderGeometry(0.108, 0.1, 0.075, 18, 1, true);
    inner.scale(-1, 1, 1); // inside out: the band's inner face
    inner.translate(0, 0.0375, 0);
    b.add(inner, f, 0xd99a1e, 2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      const pt = new THREE.ConeGeometry(0.03, 0.065, 4);
      pt.translate(Math.cos(a) * 0.106, 0.075 + 0.0325, Math.sin(a) * 0.106);
      b.add(pt, f, 0xf5c242, 2);
      b.blob(f, [Math.cos(a) * 0.106, 0.145, Math.sin(a) * 0.106], [0.012, 0.012, 0.012], [0, 0, 0], 0xfff1b8, 3, [5, 3]);
    }
    const gems = [0xff4d7a, 0x58a8ff, 0x4fe0a4];
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + (i - 1) * 0.62;
      b.blob(f, [Math.cos(a) * 0.113, 0.038, Math.sin(a) * 0.113], [0.019, 0.019, 0.012], [0, -a + Math.PI / 2, 0], gems[i], 3, [6, 4]);
    }
    out.push(b.done());
  }

  // a bow tie under the chin
  {
    const b = new Builder();
    const f = frame([hx, hy - hr * 0.8, hz + hr * 0.6], [0.35, 0, 0], 1.25);
    for (const s of [1, -1]) b.blob(f, [0.066 * s, 0, 0], [0.07, 0.048, 0.022], [0, 0.15 * s, 0.25 * s], 0, 0, [8, 5]);
    b.blob(f, [0, 0, 0.01], [0.028, 0.03, 0.025], [0, 0, 0], 0, 0, [6, 4]);
    out.push(b.done());
  }

  // a little top hat, a band in the tint
  {
    const b = new Builder();
    const f = frame([hx + hr * 0.05, top - 0.03, hz], [-0.15, 0, 0.14], 1.2);
    const brim = new THREE.CylinderGeometry(0.15, 0.15, 0.016, 22);
    brim.translate(0, 0.008, 0);
    b.add(brim, f, 0x2a2530, 1);
    const crown = new THREE.CylinderGeometry(0.094, 0.088, 0.17, 20);
    crown.translate(0, 0.1, 0);
    b.add(crown, f, 0x2a2530, 1);
    const band = new THREE.CylinderGeometry(0.092, 0.091, 0.036, 20, 1, true);
    band.translate(0, 0.034, 0);
    b.add(band, f, 0, 0);
    out.push(b.done());
  }

  // heart glasses over the eyes
  {
    const b = new Builder();
    for (const s of [1, -1]) heart(b, frame([hx + 0.118 * s, hy + 0.035, hz + hr * 1.02], [0, 0.32 * s, 0]), 0.075, 0, 0);
    b.blob(frame([hx, hy + 0.05, hz + hr * 1.03], [0, 0, 0]), [0, 0, 0], [0.04, 0.008, 0.008], [0, 0, 0], 0x2a2530, 3, [6, 3]);
    out.push(b.done());
  }

  // a scarf round the neck, its end hanging down the front
  {
    const b = new Builder();
    const ringF = frame([hx, hy - hr * 0.74, hz - 0.01], [Math.PI / 2 + 0.18, 0, 0]);
    b.add(new THREE.TorusGeometry(0.2, 0.052, 8, 24), ringF, 0, 0);
    const f = frame([hx + 0.11, hy - hr * 0.95, hz + hr * 0.52], [0.25, 0, 0.12]);
    b.blob(f, [0, 0, 0], [0.045, 0.1, 0.022], [0, 0, 0], 0, 0, [6, 6]);
    out.push(b.done());
  }

  // a chef's hat: a tall white band, a ribbon in the tint, a puffy top
  {
    const b = new Builder();
    const f = frame([hx + hr * 0.06, top - 0.035, hz], [-0.16, 0, 0.12], 1.2);
    const band = new THREE.CylinderGeometry(0.098, 0.092, 0.09, 20, 1, true);
    band.translate(0, 0.045, 0);
    b.add(band, f, 0xfffaf2, 1);
    const rib = new THREE.CylinderGeometry(0.1, 0.098, 0.024, 20, 1, true);
    rib.translate(0, 0.03, 0);
    b.add(rib, f, 0, 0);
    b.blob(f, [0, 0.15, 0], [0.105, 0.07, 0.1], [0, 0, 0], 0xfffaf2, 1, [12, 8]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      b.blob(f, [Math.cos(a) * 0.075, 0.115, Math.sin(a) * 0.075], [0.062, 0.055, 0.062], [0, 0, 0], 0xfffaf2, 1, [8, 6]);
    }
    out.push(b.done());
  }

  // a collar in the tint with a little gold bell at the front
  {
    const b = new Builder();
    const ringF = frame([hx, hy - hr * 0.74, hz - 0.01], [Math.PI / 2 + 0.18, 0, 0]);
    b.add(new THREE.TorusGeometry(0.19, 0.024, 6, 28), ringF, 0, 0);
    const bell = frame([hx, hy - hr * 0.86, hz + 0.205], [0.2, 0, 0]);
    b.blob(bell, [0, 0, 0], [0.046, 0.044, 0.046], [0, 0, 0], 0xf5c242, 2, [10, 8]);
    b.blob(bell, [0, 0.044, 0], [0.014, 0.01, 0.014], [0, 0, 0], 0xf5c242, 2, [6, 4]);
    // its slot and the little ball inside
    b.blob(bell, [0, -0.018, 0.036], [0.032, 0.006, 0.012], [0, 0, 0], 0x6b4a1c, 3, [6, 4]);
    b.blob(bell, [0, -0.03, 0.03], [0.012, 0.012, 0.012], [0, 0, 0], 0xd99a1e, 2, [6, 4]);
    out.push(b.done());
  }

  // a bobble hat: a knit cap in the tint, a cream folded cuff and a big cream pom-pom
  {
    const b = new Builder();
    const f = frame([hx - hr * 0.04, top - 0.045, hz], [-0.2, 0, -0.16], 1.25);
    dome(b, f, 0.108, 0.12, 0, 0);
    b.add(new THREE.TorusGeometry(0.106, 0.022, 6, 22).rotateX(Math.PI / 2).translate(0, 0.008, 0), f, 0xfff6ea, 1);
    b.blob(f, [0, 0.14, 0], [0.05, 0.048, 0.05], [0, 0, 0], 0xfff6ea, 1, [8, 6]);
    out.push(b.done());
  }

  // a strawberry cap: glossy red, little seeds, a green leafy top and a stem
  {
    const b = new Builder();
    const f = frame([hx + hr * 0.1, top - 0.045, hz], [-0.18, 0, 0.18], 1.25);
    dome(b, f, 0.11, 0.13, 0xff4d6a, 3);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const t = 0.25 + (i % 3) * 0.22;
      const rr = Math.cos(t * Math.PI / 2) * 0.11;
      b.blob(f, [Math.cos(a) * rr * 1.01, Math.sin(t * Math.PI / 2) * 0.13 * 1.01, Math.sin(a) * rr * 1.01], [0.011, 0.016, 0.011], [0, -a, 0], 0xffe27a, 3, [4, 3]);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      b.blob(f, [Math.cos(a) * 0.05, 0.122, Math.sin(a) * 0.05], [0.05, 0.01, 0.026], [0, -a, -0.45], 0x6cc46a, 1, [6, 3]);
    }
    const stem = new THREE.CylinderGeometry(0.008, 0.011, 0.05, 6);
    stem.translate(0, 0.15, 0);
    b.add(stem, f, 0x58a856, 1);
    out.push(b.done());
  }
  return out;
}

export const DRESS_VS = /* glsl */ `${GLSL_HEAD_VS}
precision highp sampler2D;
in vec3 position; in vec3 normal; in float aPart; in vec3 aCol; in float aMat;
in vec4 iXform;   // world x, y, z, heading (as the kitten's)
in vec4 iAnim;    // pose row A, pose row B, blend A -> B, size
in vec3 iWear;    // tint, belly fullness, size (it pops on from nothing, and shrinks away)
uniform sampler2D uPose;
uniform vec3 uHead;   // the head's middle: it grows from there
uniform vec3 uTints[${DRESS_TINTS.length}];
out vec3 vWorld; out vec3 vNormal; out vec3 vCol; out float vMat; out vec3 vLocal;
void fetchRow(float row, int part, out vec4 a, out vec4 b, out vec4 c){
  int r = int(row); int x = part * 3;
  a = texelFetch(uPose, ivec2(x, r), 0); b = texelFetch(uPose, ivec2(x + 1, r), 0); c = texelFetch(uPose, ivec2(x + 2, r), 0);
}
void poseAt(float row, int part, out vec4 a, out vec4 b, out vec4 c){
  vec4 a0, b0, c0, a1, b1, c1; float f = fract(row);
  fetchRow(row, part, a0, b0, c0); fetchRow(row + 1.0, part, a1, b1, c1);
  a = mix(a0, a1, f); b = mix(b0, b1, f); c = mix(c0, c1, f);
}
void main(){
  int part = int(aPart + 0.5);
  vec3 p = uHead + (position - uHead) * iWear.z;
  p.y -= 0.02 * iWear.y;   // the head settles with a full belly, as the kitten's does
  vec4 a, b, c;
  poseAt(iAnim.x, part, a, b, c);
  if (iAnim.z > 0.001) { vec4 a2, b2, c2; poseAt(iAnim.y, part, a2, b2, c2); a = mix(a, a2, iAnim.z); b = mix(b, b2, iAnim.z); c = mix(c, c2, iAnim.z); }
  vec4 p4 = vec4(p, 1.0);
  vec3 q = vec3(dot(a, p4), dot(b, p4), dot(c, p4));
  vec3 n = normalize(vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal)));
  float cy = cos(iXform.w), sy = sin(iXform.w);
  vec3 wp = iXform.xyz + vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z) * iAnim.w;
  vWorld = wp;
  vNormal = vec3(cy * n.x + sy * n.z, n.y, -sy * n.x + cy * n.z);
  vCol = aMat < 0.5 ? uTints[int(iWear.x + 0.5)] : aCol;
  vMat = aMat;
  vLocal = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

export const DRESS_FS = /* glsl */ `${GLSL_HEAD_FS}
${GLSL_LIGHT}
in vec3 vWorld; in vec3 vNormal; in vec3 vCol; in float vMat; in vec3 vLocal;
uniform float uStripes;
void main(){
  vec3 alb = vCol;
  Surf su; su.n = normalize(vNormal); su.wrap = 0.5; su.shin = 24.0; su.spec = 0.2; su.refl = 0.05; su.trans = 0.0; su.rim = 0.4; su.ao = 1.0;
  if (vMat < 0.5) {
    // satin; the party hat in bands of its colour and cream
    if (uStripes > 0.5) alb = mix(alb, vec3(1.0, 0.96, 0.9), step(0.5, fract(vLocal.y * 26.0)));
    su.shin = 32.0; su.spec = 0.3;
  } else if (vMat < 1.5) {
    su.wrap = 0.75; su.spec = 0.04; su.trans = 0.35;
  } else if (vMat < 2.5) {
    su.spec = 1.1; su.shin = 48.0; su.refl = 0.7; su.wrap = 0.25; su.rim = 0.2;
  } else {
    su.spec = 0.8; su.shin = 70.0; su.refl = 0.35;
  }
  su.albedo = alb; su.transCol = alb;
  fragColor = finish(shade(su, vWorld), vWorld);
}`;
