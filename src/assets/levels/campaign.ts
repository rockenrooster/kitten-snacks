/**
 * The campaign: 500 levels built from the 140 hand-drawn pictures of pictures.ts and pictures_more.ts
 * (docs/06_LEVEL_PIPELINE.md section 2.2). Pictures, colours and difficulty grow the way they do in
 * the big games of this genre: small plain subjects first, then larger pictures with shading on a
 * patterned background, then scenes of several subjects, up to 40 x 40 cells and 12 colours.
 *
 * Everything here is a pure function of pictures.ts: same input, same campaign. The level tool
 * (tools/levelgen.ts) turns CAMPAIGN into levels.json; the game reads only levels.json.
 */
import { type FoodMaterial, LETTERS } from '../palette.ts';
import { PICTURES, type PictureDef } from './pictures.ts';
import { MORE_PICTURES } from './pictures_more.ts';

export const CHAPTERS = 25;
export const PER_CHAPTER = 20;
export const MAX_SIZE = 40;
/** After a playtest: new numbers for single levels, by level number, e.g. `137: { target: 45 }` (level pipeline, section 9). */
export const OVERRIDES: Record<number, Partial<Pick<PictureDef, 'target' | 'slots' | 'lanes' | 'baskets' | 'seed'>>> = {
  // level 5 (small cupcake, every first tap must stay safe) cannot be tuned above 10: let it be breezy, as measured
  5: { target: 10 },
  // the giant buttered toast (40 new pictures, 2026-11-28) tuned to 49 of 56 on the first seed: another dice roll
  305: { seed: 7 },
};

/**
 * Sleepy baskets (GDD 2.10): the campaign's new idea after the boosters, tried on one chapter first (the Rainy Tea Room,
 * levels 41 to 60). How many a level has, by its place in the chapter: one to meet it, then two, then three.
 */
export const SLEEPY_CHAPTER = 3;
const napsOf = (n: number): number => {
  if (Math.ceil(n / PER_CHAPTER) !== SLEEPY_CHAPTER) return 0;
  const i = ((n - 1) % PER_CHAPTER) + 1;
  return i <= 3 ? 1 : i <= 10 ? 2 : 3;
};

