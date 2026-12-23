/**
 * Kittens drawn in software: a contact sheet of clips over time, or of every friend's coat, without a browser, a GPU or
 * a phone (no web page may run on the owner's PC). The mesh, the pose rows, the coat, the face and the light are the
 * game's own (critters.ts, kittenClips.ts, lighting.ts); the shader's sums are written out again here, so what a sheet
 * shows is what the phone draws, without the shadows and the haze.
 *
 *   node tools/kitten_sheet.ts clips dangle,purr,loaf [frames] [out.png]    a row a clip, time from left to right
 *   node tools/kitten_sheet.ts friends [out.png]                             the thirty friends, the hero model
 *   node tools/kitten_sheet.ts blend curl_sleep,get_up,idle [out.png]        clips one after another, as the game plays them
 *   node tools/kitten_sheet.ts portraits                                     the friends' portraits for the album and the
 *                                                                            cards: public/img/friends.webp (needs ffmpeg)
 * Options: --hero (the fine model), --low (the low tier's), --color N, --pitch degrees (44: the Playroom up close).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { bakeClips, buildCritterGeometry, kittenSpec } from '../src/assets/art/critters.ts';
import { EYES, FPS, PART, PART_COUNT } from '../src/assets/art/kittenClips.ts';
import { RIGS } from '../src/assets/art/lighting.ts';
import { FRIENDS, FRIEND_COLOR, PATTERN } from '../src/assets/friends.ts';
import { FLAVOURS, KITTEN } from '../src/assets/palette.ts';

type V3 = [number, number, number];
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const value = (n: string, d: number) => (args.includes(n) ? Number(args[args.indexOf(n) + 1]) : d);
const plain = args.filter((a, i) => !a.startsWith('--') && !['--color', '--pitch'].includes(args[i - 1]));
const [mode, a1, a2, a3] = plain;
const pitch = (value('--pitch', mode === 'portraits' ? 20 : 44) * Math.PI) / 180;

const lin = (hex: number): V3 => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as V3;
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mul = (a: V3, b: V3): V3 => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const sc = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => sc(a, 1 / (Math.hypot(...a) || 1));
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ss = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const step = (e: number, v: number) => (v >= e ? 1 : 0);
const fract = (v: number) => v - Math.floor(v);
const hash13 = (x: number, y: number, z: number) => { let p: V3 = [fract(x * 0.1031), fract(y * 0.1031), fract(z * 0.1031)]; const d = dot(p, [p[2] + 31.32, p[1] + 31.32, p[0] + 31.32]); p = [p[0] + d, p[1] + d, p[2] + d]; return fract((p[0] + p[1]) * p[2]); };
const vnoise3 = (x: number, y: number, z: number) => {
  const i = [Math.floor(x), Math.floor(y), Math.floor(z)], f = [x - i[0], y - i[1], z - i[2]].map((v) => v * v * (3 - 2 * v));
  const h = (a: number, b: number, c: number) => hash13(i[0] + a, i[1] + b, i[2] + c);
  const m = (a: number, b: number, t: number) => a + (b - a) * t;
  return m(m(m(h(0, 0, 0), h(1, 0, 0), f[0]), m(h(0, 1, 0), h(1, 1, 0), f[0]), f[1]), m(m(h(0, 0, 1), h(1, 0, 1), f[0]), m(h(0, 1, 1), h(1, 1, 1), f[0]), f[1]), f[2]);
};

const q = flag('--hero') || mode === 'friends' || mode === 'portraits' ? 0 : flag('--low') ? 2 : 1;
const spec = kittenSpec(q as 0 | 1 | 2);
const geo = buildCritterGeometry(spec);
const { data: T, clips } = bakeClips(spec);
const TW = PART_COUNT * 3 + 1;
const attr = (n: string) => geo.getAttribute(n).array as Float32Array;
const P = attr('position'), N = attr('normal'), A = attr('aPart'), F = attr('aFace'), M = attr('aMark'), AO = attr('aAo');
const I = geo.index!.array;

/** a colour id's coat, as critters.ts hands it to the shader */
function coatOf(id: number) {
  if (id >= FRIEND_COLOR) {
    const f = FRIENDS[id - FRIEND_COLOR];
    return { fur: lin(f.fur), deep: lin(f.deep), mark: lin(f.mark), pat: f.pattern as number, coat: f.coat };
  }
  const f = FLAVOURS[id];
  return { fur: lin(f.fur), deep: lin(f.deep), mark: [0, 0, 0] as V3, pat: 0, coat: [f.coat.stripes, f.coat.patches, f.coat.points, f.coat.socks] };
}
const CREAM = lin(KITTEN.cream), PINK = lin(KITTEN.pink), BLUSH = lin(KITTEN.blush), EYE = lin(KITTEN.eye), POINT = lin(KITTEN.pointBrown), MOUTH = lin(KITTEN.mouth);
const rig = RIGS[0];
const S = 0.44;
const KEY = norm(rig.keyDir), KEYC = sc(lin(rig.keyCol), rig.keyStrength * S), FILL = norm(rig.fillDir), FILLC = sc(lin(rig.fillCol), rig.fillStrength * S);
const SKY = sc(lin(rig.sky), rig.skyK * S), BOUNCE = sc(lin(rig.bounce), rig.bounceK * S), RIM = sc(lin(rig.rim), rig.rimK), TINT = lin(rig.shadowTint);
const VIEW: V3 = [0, Math.sin(pitch), Math.cos(pitch)];
const UP: V3 = [0, Math.cos(pitch), -Math.sin(pitch)];

