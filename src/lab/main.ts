/**
 * The asset lab: every asset alone, plus the beauty shot that is the visual target for the game.
 *
 * URL parameters (all optional), so that scripted screenshots can ask for an exact picture:
 *   view=beauty|kitten|clips|food|fx|sets|sound|ui|levels   which tab
 *   tier=low|mid|high      quality tier (default high)
 *   world=1..5             light rig and set
 *   level=137              level number, 1..500 (beauty shot);  chapter=1..25 (levels tab)
 *   t=2.5                  freeze time at this many seconds
 *   bare=1                 hide tabs and panel (clean screenshot)
 * Sound never plays without a click.
 */
import * as THREE from 'three';
import { RIGS, type Tier } from '../assets/art/lighting.ts';
import { type Look, createLook } from '../assets/art/look.ts';

export interface LabContext {
  renderer: THREE.WebGLRenderer;
  look: Look;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  panel: HTMLElement;
  params: URLSearchParams;
  world: number;
  aspect(): number;
}
export interface LabView {
  update(time: number, dt: number): void;
  resize?(): void;
  dispose?(): void;
}
type Mount = (ctx: LabContext) => LabView | Promise<LabView>;

const VIEWS: Record<string, { title: string; load: () => Promise<{ mount: Mount }> }> = {
  beauty: { title: 'Beauty shot', load: () => import('./beauty.ts') },
  kitten: { title: 'Kittens', load: () => import('./kitten.ts') },
  food: { title: 'Food', load: () => import('./food.ts') },
  fx: { title: 'Effects', load: () => import('./fx.ts') },
  sets: { title: 'Worlds', load: () => import('./sets.ts') },
  sound: { title: 'Sound', load: () => import('./sound.ts') },
  ui: { title: 'Interface', load: () => import('./ui.ts') },
  levels: { title: 'Levels', load: () => import('./levels.ts') },
};

const params = new URLSearchParams(location.search);
const viewName = params.get('view') && VIEWS[params.get('view')!] ? params.get('view')! : 'beauty';
const tier = (['low', 'mid', 'high'].includes(params.get('tier') ?? '') ? params.get('tier') : 'high') as Tier;
const world = Math.min(5, Math.max(1, Number(params.get('world') ?? 1)));
const frozen = params.has('t') ? Number(params.get('t')) : null;
if (params.get('bare')) document.body.classList.add('bare');

const tabs = document.getElementById('tabs')!;
for (const [key, v] of Object.entries(VIEWS)) {
  const a = document.createElement('a');
  const p = new URLSearchParams(params);
  p.set('view', key);
  a.href = `?${p}`;
  a.textContent = v.title;
  if (key === viewName) a.className = 'on';
  tabs.append(a);
}
for (const t of ['low', 'mid', 'high']) {
  const a = document.createElement('a');
  const p = new URLSearchParams(params);
  p.set('tier', t);
  a.href = `?${p}`;
  a.textContent = t;
  if (t === tier) a.className = 'on';
  tabs.append(a);
}
for (let w = 1; w <= 5; w++) {
  const a = document.createElement('a');
  const p = new URLSearchParams(params);
  p.set('world', String(w));
  a.href = `?${p}`;
  a.textContent = `W${w}`;
  if (w === world) a.className = 'on';
  tabs.append(a);
}

const canvas = document.getElementById('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
const look = createLook(renderer, tier);
look.setWorld(RIGS[world - 1]);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 0.45, 1, 300);
const ctx: LabContext = {
  renderer, look, scene, camera, canvas, params, world,
  panel: document.getElementById('panel')!,
  aspect: () => canvas.clientWidth / Math.max(1, canvas.clientHeight),
};

const view = await (await VIEWS[viewName].load()).mount(ctx);

let lastW = 0;
let lastH = 0;
const fit = () => {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (w === lastW && h === lastH) return;
  lastW = w;
  lastH = h;
  look.setSize(w, h, Math.min(window.devicePixelRatio || 1, tier === 'high' ? 2.5 : tier === 'mid' ? 2 : 1.5) * Number(params.get('scale') ?? 1));
  view.resize?.();
};

let prev = performance.now();
let clock = 0;
const frame = (now: number) => {
  const dt = Math.min(0.1, (now - prev) / 1000);
  prev = now;
  clock = frozen ?? clock + dt;
  fit();
  view.update(clock, frozen === null ? dt : 0);
  look.render(scene, camera, clock);
  (window as unknown as { __labFrames: number }).__labFrames = ((window as unknown as { __labFrames: number }).__labFrames ?? 0) + 1;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