type Grid = string[][];
const toGrid = (rows: string[]): Grid => rows.map((r) => [...r]);
const toRows = (g: Grid): string[] => g.map((r) => r.join(''));
const at = (g: Grid, x: number, y: number): string => g[y]?.[x] ?? '.';
const blank = (w: number, h: number, c = '.'): Grid => Array.from({ length: h }, () => Array<string>(w).fill(c));
const hash = (n: number): number => { let t = (n + 0x6d2b79f5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Doubles the picture, smoothing stair-steps (the EPX / Scale2x rule). Empty counts as a colour. */
export function scale2x(g: Grid): Grid {
  const h = g.length, w = g[0].length;
  const out = blank(w * 2, h * 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = g[y][x], a = at(g, x, y - 1), b = at(g, x + 1, y), c = at(g, x - 1, y), d = at(g, x, y + 1);
      out[y * 2][x * 2] = c === a && c !== d && a !== b ? a : p;
      out[y * 2][x * 2 + 1] = a === b && a !== c && b !== d ? b : p;
      out[y * 2 + 1][x * 2] = d === c && d !== b && c !== a ? c : p;
      out[y * 2 + 1][x * 2 + 1] = b === d && b !== a && d !== c ? d : p;
    }
  }
  return out;
}
const mirror = (g: Grid): Grid => g.map((r) => r.slice().reverse());
const recolour = (g: Grid, map: Record<string, string>): Grid => g.map((r) => r.map((c) => map[c] ?? c));
const colours = (g: Grid): Map<string, number> => { const m = new Map<string, number>(); for (const r of g) for (const c of r) if (c !== '.') m.set(c, (m.get(c) ?? 0) + 1); return m; };

/** The lighter and the darker neighbour of each flavour, used for highlights and shade. */
const LIGHT: Record<string, string> = { R: 'P', O: 'Y', Y: 'W', G: 'Y', T: 'W', B: 'T', V: 'P', P: 'W', N: 'C', K: 'V', C: 'Y' };
const DARK: Record<string, string> = { R: 'N', O: 'N', Y: 'O', G: 'T', T: 'B', B: 'V', V: 'K', P: 'R', N: 'K', W: 'C', C: 'N' };
const DEFAULT_MATERIAL: Record<string, FoodMaterial> = { R: 'glaze', O: 'glaze', Y: 'sponge', G: 'glaze', T: 'candy', B: 'candy', V: 'jelly', P: 'frosting', N: 'chocolate', W: 'cream', K: 'chocolate', C: 'crust' };

/**
 * Cel shading for large areas: a darker band along the lower right inside edge, a lighter glint at
 * the upper left. Every new colour is a new kind of kitten, so shading stops at `budget` colours.
 */
export function shade(g: Grid, budget: number, mats: Record<string, FoodMaterial>): Grid {
  const h = g.length, w = g[0].length;
  const out = g.map((r) => r.slice());
  const used = colours(g);
  // regions (4-connected, one colour), largest first
  const label = blank(w, h, '').map((r) => r.map(() => -1));
  const regions: { c: string; cells: [number, number][]; x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (g[y][x] === '.' || label[y][x] >= 0) continue;
    const c = g[y][x];
    const r = { c, cells: [] as [number, number][], x0: x, y0: y, x1: x, y1: y };
    const stack: [number, number][] = [[x, y]];
    label[y][x] = regions.length;
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      r.cells.push([cx, cy]);
      r.x0 = Math.min(r.x0, cx); r.x1 = Math.max(r.x1, cx); r.y0 = Math.min(r.y0, cy); r.y1 = Math.max(r.y1, cy);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (at(g, nx, ny) === c && label[ny][nx] < 0) { label[ny][nx] = regions.length; stack.push([nx, ny]); }
      }
    }
    regions.push(r);
  }
  regions.sort((a, b) => b.cells.length - a.cells.length);
  const allow = (c: string | undefined, base: string): c is string => {
    if (!c || c === base) return false;
    if (used.has(c)) return true;
    if (used.size >= budget) return false;
    used.set(c, 0);
    mats[c] ??= mats[base] ?? DEFAULT_MATERIAL[c];
    return true;
  };
  for (const r of regions) {
    if (r.cells.length < 18 || r.x1 - r.x0 < 4 || r.y1 - r.y0 < 4) continue;
    const dark = DARK[r.c], light = LIGHT[r.c];
    const same = (x: number, y: number) => at(g, x, y) === r.c;
    if (allow(dark, r.c)) {
      for (const [x, y] of r.cells) if ((!same(x + 1, y) || !same(x, y + 1)) && same(x - 1, y) && same(x, y - 1) && same(x - 1, y - 1)) out[y][x] = dark;
    }
    if (r.cells.length >= 40 && allow(light, r.c)) {
      for (const [x, y] of r.cells) if (!same(x, y - 1) && !same(x - 1, y) && same(x + 1, y) && same(x, y + 1) && same(x + 1, y + 1)) { out[y][x] = light; if (same(x + 2, y + 1)) out[y][x + 1] = light; }
      const gx = Math.round(r.x0 + (r.x1 - r.x0) * 0.28), gy = Math.round(r.y0 + (r.y1 - r.y0) * 0.26);
      if (r.cells.length >= 90 && same(gx, gy) && same(gx + 1, gy) && same(gx, gy + 1) && same(gx - 1, gy) && same(gx, gy - 1)) { out[gy][gx] = light; out[gy][gx + 1] = light; out[gy + 1][gx] = light; }
    }
  }
  return out;
}