export interface Drawn {
  clip: string; time: number; clipB?: string; timeB?: number; blend?: number; color: number; seed: number; eyes?: number;
  /** its heading, its mouth (over the clip's), how much the tile shows (kitten heights) and where its feet are in it */
  yaw?: number; mouth?: number; span?: number; foot?: number;
}
const rowOf = (id: string, time: number) => {
  const c = clips[id];
  if (!c) throw new Error(`no kitten clip ${id}`);
  const f = time * FPS;
  return c.row + (c.loop ? ((f % c.frames) + c.frames) % c.frames : clamp(f, 0, c.frames - 0.001));
};

/** One kitten into a tile of `size` pixels at (ox, oy) of an RGB buffer W wide; returns what it covers (> -1e9). */
function draw(buf: Uint8Array, W: number, ox: number, oy: number, size: number, d: Drawn): Float32Array {
  const px = size / (d.span ?? 1.75); // a kitten is 1 high; the tile shows 1.75
  const cx = ox + size / 2, cy = oy + size * (d.foot ?? 0.8);
  const cyaw = Math.cos(d.yaw ?? 0), syaw = Math.sin(d.yaw ?? 0);
  const turned = (a: V3): V3 => [a[0] * cyaw + a[2] * syaw, a[1], -a[0] * syaw + a[2] * cyaw];
  const c = coatOf(d.color);
  const seed = ((d.seed * 0.6180339) % 1) + 0.07;
  const ra = rowOf(d.clip, d.time), rb = d.blend ? rowOf(d.clipB!, d.timeB ?? 0) : 0;
  const m = new Float32Array(PART_COUNT * 12);
  for (let p = 0; p < PART_COUNT; p++) for (let k = 0; k < 12; k++) {
    const g = (r: number) => { const i = Math.floor(r), f = r - i; const o = (i * TW + p * 3) * 4 + k; return T[o] * (1 - f) + T[o + TW * 4] * f; };
    m[p * 12 + k] = g(ra) * (1 - (d.blend ?? 0)) + (d.blend ? g(rb) * d.blend : 0);
  }
  const face = (Math.floor(d.blend && d.blend > 0.5 ? rb : ra) * TW + PART_COUNT * 3) * 4;
  const eyes = d.eyes ?? T[face], open = d.mouth ?? T[face + 1];
  const n = P.length / 3;
  const sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), nn = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const o = Math.round(A[i]) * 12, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const w = turned([0, 1, 2].map((k) => m[o + k * 4] * x + m[o + k * 4 + 1] * y + m[o + k * 4 + 2] * z + m[o + k * 4 + 3]) as V3);
    const u = turned(norm([0, 1, 2].map((k) => m[o + k * 4] * N[i * 3] + m[o + k * 4 + 1] * N[i * 3 + 1] + m[o + k * 4 + 2] * N[i * 3 + 2]) as V3));
    sx[i] = cx + w[0] * px; sy[i] = cy - dot(w, UP) * px; sz[i] = dot(w, VIEW);
    nn.set(u, i * 3);
  }
  const depth = new Float32Array(size * size).fill(-1e9);
  const facePx = 1 / (spec.headR * px);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, e] = [I[t], I[t + 1], I[t + 2]];
    const area = (sx[b] - sx[a]) * (sy[e] - sy[a]) - (sx[e] - sx[a]) * (sy[b] - sy[a]);
    if (area >= -1e-9) continue; // back faces (y goes down here)
    const x0 = Math.max(ox, Math.floor(Math.min(sx[a], sx[b], sx[e]))), x1 = Math.min(ox + size - 1, Math.ceil(Math.max(sx[a], sx[b], sx[e])));
    const y0 = Math.max(oy, Math.floor(Math.min(sy[a], sy[b], sy[e]))), y1 = Math.min(oy + size - 1, Math.ceil(Math.max(sy[a], sy[b], sy[e])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + 0.5, Y = y + 0.5;
      const wb = ((X - sx[a]) * (sy[e] - sy[a]) - (sx[e] - sx[a]) * (Y - sy[a])) / area, we = ((sx[b] - sx[a]) * (Y - sy[a]) - (X - sx[a]) * (sy[b] - sy[a])) / area, wa = 1 - wb - we;
      if (wa < 0 || wb < 0 || we < 0) continue;
      const z = sz[a] * wa + sz[b] * wb + sz[e] * we;
      const di = (y - oy) * size + (x - ox);
      if (z <= depth[di]) continue;
      depth[di] = z;
      const at = (arr: Float32Array, w: number, k: number) => arr[a * w + k] * wa + arr[b * w + k] * wb + arr[e * w + k] * we;
      const col = shadePixel([at(P, 3, 0), at(P, 3, 1), at(P, 3, 2)], [at(F, 3, 0), at(F, 3, 1), at(F, 3, 2)], norm([at(nn, 3, 0), at(nn, 3, 1), at(nn, 3, 2)]), [at(M, 2, 0), at(M, 2, 1)], at(AO, 1, 0), Math.round(A[a]), c, seed, eyes, open, facePx);
      const o = (y * W + x) * 3;
      for (let k = 0; k < 3; k++) buf[o + k] = Math.round(clamp(col[k]) * 255);
    }
  }
  return depth;
}

