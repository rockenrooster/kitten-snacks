/**
 * Quality tiers and dynamic resolution (tech spec 6.4).
 * First start: the GPU name picks a tier. While playing the governor watches the frame times and sharpens or softens the
 * picture (the render scale) to hold 60 frames a second, and at the floor goes down a tier.
 */
import type * as THREE from 'three';
import type { Tier } from '../assets/art/lighting.ts';

export function gpuName(renderer: THREE.WebGLRenderer): string {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
}

/**
 * The tier a GPU name suggests: what it holds 60 frames a second at (measured: Adreno 619, a Moto of 2021, is far too
 * slow for `mid`). Rather one too low than a first evening that stutters.
 */
export function tierFor(name: string): Tier {
  const n = name.toLowerCase();
  const adreno = /adreno[^0-9]*(\d{3})/.exec(n);
  if (adreno) {
    const a = Number(adreno[1]);
    if (a >= 800) return a >= 820 ? 'high' : 'mid';
    if (a >= 700) return a >= 730 ? 'high' : a >= 710 ? 'mid' : 'low';
    return a >= 630 ? 'mid' : 'low';
  }
  if (n.includes('immortalis')) return 'high';
  const mali = /mali-?([gt])(\d+)/.exec(n);
  if (mali) {
    if (mali[1] === 't') return 'low';
    const m = Number(mali[2]);
    if (m >= 100) return m >= 710 ? 'high' : m >= 610 ? 'mid' : 'low';
    return m === 68 || m >= 76 ? 'mid' : 'low';
  }
  const xclipse = /xclipse[^0-9]*(\d{3})/.exec(n);
  if (xclipse) return Number(xclipse[1]) >= 940 ? 'high' : 'mid';
  if (n.includes('powervr')) return /dxt/.test(n) ? 'mid' : 'low';
  // desktop GPUs (the PC, the web build)
  if (/nvidia|geforce|radeon|rtx|gtx|apple m\d|intel\(r\) (arc|iris xe)/.test(n)) return 'high';
  return 'mid';
}

export const SCALE_FLOOR: Record<Tier, number> = { high: 0.7, mid: 0.6, low: 0.4 };
/** the most pixels a CSS pixel gets (low: 1.5 until the table was painted once; now the Moto holds 60 at 2 but in the
 * very largest levels) */
export const PIXEL_CAP: Record<Tier, number> = { high: 2.5, mid: 2, low: 2 };
const TIERS: Tier[] = ['low', 'mid', 'high'];
const lower = (t: Tier): Tier | null => TIERS[TIERS.indexOf(t) - 1] ?? null;

/** What is on screen, by what it costs: each learns its own sharpness. */
export type Scene = 'menu' | 'small' | 'medium' | 'large' | 'win' | 'room';
export const SCENES: Scene[] = ['menu', 'small', 'medium', 'large', 'win', 'room'];
export const levelScene = (blocks: number): Scene => (blocks < 250 ? 'small' : blocks < 700 ? 'medium' : 'large');

/** A scene's sharpness as learned: its scale, visits still to go before a sharper one is tried, and how many then next. */
interface Learned {
  scale: number;
  wait: number;
  back: number;
}
/** What the save keeps of it (Save.perf.learn). */
export interface PerfSave {
  scenes: Partial<Record<Scene, [scale: number, wait: number, back: number]>>;
  /** starts still to go before a better tier is tried again, and how many next time */
  up: [wait: number, back: number];
}

/** slower than this (90th percentile, ms): frames are being missed; faster than that: there is plenty to spare */
const SLOW = 18.5;
const SPARE = 13;
/** the first moments of a scene do not count: shaders, pictures and sounds are still coming in */
const WARM = 1.5;
/** a scene must have run this long, smooth to the end, to earn a sharper picture next time */
const PROOF = 8;
const step = (v: number): number => Math.round(v * 100) / 100;

/**
 * Watches the frame times. In a scene it only ever steps down, quickly (a phone that shows 60 frames a second never
 * reports fewer than 16.7 ms, so it cannot tell "just right" from "plenty to spare": the scale used to go down once and
 * stay there for good). The way up is between scenes: one that ran smooth to its end starts a little sharper next time;
 * where that proves too much, it waits twice as many visits before it tries again.
 */
export class Governor {
  private times = new Float32Array(60);
  private n = 0;
  private from = 0;
  private lastChange = 0;
  private lastTierDrop = -100;
  private goodSince = 0;
  private scene: Scene = 'menu';
  private learned: Partial<Record<Scene, Learned>> = {};
  /** this visit: tried a sharper picture than last time; had to step down; frames counted */
  private tried = false;
  private fell = false;
  private up: [number, number] = [0, 1];
  scale = 1;
  enabled = true;
  tier: Tier;

