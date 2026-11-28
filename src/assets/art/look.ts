/**
 * The look pipeline (art bible section 9, tech spec 6.1): shadow map, main pass, blur chain,
 * tilt-shift, bloom, tone curve, grade, vignette. One object owns it all:
 *
 *   const look = createLook(renderer, 'mid');
 *   look.setWorld(RIGS[0]);  look.setSize(cssW, cssH, pixelRatio);
 *   look.addCaster(mesh, depthMaterial);            // things that throw shadows
 *   each frame: look.render(scene, camera, timeSeconds);
 *
 * LOW has no shadow map and no post passes: materials tone-map themselves (DIRECT_OUT).
 */
import * as THREE from 'three';
import { GLSL_TONE, type LightUniforms, type Tier, type WorldRig, applyRig, createLightUniforms, tierDefines } from './lighting.ts';

export interface Look {
  readonly tier: Tier;
  readonly uniforms: LightUniforms;
  /** `#define`s every kit material must be built with for this tier */
  readonly defines: Record<string, string | number>;
  /** drawn after post-processing, always sharp: basket numbers, symbols, the tutorial paw */
  readonly overlay: THREE.Scene;
  /** effect strengths, 0 = off. The debug panel and the cut list of docs/10_RISKS.md use these. */
  readonly fx: { bloom: number; tilt: number; grain: number; shadows: boolean };
  rig: WorldRig | null;
  addCaster(mesh: THREE.Object3D, depthMaterial: THREE.Material): void;
  removeCaster(mesh: THREE.Object3D): void;
  setWorld(rig: WorldRig): void;
  setSize(cssWidth: number, cssHeight: number, pixelRatio: number): void;
  render(scene: THREE.Scene, camera: THREE.Camera, time: number): void;
  dispose(): void;
}

