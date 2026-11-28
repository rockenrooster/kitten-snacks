/**
 * Toys for the Playroom (docs/12_PLAYROOM.md): a ball of yarn, wound in crossing bands of soft strands, with a loose
 * end lying on the table. One instanced mesh; lit and shadowed like the baskets (props.ts).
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

export interface Toys {
  readonly object3d: THREE.Mesh;
  count: number;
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
  const toys: Toys = {
    object3d: mesh,
    count: 0,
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
    },
    dispose() {
      look.removeCaster(mesh);
      geo.dispose(); base.dispose(); material.dispose(); depth.dispose();
    },
  };
  return toys;
}