  constructor(tier: Tier, scale = 1, saved?: unknown) {
    this.tier = tier;
    this.scale = scale;
    const s = saved as Partial<PerfSave> | null | undefined;
    const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
    if (s && typeof s === 'object') {
      if (s.scenes && typeof s.scenes === 'object') {
        for (const k of SCENES) {
          const v = s.scenes[k];
          if (Array.isArray(v)) this.learned[k] = { scale: num(v[0], SCALE_FLOOR[tier], 1, 1), wait: num(v[1], 0, 32, 0), back: num(v[2], 1, 32, 1) };
        }
      }
      if (Array.isArray(s.up)) this.up = [num(s.up[0], 0, 64, 0), num(s.up[1], 1, 64, 1)];
    }
  }

  /**
   * The game starts at `tier` (as saved) on a GPU that should do `best`: now and then one tier better is tried, less and
   * less often while it keeps failing. True: the tier has changed.
   */
  start(best: Tier): boolean {
    if (!this.enabled || TIERS.indexOf(this.tier) >= TIERS.indexOf(best)) return false;
    if (this.up[0] > 0) {
      this.up[0]--;
      return false;
    }
    this.up = [this.up[1], Math.min(32, this.up[1] * 2)];
    this.tier = TIERS[TIERS.indexOf(this.tier) + 1];
    this.learned = {};
    this.scale = 1;
    return true;
  }

  /** Another scene comes on screen, at the sharpness it is known to hold. True: the scale has changed. */
  enter(scene: Scene, now: number): boolean {
    this.leave(now);
    this.scene = scene;
    this.from = now;
    this.n = 0;
    this.lastChange = this.goodSince = now + WARM;
    this.tried = this.fell = false;
    if (!this.enabled) return false;
    const l = (this.learned[scene] ??= { scale: this.scale, wait: 0, back: 1 });
    if (l.scale < 1) {
      if (l.wait > 0) l.wait--;
      else {
        l.scale = Math.min(1, step(l.scale + 0.1));
        this.tried = true;
      }
    }
    if (l.scale === this.scale) return false;
    this.scale = l.scale;
    return true;
  }

  /** The scene ends: what it taught. */
  private leave(now: number): void {
    const l = this.learned[this.scene];
    if (!l || !this.enabled) return;
    if (this.fell) {
      if (this.tried) l.back = Math.min(32, l.back * 2);
      l.wait = l.back;
    } else if (now - this.from < PROOF || this.p90() > SLOW) l.wait = Math.max(1, l.wait); // too short to tell
    else if (this.tried) l.back = 1;
  }

  /** Add one frame; returns 'scale' or 'tier' when something must change. */
  frame(ms: number, now: number): 'scale' | 'tier' | null {
    if (now - this.from < WARM) return null;
    this.times[this.n++ % 60] = ms;
    if (!this.enabled || this.n < 60) return null;
    const p90 = this.p90();
    if (p90 > SLOW && now - this.lastChange > 1) {
      this.lastChange = now;
      this.goodSince = now;
      const floor = SCALE_FLOOR[this.tier];
      if (this.scale > floor + 1e-6) {
        // (one frame missed reads 33 ms on a 60 Hz screen, however little was missing: two steps only for two missed)
        this.scale = Math.max(floor, step(this.scale - (p90 > 45 ? 0.2 : 0.1)));
        this.learn();
        this.fell = true;
        this.n = 0;
        return 'scale';
      }
      const down = lower(this.tier);
      if (down && now - this.lastTierDrop > 10) {
        this.lastTierDrop = now;
        this.tier = down;
        this.scale = 1;
        this.learned = {};
        this.learn();
        this.from = now;
        this.n = 0;
        return 'tier';
      }
      return null;
    }
    // a screen of 90 or 120 frames a second shows when there is plenty to spare
    if (p90 < SPARE) {
      if (now - this.goodSince > 10 && this.scale < 1) {
        this.goodSince = now;
        this.scale = Math.min(1, step(this.scale + 0.05));
        this.learn();
        return 'scale';
      }
    } else this.goodSince = now;
    return null;
  }

  private learn(): void {
    const l = (this.learned[this.scene] ??= { scale: this.scale, wait: 0, back: 1 });
    l.scale = this.scale;
  }

  /** What to keep in the save. */
  toSave(): PerfSave {
    const scenes: PerfSave['scenes'] = {};
    for (const k of SCENES) {
      const l = this.learned[k];
      if (l) scenes[k] = [l.scale, l.wait, l.back];
    }
    return { scenes, up: [this.up[0], this.up[1]] };
  }

  /** The player picked a tier: everything learned was about another one. */
  reset(tier: Tier): void {
    this.tier = tier;
    this.scale = 1;
    this.learned = {};
    this.n = 0;
  }

  p90(): number {
    const k = Math.min(this.n, 60);
    if (!k) return 0;
    const a = this.sorted.subarray(0, k);
    a.set(this.times.subarray(0, k));
    a.sort();
    return a[Math.floor(k * 0.9)];
  }
  private sorted = new Float32Array(60);
}