/** Background patterns: returns 0 or 1 (which of the two background colours) for a cell. */
const PATTERNS: ((x: number, y: number, w: number, h: number) => number)[] = [
  () => 0,                                                                  // plain
  (x, y) => ((x + y) % 8 === 0 || (x - y + 80) % 8 === 0 ? 1 : 0),          // diamond lattice
  (x, y) => ((Math.floor(x / 3) + Math.floor(y / 3)) % 2),                  // large checks
  (x, y) => (x % 4 === 1 && y % 4 === 1 ? 1 : 0),                           // dots
  (x, y) => (Math.floor((x + y) / 3) % 2),                                  // diagonal stripes
  (x, y) => ((x % 4 < 2 ? 1 : 0) ^ (y % 4 < 2 ? 1 : 0)),                    // gingham
  (x, y, w, h) => (Math.floor((Math.atan2(y - h / 2, x - w / 2) / Math.PI + 1) * 6) % 2), // sunburst
  (x, y, w, h) => (x < 2 || y < 2 || x >= w - 2 || y >= h - 2 ? 1 : 0),     // frame
  (x, y) => (y % 6 < 3 ? 0 : 1),                                            // wide stripes
];
// mostly a pastel with cream: a calm ground that lets the subject lead
const BG_PAIRS = ['TW', 'BW', 'PW', 'YW', 'CW', 'GW', 'VW', 'WT', 'WB', 'WP', 'WY', 'OY', 'PY', 'BT', 'GY', 'WC'];

/** Puts subjects on a full rectangular board with a patterned background (corners clipped). */
function compose(parts: { g: Grid; x: number; y: number }[], w: number, h: number, seed: number, mats: Record<string, FoodMaterial>): Grid {
  const used = new Set<string>();
  for (const p of parts) for (const c of colours(p.g).keys()) used.add(c);
  // the first pair whose main colour the subjects do not use (so they stand out), starting at a seeded place
  let pair = BG_PAIRS[0];
  for (let k = 0; k < BG_PAIRS.length; k++) {
    const cand = BG_PAIRS[(Math.floor(hash(seed) * BG_PAIRS.length) + k) % BG_PAIRS.length];
    if (!used.has(cand[0])) { pair = cand; break; }
  }
  const pattern = PATTERNS[Math.floor(hash(seed * 7 + 3) * PATTERNS.length)];
  const out = blank(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const corner = (x === 0 || x === w - 1) && (y === 0 || y === h - 1);
    out[y][x] = corner ? '.' : pair[pattern(x, y, w, h)];
  }
  for (const p of parts) p.g.forEach((row, j) => row.forEach((c, i) => { if (c !== '.' && out[p.y + j]?.[p.x + i] !== undefined) out[p.y + j][p.x + i] = c; }));
  for (const c of pair) mats[c] ??= c === 'W' ? 'cream' : DEFAULT_MATERIAL[c];
  return out;
}

/** Swaps the "flavour" colours of baked goods and sweets (never the dough, the outline or fruit). */
const SWAPS: Record<string, string>[] = [
  { P: 'T', T: 'P' }, { P: 'V', V: 'P' }, { R: 'B', B: 'R' }, { P: 'Y', Y: 'P' }, { T: 'V', V: 'T' }, { R: 'V', V: 'R' }, { B: 'P', P: 'B' }, { G: 'P', P: 'G' },
];
const FLAVOUR_WORD: Record<string, string> = { T: 'Mint', V: 'Grape', B: 'Blueberry', Y: 'Lemon', P: 'Bubblegum', R: 'Strawberry', G: 'Lime' };

const blocksOf = (rows: string[]): number => rows.join('').replace(/\./g, '').length;
const fit = (g: Grid, max: number): Grid => (g[0].length * 2 <= max && g.length * 2 <= max ? scale2x(g) : g);

/** How hard level n (1-based) should be: a slowly rising base with a saw-tooth inside each chapter. */
export function targetOf(n: number, total: number): number {
  if (n <= 3) return (n - 1) * 2;
  const i = ((n - 1) % PER_CHAPTER) + 1;
  const base = 4 + 62 * ((n - 1) / (total - 1)) ** 0.6;
  let t = base + (i - 10) * 0.5;
  if (i === 1) t -= 10;                 // a breather opens every chapter
  else if (i === PER_CHAPTER) t += 14;  // and a hard one closes it
  else if (i % 5 === 0) t += 8;         // a tricky one every fifth level
  else if (i % 5 === 1) t -= 6;         // an easier one right after
  return Math.round(Math.max(0, Math.min(85, t)));
}