/** How each friend sits for its portrait: by its ways. */
const SITTING: Record<string, Partial<Drawn>> = {
  sleepy: { clip: 'loaf', time: 0.2, eyes: EYES.sleepy, yaw: -0.25 },
  zoomy: { clip: 'hop_joy', time: 0.2, eyes: EYES.wide, mouth: 0.8, yaw: 0.3, foot: 1.34 },
  cuddly: { clip: 'purr', time: 0.5, yaw: 0.2 },
  hungry: { clip: 'idle', time: 0.6, eyes: EYES.happy, mouth: 1, yaw: -0.2 },
  curious: { clip: 'look_up', time: 0.6, eyes: EYES.wide, yaw: 0.35 },
};

/** The friends' portraits, six in a row, on nothing (WebP with an alpha channel), each drawn three times as large first. */
function portraits(): void {
  const size = 160, k = 3, big = size * k, cols = 6, rows = Math.ceil(FRIENDS.length / cols);
  const out = Buffer.alloc(cols * size * rows * size * 4);
  FRIENDS.forEach((f, i) => {
    const buf = new Uint8Array(big * big * 3);
    const depth = draw(buf, big, 0, 0, big, { clip: 'idle', time: 0.3, color: FRIEND_COLOR + i, seed: 300 + i, span: 1.18, foot: 0.93, ...SITTING[f.mood] });
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) {
        const j = (y * k + v) * big + x * k + u;
        if (depth[j] <= -1e9) continue;
        n++; r += buf[j * 3]; g += buf[j * 3 + 1]; b += buf[j * 3 + 2];
      }
      if (!n) continue;
      const o = ((Math.floor(i / cols) * size + y) * cols * size + (i % cols) * size + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = Math.round((n / (k * k)) * 255);
    }
  });
  const file = 'public/img/friends.webp';
  fs.mkdirSync('public/img', { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${cols * size}x${rows * size}`, '-i', '-', '-c:v', 'libwebp', '-quality', '86', '-compression_level', '6', file], { input: out });
  console.log(`${file}  ${FRIENDS.length} portraits, ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}

/** critters.ts FS and lighting.ts shade(), for one pixel. */
function shadePixel(r: V3, f: V3, n: V3, mark: [number, number], ao: number, part: number, c: ReturnType<typeof coatOf>, seed: number, eyes: number, open: number, px: number): V3 {
  const isHead = part === PART.head ? 1 : 0;
  let fur = c.fur, glow: V3 = [0, 0, 0];
  const back = ss(0.26, 0.42, r[1] + Math.abs(r[0]) * 0.25 - r[2] * 0.12);
  const st = ss(0.3, 0.7, Math.sin(r[2] * 46 + r[0] * 7 + Math.sin(r[1] * 21) * 0.7) * 0.5 + 0.5);
  fur = mix3(fur, sc(fur, 0.66), st * back * c.coat[0] * 0.85);
  let cream = mark[0] * Math.min(c.coat[3], 1);
  cream = Math.max(cream, mark[0] * step(1.01, c.coat[3]), ss(0.5, 0.58, vnoise3(r[0] * 5.5 + seed * 3.1, r[1] * 5.5 + seed * 3.1, r[2] * 5.5 + seed * 3.1)) * c.coat[1]);
  const ext = part >= 2 ? 1 : 0;
  const front = isHead * step(0, f[2]);
  const mask = front * (1 - ss(0.35, 0.8, Math.hypot(f[0], f[1] + 0.12)));
  const mk = c.mark, s9 = seed * 9;
  const P9 = PATTERN;
  if (c.pat === P9.calico) {
    fur = mix3(fur, mk, ss(0.5, 0.55, vnoise3(r[0] * 4.6 + s9, r[1] * 4.6 + s9, r[2] * 4.6 + s9)));
    fur = mix3(fur, sc(mk, 0.2), ss(0.58, 0.63, vnoise3(r[0] * 4.6 + s9 + 19.7, r[1] * 4.6 + s9 + 19.7, r[2] * 4.6 + s9 + 19.7)));
  } else if (c.pat === P9.spots) fur = mix3(fur, mk, ss(0.6, 0.67, vnoise3(r[0] * 10.5 + s9, r[1] * 10.5 + s9, r[2] * 10.5 + s9)));
  else if (c.pat === P9.stripes) fur = mix3(fur, mk, ss(0.52, 0.66, Math.sin(r[2] * 31 + Math.sin(r[0] * 11) * 0.9 + Math.sin(r[1] * 17) * 0.6) * 0.5 + 0.5) * back);
  else if (c.pat === P9.fade) fur = mix3(mk, fur, ss(0.1, 0.74, r[1] - r[2] * 0.12));
  else if (c.pat === P9.tips) fur = mix3(fur, mk, ext);
  else if (c.pat === P9.stars) {
    const g = r.map((v) => v * 11 + 5.3), h = hash13(Math.floor(g[0]) + 3.7, Math.floor(g[1]) * 1.7 + 3.7, Math.floor(g[2]) * 2.3 + 3.7);
    const o = [91.7, 47.3, 23.9].map((k) => fract(h * k) * 0.5 + 0.25);
    glow = sc(mk, ss(0.24, 0.05, Math.hypot(fract(g[0]) - o[0], fract(g[1]) - o[1], fract(g[2]) - o[2])) * step(0.62, h) * 0.9);
  } else if (c.pat === P9.rainbow) { const h = r[1] * 1.1 - r[2] * 0.6; fur = mix3([1, 1, 1], [0, 0.33, 0.67].map((o) => 0.5 + 0.5 * Math.cos(6.2832 * (h + o))) as V3, 0.62); }
  else if (c.pat === P9.halves) fur = mix3(fur, mk, ss(-0.012, 0.012, r[0] + 0.018 * Math.sin(r[1] * 34 + r[2] * 21)));
  else if (c.pat === P9.bands) { const b = r[2] + (r[1] - 0.42) * 0.3; fur = mix3(mix3(mk, CREAM, ss(-0.07, -0.05, b)), fur, ss(0.12, 0.14, b)); }
  else if (c.pat === P9.panda) fur = mix3(fur, mk, Math.max(ext, front * ss(1.08, 0.94, Math.hypot((Math.abs(f[0]) - 0.42) / 0.36, (f[1] + 0.09) / 0.42))));
  fur = mix3(fur, POINT, Math.max(ext, mask * 0.9) * c.coat[2]);
  let alb = mix3(fur, CREAM, clamp(cream) * (1 - c.coat[2] * ext));
  alb = mix3(alb, PINK, mark[1]);
  let gloss = 0;
  if (isHead && f[2] > 0.02) {
    const [x, y] = f, sgn = x < 0 ? -1 : 1, es = spec.eyeScale;
    alb = mix3(alb, BLUSH, ss(0.2, 0.04, Math.hypot(x - sgn * 0.63, (y + 0.37) / 0.78)) * 0.5);
    const ex = (x - sgn * 0.4) / (0.2 * es), ey = (y + 0.07) / (0.25 * es);
    let dd = Math.hypot(ex, ey);
    const aa = clamp((px / (0.2 * es)) * 1.2, 0.01, 0.4);
    const iris = mix3(EYE, add([0.03, 0.03, 0.03], c.deep, 0.7), ss(-0.3, 0.9, -ey) * 0.5);
    if (eyes === EYES.open || eyes === EYES.wide) {
      if (eyes === EYES.wide) dd /= 1.1;
      const m = ss(1 + aa, 1 - aa, dd);
      alb = mix3(alb, add(iris, [0.22, 0.22, 0.22], ss(0.5, 0.92, dd) * ss(0.1, -0.7, ey)), m);
      glow = add(glow, [1, 1, 1], Math.max(ss(0.36 + aa, 0.36 - aa, Math.hypot(ex + 0.28, ey - 0.3)), ss(0.17 + aa, 0.17 - aa, Math.hypot(ex - 0.3, ey + 0.3)) * 0.8) * m);
      gloss = m;
    } else if (eyes === EYES.happy) alb = mix3(alb, EYE, ss(0.24 + aa, 0.12, Math.abs(ey + 0.22 - 0.5 * (1 - ex * ex))) * ss(1.08, 0.9, Math.abs(ex)));
    else {
      const m = ss(1 + aa, 1 - aa, dd) * ss(0.12 + aa, 0.12 - aa, ey);
      alb = mix3(alb, iris, m);
      alb = mix3(alb, EYE, ss(0.1 + aa, 0.03, Math.abs(ey - 0.14)) * ss(1.05, 0.9, Math.abs(ex)));
      glow = add(glow, [1, 1, 1], ss(0.17 + aa, 0.17 - aa, Math.hypot(ex - 0.3, ey + 0.3)) * m * 0.8);
      gloss = m;
    }
    const det = ss(0.05, 0.026, px);
    if (det > 0) {
      alb = mix3(alb, sc(PINK, 0.85), det * ss(1 + aa, 1 - aa, Math.hypot(x / 0.075, (y + 0.33) / 0.05)));
      if (open > 0.05) alb = mix3(alb, MOUTH, det * ss(1 + aa, 1 - aa, Math.hypot(x / 0.07, (y + 0.47 + 0.03 * open) / (0.03 + 0.08 * open))));
      else alb = mix3(alb, MOUTH, det * ss(0.03, 0.012, Math.min(Math.abs(Math.hypot(x - 0.07, y + 0.4) - 0.07), Math.abs(Math.hypot(x + 0.07, y + 0.4) - 0.07))) * step(y, -0.4));
      const ax = Math.abs(x);
      let wl = 1;
      for (let k = -1; k <= 1; k++) wl = Math.min(wl, Math.abs(y + 0.4 - k * 0.085 - (ax - 0.5) * k * 0.45));
      alb = mix3(alb, [1, 0.99, 0.96], det * ss(0.016, 0.006, wl) * ss(0.5, 0.56, ax) * ss(1.02, 0.9, ax) * 0.85);
    }
  }
  const aoK = 1 + (ao - 1) * 0.75, nl = dot(n, KEY), diff = clamp((nl + 0.55) / 1.55);
  let amb = sc(mix3(BOUNCE, SKY, n[1] * 0.5 + 0.5), aoK);
  amb = mul(amb, mix3([1, 1, 1], sc(TINT, 1.45), (1 - diff) * rig.shadowDepth));
  let col = mul(alb, add(add(amb, KEYC, diff), FILLC, clamp((dot(n, FILL) + 0.6) / 1.6) * (0.5 + 0.5 * aoK)));
  const nv = clamp(dot(n, VIEW)), h = norm(add(KEY, VIEW));
  col = add(col, KEYC, Math.max(dot(n, h), 0) ** (10 + 170 * gloss) * (0.02 + 0.88 * gloss));
  col = add(col, RIM, (1 - nv) ** 2.4 * 0.5 * (0.35 + 0.65 * clamp(nl * 0.5 + 0.6)));
  col = add(col, mul(add(sc(alb, 0.7), [0.3, 0.3, 0.3]), KEYC), (1 - nv) ** 2.2 * 0.38 * clamp(nl * 0.5 + 0.62) * (1 - gloss));
  col = add(col, glow, 0.55 + 0.45 * (KEYC[0] + SKY[0] + KEYC[1] + SKY[1] + KEYC[2] + SKY[2]) * 0.33);
  return col.map((v) => { const x = v * rig.exposure; const a = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); return (a * 0.8 + clamp(x) * 0.2) ** 0.4545; }) as V3;
}

