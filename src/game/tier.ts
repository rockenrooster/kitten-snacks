/**
 * Quality tiers and dynamic resolution (tech spec 6.4).
 * First start: the GPU name picks a tier. While playing: the 90th percentile frame time over the last 120 frames moves
 * the render scale (and at the floor, the tier).
 */
import type * as THREE from 'three';
import type { Tier } from '../assets/art/lighting.ts';

export function gpuName(renderer: THREE.WebGLRenderer): string {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
}

/** The tier a GPU name suggests. */
export function tierFor(name: string): Tier {
  const n = name.toLowerCase();
  const adreno = /adreno[^0-9]*(\d{3})/.exec(n);
  if (adreno) {
    const a = Number(adreno[1]);
    if (a >= 700) return 'high';
    if (a >= 610) return 'mid';
    return 'low';
  }
  const mali = /mali-?([gt])(\d+)/.exec(n);
  if (mali) {
    if (mali[1] === 't') return 'low';
    const m = Number(mali[2]);
    if (m >= 700) return 'high';
    if (m >= 50) return 'mid';
    return 'low';
  }
  if (n.includes('immortalis')) return 'high';
  if (n.includes('powervr')) return 'low';
  // desktop GPUs (the PC, the web build)
  if (/nvidia|geforce|radeon|rtx|gtx|apple m\d|intel\(r\) (arc|iris xe)/.test(n)) return 'high';
  return 'mid';
}

export const SCALE_FLOOR: Record<Tier, number> = { high: 0.7, mid: 0.6, low: 0.5 };
export const PIXEL_CAP: Record<Tier, number> = { high: 2.5, mid: 2, low: 1.5 };
const LOWER: Record<Tier, Tier | null> = { high: 'mid', mid: 'low', low: null };

/** Watches frame times and asks for a lower scale or tier when the phone struggles. */
export class Governor {
  private times = new Float32Array(120);
  private n = 0;
  private lastChange = 0;
  private lastTierDrop = 0;
  private goodSince = 0;
  scale = 1;
  enabled = true;

  tier: Tier;

  constructor(tier: Tier, scale = 1) {
    this.tier = tier;
    this.scale = scale;
  }

  /** Add one frame; returns 'scale' or 'tier' when something must change. */
  frame(ms: number, now: number): 'scale' | 'tier' | null {
    this.times[this.n++ % 120] = ms;
    if (!this.enabled || this.n < 120) return null;
    const p90 = this.p90();
    if (p90 > 18.5 && now - this.lastChange > 1) {
      this.lastChange = now;
      this.goodSince = now;
      if (this.scale - 0.1 >= SCALE_FLOOR[this.tier] - 1e-6) {
        this.scale = Math.round((this.scale - 0.1) * 100) / 100;
        return 'scale';
      }
      const lower = LOWER[this.tier];
      if (lower && now - this.lastTierDrop > 10) {
        this.lastTierDrop = now;
        this.tier = lower;
        this.scale = 1;
        this.n = 0;
        return 'tier';
      }
      return null;
    }
    if (p90 < 13) {
      if (now - this.goodSince > 10 && this.scale < 1) {
        this.goodSince = now;
        this.scale = Math.min(1, Math.round((this.scale + 0.05) * 100) / 100);
        return 'scale';
      }
    } else this.goodSince = now;
    return null;
  }

  p90(): number {
    const k = Math.min(this.n, 120);
    const a = Array.from(this.times.subarray(0, k)).sort((x, y) => x - y);
    return a[Math.floor(k * 0.9)] ?? 0;
  }

  median(): number {
    const k = Math.min(this.n, 120);
    const a = Array.from(this.times.subarray(0, k)).sort((x, y) => x - y);
    return a[Math.floor(k * 0.5)] ?? 0;
  }
}