function numbers(n: number, total: number, blocks: number, unique: boolean) {
  const i = ((n - 1) % PER_CHAPTER) + 1;
  const chapter = Math.ceil(n / PER_CHAPTER);
  const baskets = Math.max(4, Math.min(unique ? 24 : 40, Math.round(blocks / (6 + blocks / 28))));
  const tight = n > 60 && (i === 13 || i === 18 || (chapter >= 16 && i === 9));
  return {
    slots: unique ? 3 : tight ? 4 : 5,
    lanes: unique ? 3 : baskets <= 6 ? 2 : baskets <= 14 ? 3 : 4,
    baskets,
    target: unique ? 100 : targetOf(n, total),
  };
}

/**
 * The subjects of a chapter from tier 2 on: the world's eight newer pictures (pictures_more.ts) in every one, and
 * twelve of its first twenty, a different twelve each tier (so each of the first twenty comes back two or three times
 * instead of four), new and old taking turns. The last chapter keeps its five finales at the end, as drawn.
 */
function subjects(orig: PictureDef[], more: PictureDef[], tier: number, last: boolean): PictureDef[] {
  const turns = (olds: PictureDef[]) => {
    const out: PictureDef[] = [];
    for (let i = 0; i < Math.max(olds.length, more.length); i++) {
      if (i < olds.length) out.push(olds[i]);
      if (i < more.length) out.push(more[i]);
    }
    return out;
  };
  if (last) return [...turns(orig.slice(0, PER_CHAPTER - 5 - more.length)), ...orig.slice(PER_CHAPTER - 5)];
  const start = ((tier - 2) * 5) % orig.length;
  return turns(Array.from({ length: PER_CHAPTER - more.length }, (_, i) => orig[(start + i) % orig.length]));
}

/** A colour with fewer than 3 blocks would be a basket of crumbs: it is folded into what surrounds it. */
function foldCrumbs(g: Grid): void {
  for (const [c, count] of colours(g)) {
    if (count >= 3) continue;
    g.forEach((row, y) => row.forEach((v, x) => {
      if (v !== c) return;
      const around = [at(g, x - 1, y), at(g, x + 1, y), at(g, x, y - 1), at(g, x, y + 1)].filter((k) => k !== '.' && k !== c);
      row[x] = around.sort((a, b) => around.filter((k) => k === b).length - around.filter((k) => k === a).length)[0] ?? '.';
    }));
  }
}