function png(file: string, W: number, H: number, rgb: Uint8Array): void {
  const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

function sheet(rows: Drawn[][], size: number, file: string): void {
  const cols = Math.max(...rows.map((r) => r.length));
  const W = cols * size, H = rows.length * size;
  const buf = new Uint8Array(W * H * 3);
  for (let i = 0; i < W * H; i++) { const odd = (Math.floor(Math.floor(i / W) / size) + Math.floor((i % W) / size)) % 2; buf.set(odd ? [236, 222, 200] : [243, 231, 212], i * 3); }
  rows.forEach((r, y) => r.forEach((d, x) => draw(buf, W, x * size, y * size, size, d)));
  png(file, W, H, buf);
  console.log(`${file}  ${W}x${H}`);
}

if (process.argv[1] && path.basename(process.argv[1]) === 'kitten_sheet.ts') {
  const color = value('--color', 8);
  if (mode === 'clips') {
    const n = Number(a2 ?? 8);
    sheet(a1.split(',').map((id) => Array.from({ length: n }, (_, k) => ({ clip: id, time: (clips[id].duration * k) / (clips[id].loop ? n : n - 1), color, seed: 3 }))), 150, a3 ?? 'captures/kitten_clips.png');
  } else if (mode === 'friends') {
    const all = FRIENDS.map((_, k) => ({ clip: 'idle', time: 0.3, color: FRIEND_COLOR + k, seed: FRIEND_COLOR + k }));
    sheet(Array.from({ length: Math.ceil(all.length / 6) }, (_, r) => all.slice(r * 6, r * 6 + 6)), 220, a1 ?? 'captures/friends.png');
  } else if (mode === 'portraits') portraits();
  else if (mode === 'blend') {
    // each clip for its length (a loop for 0.6 s), a tenth of a second a frame, the change cross-faded over 0.15 s
    const out: Drawn[] = [];
    let from = { id: '', t: 0 };
    for (const id of a1.split(',')) {
      const len = clips[id].loop ? 0.6 : clips[id].duration;
      for (let t = 0; t < len - 1e-6; t += 0.1) out.push(from.id && t < 0.15 ? { clip: from.id, time: from.t, clipB: id, timeB: t, blend: ss(0, 0.15, t), color, seed: 3 } : { clip: id, time: t, color, seed: 3 });
      from = { id, t: len };
    }
    sheet(Array.from({ length: Math.ceil(out.length / 10) }, (_, r) => out.slice(r * 10, r * 10 + 10)), 130, a2 ?? 'captures/kitten_blend.png');
  } else console.log('node tools/kitten_sheet.ts clips <ids> [frames] [out] | friends [out] | blend <ids> [out]');
}