const FS_VS = /* glsl */ `precision highp float;
in vec3 position;
out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FS_DOWN = /* glsl */ `precision highp float;
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uKnee;
in vec2 vUv; out vec4 fragColor;
void main(){
  vec2 o = uTexel;
  vec3 c = texture(tSrc, vUv).rgb * 4.0 + texture(tSrc, vUv + o).rgb + texture(tSrc, vUv - o).rgb
         + texture(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture(tSrc, vUv - vec2(o.x, -o.y)).rgb;
  c *= 0.125;
  if (uKnee > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uKnee, uKnee + 0.5, l); }
  fragColor = vec4(c, 1.0);
}`;

const FS_UP = /* glsl */ `precision highp float;
uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uTexel;
in vec2 vUv; out vec4 fragColor;
void main(){
  vec2 o = uTexel;
  vec3 c = texture(tSrc, vUv + vec2(-o.x * 2.0, 0.0)).rgb + texture(tSrc, vUv + vec2(0.0, o.y * 2.0)).rgb
         + texture(tSrc, vUv + vec2(o.x * 2.0, 0.0)).rgb + texture(tSrc, vUv + vec2(0.0, -o.y * 2.0)).rgb
         + (texture(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture(tSrc, vUv + vec2(o.x, o.y)).rgb
          + texture(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture(tSrc, vUv + vec2(-o.x, -o.y)).rgb) * 2.0;
  fragColor = vec4(c / 12.0 + texture(tAdd, vUv).rgb, 1.0);
}`;

const FS_COMPOSITE = /* glsl */ `precision highp float;
uniform sampler2D tScene; uniform sampler2D tHalf; uniform sampler2D tQuarter; uniform sampler2D tBloom;
uniform float uBloom, uTilt, uGrain, uTime;
uniform vec3 uFocus; // bottom of the sharp band, top of it, ramp length (fractions of the screen height)
in vec2 vUv; out vec4 fragColor;
${GLSL_TONE}
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec3 col = texture(tScene, vUv).rgb;
  float b = max(smoothstep(uFocus.y, uFocus.y + uFocus.z, vUv.y) * 0.8, smoothstep(uFocus.x, uFocus.x - uFocus.z, vUv.y) * 0.6) * uTilt;
  if (b > 0.002) {
    col = mix(col, texture(tHalf, vUv).rgb, smoothstep(0.0, 0.5, b));
    col = mix(col, texture(tQuarter, vUv).rgb, smoothstep(0.5, 1.0, b));
  }
  col += texture(tBloom, vUv).rgb * uBloom;
  col = gradeColor(toneMap(col), vUv);
  float n = h12(gl_FragCoord.xy + fract(uTime) * 61.0);
  col += (n - 0.5) * uGrain;
  fragColor = vec4(toSRGB(col) + (h12(gl_FragCoord.xy * 1.7) - 0.5) / 255.0, 1.0);
}`;

export function createLook(renderer: THREE.WebGLRenderer, wanted: Tier): Look {
  // float colour targets are needed for the HDR chain; without them fall back to the direct path
  const floatOk = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const tier: Tier = wanted !== 'low' && !floatOk ? 'low' : wanted;
  const uniforms = createLightUniforms();
  const post = tier !== 'low';
  const shadowSize = tier === 'high' ? 2048 : tier === 'mid' ? 1024 : 0;
  const samples = tier === 'high' ? 4 : tier === 'mid' ? 2 : 0;
  const bloomLevels = tier === 'high' ? 3 : 2;
  const fx = { bloom: 0.3, tilt: post ? 1 : 0, grain: tier === 'high' ? 0.015 : 0, shadows: shadowSize > 0 };
  const overlay = new THREE.Scene();
  renderer.autoClear = false;

  // ---- shadow map ----
  const casters = new Map<THREE.Object3D, THREE.Material>();
  const shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100);
  shadowCam.layers.set(1);
  let shadowRT: THREE.WebGLRenderTarget | null = null;
  if (shadowSize) {
    const depth = new THREE.DepthTexture(shadowSize, shadowSize);
    depth.type = THREE.UnsignedIntType;
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    shadowRT = new THREE.WebGLRenderTarget(shadowSize, shadowSize, { depthTexture: depth, depthBuffer: true });
    uniforms.uShadowMap.value = depth;
    uniforms.uShadowTexel.value = 1 / shadowSize;
  }

  // ---- post chain ----
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(tri);
  quad.frustumCulled = false;
  const postScene = new THREE.Scene();
  postScene.add(quad);
  const postCam = new THREE.Camera();
  const mat = (fragmentShader: string, u: Record<string, THREE.IUniform>) =>
    new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VS, fragmentShader, uniforms: u, depthTest: false, depthWrite: false });
  const downU = { tSrc: { value: null as THREE.Texture | null }, uTexel: { value: new THREE.Vector2() }, uKnee: { value: 0 } };
  const upU = { tSrc: { value: null as THREE.Texture | null }, tAdd: { value: null as THREE.Texture | null }, uTexel: { value: new THREE.Vector2() } };
  const compU = {
    tScene: { value: null as THREE.Texture | null }, tHalf: { value: null as THREE.Texture | null },
    tQuarter: { value: null as THREE.Texture | null }, tBloom: { value: null as THREE.Texture | null },
    uBloom: { value: 0.3 }, uTilt: { value: 1 }, uGrain: { value: 0 }, uTime: uniforms.uTime,
    uFocus: { value: new THREE.Vector3(0.14, 0.82, 0.16) },
    uExposure: uniforms.uExposure, uSaturation: uniforms.uSaturation, uVignette: uniforms.uVignette,
    uLift: uniforms.uLift, uGain: uniforms.uGain, uRes: uniforms.uRes,
  };
  const downMat = post ? mat(FS_DOWN, downU) : null;
  const upMat = post ? mat(FS_UP, upU) : null;
  const compMat = post ? mat(FS_COMPOSITE, compU) : null;

  let main: THREE.WebGLRenderTarget | null = null;
  let chain: THREE.WebGLRenderTarget[] = []; // half, quarter, then bloom levels going down
  let ups: THREE.WebGLRenderTarget[] = [];
  const target = (w: number, h: number, ms = 0) =>
    new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat, samples: ms, depthBuffer: ms > 0 || w === 0,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
    });
  const freeTargets = () => {
    main?.dispose();
    chain.forEach((t) => t.dispose());
    ups.forEach((t) => t.dispose());
    chain = [];
    ups = [];
    main = null;
  };

  const pass = (m: THREE.Material, out: THREE.WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(out);
    renderer.render(postScene, postCam);
  };

  const fitShadowCamera = () => {
    const d = uniforms.uKeyDir.value;
    const centre = new THREE.Vector3(0, 0, 2);
    shadowCam.position.copy(centre).addScaledVector(d, 50);
    shadowCam.up.set(0, 0, -1);
    shadowCam.lookAt(centre);
    shadowCam.updateMatrixWorld(true);
    const inv = shadowCam.matrixWorldInverse.copy(shadowCam.matrixWorld).invert();
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const x of [-8.5, 8.5]) for (const y of [0, 3.2]) for (const z of [-13.5, 16.5]) box.expandByPoint(v.set(x, y, z).applyMatrix4(inv));
    shadowCam.left = box.min.x; shadowCam.right = box.max.x; shadowCam.bottom = box.min.y; shadowCam.top = box.max.y;
    shadowCam.near = -box.max.z - 2; shadowCam.far = -box.min.z + 2;
    shadowCam.updateProjectionMatrix();
    uniforms.uShadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(shadowCam.projectionMatrix).multiply(shadowCam.matrixWorldInverse);
  };

  const look: Look = {
    tier,
    uniforms,
    defines: tierDefines(tier, shadowSize > 0),
    overlay,
    fx,
    rig: null,
    addCaster(mesh, depthMaterial) {
      mesh.layers.enable(1);
      casters.set(mesh, depthMaterial);
    },
    removeCaster(mesh) {
      mesh.layers.disable(1);
      casters.delete(mesh);
    },
    setWorld(rig) {
      look.rig = rig;
      applyRig(uniforms, rig, uniforms.uTime.value);
      fx.bloom = rig.bloom;
      if (shadowRT) fitShadowCamera();
    },
    setSize(cssW, cssH, pixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(cssW, cssH, false);
      const w = Math.max(2, Math.round(cssW * pixelRatio));
      const h = Math.max(2, Math.round(cssH * pixelRatio));
      uniforms.uRes.value.set(w, h);
      if (!post) return;
      freeTargets();
      main = target(w, h, samples);
      for (let i = 1; i <= 2 + bloomLevels; i++) chain.push(target(w >> i, h >> i));
      for (let i = 0; i < bloomLevels - 1; i++) ups.push(target(w >> (3 + i), h >> (3 + i)));
    },
    render(scene, camera, time) {
      if (look.rig) applyRig(uniforms, look.rig, time);
      // 1. shadow map
      if (shadowRT) {
        // always cleared, even with nothing to draw: the materials sample this texture every frame,
        // and a depth texture that was never rendered to is not a valid shadow sampler
        renderer.setRenderTarget(shadowRT);
        renderer.clear();
        if (fx.shadows && casters.size) {
          const keep: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
          casters.forEach((dm, obj) => {
            const m = obj as THREE.Mesh;
            keep.push([m, m.material]);
            m.material = dm;
          });
          renderer.render(scene, shadowCam);
          for (const [m, old] of keep) m.material = old;
        }
      }
      // 2. main pass
      renderer.setRenderTarget(post ? main : null);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.render(scene, camera);
      // 3. blur chain, bloom, composite
      if (post && main && downMat && upMat && compMat) {
        let src: THREE.WebGLRenderTarget = main;
        chain.forEach((dst, i) => {
          downU.tSrc.value = src.texture;
          downU.uTexel.value.set(1 / src.width, 1 / src.height);
          downU.uKnee.value = i === 2 ? 1.05 : 0; // the bright pass happens going from 1/4 to 1/8
          pass(downMat, dst);
          src = dst;
        });
        // climb back up through the bloom levels
        let acc = chain[chain.length - 1];
        for (let i = bloomLevels - 2; i >= 0; i--) {
          upU.tSrc.value = acc.texture;
          upU.tAdd.value = chain[2 + i].texture;
          upU.uTexel.value.set(1 / acc.width, 1 / acc.height);
          pass(upMat, ups[i]);
          acc = ups[i];
        }
        compU.tScene.value = main.texture;
        compU.tHalf.value = chain[0].texture;
        compU.tQuarter.value = chain[1].texture;
        compU.tBloom.value = acc.texture;
        compU.uBloom.value = fx.bloom;
        compU.uTilt.value = fx.tilt;
        compU.uGrain.value = fx.grain;
        pass(compMat, null);
      }
      // 4. sharp overlay
      if (overlay.children.length) {
        renderer.setRenderTarget(null);
        renderer.clearDepth();
        renderer.render(overlay, camera);
      }
    },
    dispose() {
      freeTargets();
      shadowRT?.dispose();
      downMat?.dispose();
      upMat?.dispose();
      compMat?.dispose();
      tri.dispose();
    },
  };
  return look;
}