export function buildCampaign(): PictureDef[] {
  const total = CHAPTERS * PER_CHAPTER;
  const byWorld = [1, 2, 3, 4, 5].map((w) => PICTURES.filter((p) => p.world === w));
  const moreByWorld = [1, 2, 3, 4, 5].map((w) => MORE_PICTURES.filter((p) => p.world === w));
  const out: PictureDef[] = [];
  const push = (n: number, name: string, world: number, g: Grid, mats: Record<string, FoodMaterial>, unique = false) => {
    foldCrumbs(g);
    const rows = toRows(g);
    const used = colours(g);
    const materials: Record<string, FoodMaterial> = {};
    for (const c of used.keys()) materials[c] = mats[c] ?? DEFAULT_MATERIAL[c];
    out.push({ id: `L${String(n).padStart(3, '0')}`, name, world: world as PictureDef['world'], rows, materials, ...numbers(n, total, blocksOf(rows), unique), ...(napsOf(n) ? { naps: napsOf(n) } : {}), ...OVERRIDES[n], ...(unique ? { unique: true } : {}) });
  };

  for (let chapter = 1; chapter <= CHAPTERS; chapter++) {
    const world = ((chapter - 1) % 5) + 1;
    const tier = Math.ceil(chapter / 5);            // 1 = the hand-drawn originals, 2..5 = built from them
    const base = tier === 1 ? byWorld[world - 1] : subjects(byWorld[world - 1], moreByWorld[world - 1], tier, chapter === CHAPTERS);
    const made: { name: string; g: Grid; mats: Record<string, FoodMaterial>; unique: boolean }[] = [];
    base.forEach((p, k) => {
      const seed = chapter * 1000 + k * 37;
      const mats = { ...p.materials };
      const last = chapter === CHAPTERS && k >= PER_CHAPTER - 5; // the five finales: one winning order each
      let g = toGrid(p.rows);
      let name = p.name;
      const budget = Math.min(12, 6 + tier + Math.floor(k / 7));
      if (tier === 1) {
        // as drawn
      } else if (last) {
        // the finales keep their rings and sealed pockets: only made larger
        g = fit(g, MAX_SIZE);
      } else if (tier === 2) {
        // larger, lightly shaded, on a background
        g = shade(fit(g, 30), budget, mats);
        g = compose([{ g, x: 2, y: 2 }], g[0].length + 4, g.length + 4, seed, mats);
      } else if (tier === 3) {
        // two subjects side by side (or one above the other), the second often in another flavour
        const q = base[(k + 7) % base.length];
        let g2 = toGrid(q.rows);
        const swap = SWAPS[Math.floor(hash(seed) * SWAPS.length)];
        const [from] = Object.keys(swap);
        if (world !== 2 && colours(g2).has(from)) { g2 = recolour(g2, swap); Object.assign(mats, { [swap[from]]: q.materials[from] }); name = `${p.name} and ${FLAVOUR_WORD[swap[from]] ?? ''} ${q.name}`.replace('  ', ' '); }
        else name = `${p.name} and ${q.name}`;
        for (const [c, m] of Object.entries(q.materials)) mats[c] ??= m;
        const wide = g[0].length + g2[0].length + 6 <= MAX_SIZE;
        if (wide) { const h = Math.max(g.length, g2.length) + 4; g = compose([{ g, x: 2, y: 2 + ((h - 4 - g.length) >> 1) }, { g: g2, x: g[0].length + 4, y: 2 + ((h - 4 - g2.length) >> 1) }], g[0].length + g2[0].length + 6, h, seed, mats); }
        else if (g.length + g2.length + 6 <= MAX_SIZE) { const w = Math.max(g[0].length, g2[0].length) + 4; g = compose([{ g, x: 2 + ((w - 4 - g[0].length) >> 1), y: 2 }, { g: g2, x: 2 + ((w - 4 - g2[0].length) >> 1), y: g.length + 4 }], w, g.length + g2.length + 6, seed, mats); }
        else { g = shade(g, budget, mats); g = compose([{ g, x: 3, y: 3 }], g[0].length + 6, g.length + 6, seed, mats); name = p.name; }
      } else if (tier === 4) {
        // a giant close-up: as large as fits, fully shaded, mirrored, on a pattern
        g = mirror(shade(fit(g, MAX_SIZE - 4), budget, mats));
        g = compose([{ g, x: 2, y: 2 }], Math.min(MAX_SIZE, g[0].length + 4), Math.min(MAX_SIZE, g.length + 4), seed, mats);
        name = `Giant ${p.name.toLowerCase()}`;
      } else {
        // a feast: up to four subjects on one board
        const friends = [p, base[(k + 3) % base.length], base[(k + 9) % base.length], base[(k + 14) % base.length]].map((s) => ({ s, g: toGrid(s.rows) }));
        const colW = Math.max(friends[0].g[0].length, friends[2].g[0].length), colW2 = Math.max(friends[1].g[0].length, friends[3].g[0].length);
        const rowH = Math.max(friends[0].g.length, friends[1].g.length), rowH2 = Math.max(friends[2].g.length, friends[3].g.length);
        if (colW + colW2 + 6 <= MAX_SIZE && rowH + rowH2 + 6 <= MAX_SIZE) {
          for (const f of friends) for (const [c, m] of Object.entries(f.s.materials)) mats[c] ??= m;
          g = compose([
            { g: friends[0].g, x: 2 + ((colW - friends[0].g[0].length) >> 1), y: 2 + ((rowH - friends[0].g.length) >> 1) },
            { g: friends[1].g, x: colW + 4 + ((colW2 - friends[1].g[0].length) >> 1), y: 2 + ((rowH - friends[1].g.length) >> 1) },
            { g: friends[2].g, x: 2 + ((colW - friends[2].g[0].length) >> 1), y: rowH + 4 + ((rowH2 - friends[2].g.length) >> 1) },
            { g: friends[3].g, x: colW + 4 + ((colW2 - friends[3].g[0].length) >> 1), y: rowH + 4 + ((rowH2 - friends[3].g.length) >> 1) },
          ], colW + colW2 + 6, rowH + rowH2 + 6, seed, mats);
          name = `${p.name} feast`;
        } else {
          g = shade(fit(g, MAX_SIZE - 6), budget, mats);
          g = compose([{ g, x: 3, y: 3 }], g[0].length + 6, g.length + 6, seed, mats);
          name = `Grand ${p.name.toLowerCase()}`;
        }
      }
      made.push({ name, g, mats, unique: last });
    });
    // inside a chapter: small first, large last; the five finales stay at the very end
    const body = made.filter((m) => !m.unique).sort((a, b) => blocksOf(toRows(a.g)) - blocksOf(toRows(b.g)));
    const tail = made.filter((m) => m.unique);
    if (tier === 1) [...made.filter((m) => !m.unique), ...tail].forEach((m, k) => push((chapter - 1) * PER_CHAPTER + k + 1, m.name, world, m.g, m.mats, false));
    else [...body, ...tail].forEach((m, k) => push((chapter - 1) * PER_CHAPTER + k + 1, m.name, world, m.g, m.mats, m.unique));
  }
  return out;
}

export const CAMPAIGN: PictureDef[] = buildCampaign();

/**
 * The daily treats (docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 5): sixty extra levels, one a day, the worlds in turn,
 * each a remix of one of its world's 28 pictures: larger and shaded on a background (even days) or two side by side
 * (odd days); a medium difficulty, 28 to 46. Ids D01..D60 (levelgen.ts --daily, daily.json).
 */
export function buildDaily(): PictureDef[] {
  const all = [...PICTURES, ...MORE_PICTURES];
  const out: PictureDef[] = [];
  for (let k = 0; k < 60; k++) {
    const world = (k % 5) + 1;
    const subs = all.filter((p) => p.world === world);
    const p = subs[(Math.floor(k / 5) * 11 + 3) % subs.length];
    const mats: Record<string, FoodMaterial> = { ...p.materials };
    const seed = 90000 + k * 53;
    let g = toGrid(p.rows);
    let name = p.name;
    const q = subs[(Math.floor(k / 5) * 11 + 16) % subs.length];
    const g2 = toGrid(q.rows);
    if (k % 2 === 1 && g[0].length + g2[0].length + 6 <= MAX_SIZE) {
      for (const [c, m] of Object.entries(q.materials)) mats[c] ??= m;
      const h = Math.max(g.length, g2.length) + 4;
      g = compose([{ g, x: 2, y: 2 + ((h - 4 - g.length) >> 1) }, { g: g2, x: g[0].length + 4, y: 2 + ((h - 4 - g2.length) >> 1) }], g[0].length + g2[0].length + 6, h, seed, mats);
      name = `${p.name} and ${q.name}`;
    } else {
      g = shade(fit(g, 30), 9, mats);
      g = compose([{ g, x: 2, y: 2 }], g[0].length + 4, g.length + 4, seed, mats);
    }
    foldCrumbs(g);
    const rows = toRows(g);
    const materials: Record<string, FoodMaterial> = {};
    for (const c of colours(g).keys()) materials[c] = mats[c] ?? DEFAULT_MATERIAL[c];
    const blocks = blocksOf(rows);
    const baskets = Math.max(4, Math.min(40, Math.round(blocks / (6 + blocks / 28))));
    out.push({ id: `D${String(k + 1).padStart(2, '0')}`, name, world: world as PictureDef['world'], rows, materials, slots: 5, lanes: baskets <= 6 ? 2 : baskets <= 14 ? 3 : 4, baskets, target: 28 + (k % 4) * 6 });
  }
  return out;
}
export const letterId = (letter: string): number => LETTERS.indexOf(letter);
