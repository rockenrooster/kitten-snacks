/**
 * Pictures in, proven levels out (docs/06_LEVEL_PIPELINE.md).
 *
 *   node tools/levelgen.ts                 regenerate levels whose picture or numbers changed
 *   node tools/levelgen.ts --all           regenerate everything
 *   node tools/levelgen.ts --only L137     one level (a prefix works too: --only L13)
 *   node tools/levelgen.ts --check         prove the stored file against the gates, change nothing
 *   node tools/levelgen.ts --jobs 4        worker processes (default 4)
 *
 * Writes src/assets/levels/levels.json, docs/LEVEL_REPORT.md and docs/img/level_sheet.png.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { CAMPAIGN as CAMPAIGN_ALL, MAX_SIZE, PER_CHAPTER, buildDaily } from '../src/assets/levels/campaign.ts';
import type { PictureDef } from '../src/assets/levels/pictures.ts';
import { FLAVOURS, LETTERS } from '../src/assets/palette.ts';
import { addNaps, generate, napsMatter, toLevel, tune, tuneUnique } from '../src/sim/generator.ts';
import { mulberry32 } from '../src/sim/rng.ts';
import { type Basket, type LevelDef, createState, hashState, tap, validateLevel } from '../src/sim/rules.ts';
import { type Difficulty, bandOf, countWins, measure, minSlots, replay, solve } from '../src/sim/solver.ts';

/** Band edges of the difficulty score (level pipeline, section 5): 12, 30, 50, 70. */
const EDGES = [0, 12, 30, 50, 70, 101];
/** A target moved at least 2 points inside its band, so the tuner does not land just across an edge. */
export function aimInBand(target: number): number {
  for (let i = 0; i < EDGES.length - 1; i++) {
    if (target >= EDGES[i] && target < EDGES[i + 1]) {
      const lo = i === 0 ? 0 : EDGES[i] + 2;
      const hi = EDGES[i + 1] - 3;
      return Math.max(lo, Math.min(hi, target));
    }
  }
  return target;
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** --daily: the sixty daily treats (campaign.ts buildDaily) into daily.json instead of the campaign */
const DAILY = process.argv.includes('--daily');
const CAMPAIGN = DAILY ? buildDaily() : CAMPAIGN_ALL;
const OUT = path.join(ROOT, DAILY ? 'src/assets/levels/daily.json' : 'src/assets/levels/levels.json');
const REPORT = path.join(ROOT, 'docs/LEVEL_REPORT.md');
const SHEET = path.join(ROOT, 'docs/img/level_sheet.png');

export interface LevelFile {
  /** 'L001' .. 'L500' */
  id: string;
  /** 1-based level number */
  n: number;
  /** 1..25: twenty levels each */
  chapter: number;
  name: string;
  /** 1..5: which diorama, music and light */
  world: number;
  w: number;
  h: number;
  rows: string[];
  materials: Record<string, string>;
  slots: number;
  /** [letter, cap] pairs, front basket first; a sleepy basket has a third number: the baskets sent before it wakes */
  lanes: [string, number, number?][][];
  target: number;
  difficulty: Difficulty;
  /** fewest baskets a perfect player ever leaves waiting */
  par: number;
  /** true: exactly one tap order wins (proven) */
  unique: boolean;
  solution: number[];
  /** state hash after each tap of the solution */
  golden: number[];
  seed: number;
  /** fingerprint of the picture and its numbers: the level is regenerated when it changes */
  src: string;
  offTarget?: true;
}

const fnv = (s: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
};
const srcOf = (d: PictureDef): string =>
  fnv(JSON.stringify([d.rows, d.slots, d.lanes, d.baskets, d.target, !!d.unique, d.hold ?? null, d.seed ?? null, ...(d.naps ? [d.naps] : [])])).toString(16);

const cellsOf = (rows: string[]): number[] => rows.flatMap((r) => [...r].map((ch) => LETTERS.indexOf(ch)));

export function toLevelDef(f: Pick<LevelFile, 'id' | 'w' | 'h' | 'rows' | 'lanes' | 'slots'>): LevelDef {
  return {
    id: f.id,
    w: f.w,
    h: f.h,
    cells: cellsOf(f.rows),
    lanes: f.lanes.map((l) => l.map(([letter, cap, nap]): Basket => ({ color: LETTERS.indexOf(letter), cap, ...(nap ? { nap } : {}) }))),
    slots: f.slots,
  };
}

function checkPicture(d: PictureDef): string[] {
  const errs: string[] = [];
  const w = d.rows[0]?.length ?? 0;
  if (w > MAX_SIZE || d.rows.length > MAX_SIZE) errs.push(`larger than ${MAX_SIZE}x${MAX_SIZE}`);
  const counts: Record<string, number> = {};
  d.rows.forEach((r, y) => {
    if (r.length !== w) errs.push(`row ${y} has ${r.length} cells, expected ${w}`);
    for (const ch of r) {
      if (ch === '.') continue;
      if (LETTERS.indexOf(ch) < 1) errs.push(`unknown letter ${ch}`);
      counts[ch] = (counts[ch] ?? 0) + 1;
    }
  });
  const used = Object.keys(counts);
  if (used.length > 12) errs.push(`${used.length} colours (at most 12)`);
  for (const k of used) {
    if (counts[k] < 3) errs.push(`only ${counts[k]} block(s) of ${k}`);
    if (!d.materials[k]) errs.push(`no material for ${k}`);
  }
  return errs;
}

/** A level's number: L001.. 1..500; a daily treat D01.. 10001.. (the game's DAILY_BASE + k) */
const numberOf = (id: string): number => (id[0] === 'D' ? 10000 : 0) + Number(id.slice(1));

/** The first twenty levels: whatever the player taps first, the level can still be won. */
function firstTapSafe(level: LevelDef): boolean {
  for (let lane = 0; lane < level.lanes.length; lane++) {
    const s = createState(level);
    const st = tap(s, lane);
    if (st === 'won') continue;
    if (st === 'jammed' || !solve(level, { from: s, nodeBudget: 30_000 }).solvable) return false;
  }
  return true;
}

function build(d: PictureDef): LevelFile {
  const pic = { w: d.rows[0].length, h: d.rows.length, cells: cellsOf(d.rows) };
  const seed0 = d.seed ?? (fnv(d.id) % 100000) + 1;
  let best: { level: LevelDef; diff: Difficulty; err: number; seed: number } | null = null;

  if (d.unique) {
    // exactly one winning order; of several finds keep the one with the most even lanes
    let spread = Infinity;
    for (let a = 0; a < 16; a++) {
      const seed = seed0 + a;
      const g = generate(pic, { lanes: d.lanes, slots: d.slots, baskets: d.baskets, hold: d.hold ?? 0.6, seed });
      const t = tune(toLevel(d.id, pic, g.lanes, d.slots), { target: 100, seed, iterations: 400, tolerance: 2 });
      const u = tuneUnique(t.level, { seed, iterations: 3000, minLane: 4 });
      if (u.wins !== 1) continue;
      const proof = countWins(u.level, 2, 4_000_000);
      if (proof.count !== 1 || !proof.proven) continue;
      const lens = u.level.lanes.map((l) => l.length);
      const sp = Math.max(...lens) - Math.min(...lens);
      if (sp < spread) {
        spread = sp;
        best = { level: u.level, diff: measure(u.level, 1, 300, 120), err: 0, seed };
      }
      if (spread <= Math.ceil(d.baskets / 2)) break;
    }
    if (!best) throw new Error(`${d.id}: no arrangement with exactly one winning order found`);
  } else {
    // a breezy level must also be nearly unlosable, which fewer arrangements manage: more seeds for those
    // the level must land in its target's band (milestone 5): aim 2 points inside the band, and count a miss as far off
    const aim = aimInBand(d.target);
    for (let a = 0; a < (d.target < 12 ? 16 : 10); a++) {
      const seed = seed0 + a;
      const g = generate(pic, { lanes: d.lanes, slots: d.slots, baskets: d.baskets, hold: d.hold ?? 0.5, seed });
      const plain = toLevel(d.id, pic, g.lanes, d.slots);
      // sleepy baskets: put in along the generator's own winning order, then tuned with the rest (a basket keeps its nap
      // as it moves; only arrangements where every nap still matters are kept)
      const start = d.naps ? addNaps(plain, g.solution, d.naps, mulberry32(seed * 31 + 7)) : plain;
      if (d.naps && start.lanes.flat().filter((b) => b.nap).length < d.naps) continue;
      const t = tune(start, {
        target: aim,
        seed,
        iterations: 500,
        accept: d.naps ? napsMatter : numberOf(d.id) <= PER_CHAPTER ? firstTapSafe : undefined,
      });
      if (d.naps && !napsMatter(t.level)) continue;
      if (numberOf(d.id) <= PER_CHAPTER && !firstTapSafe(t.level)) continue;
      const diff = measure(t.level, 1, 300, 120);
      let err = Math.abs(diff.score - d.target);
      if (d.target < 12 && diff.pRandom < 0.9) err += 20; // "breezy" must be nearly unlosable
      if (bandOf(diff.score) !== bandOf(d.target)) err += 15;
      if (!best || err < best.err) best = { level: t.level, diff, err, seed };
      if (err <= 5) break;
    }
    if (!best) throw new Error(`${d.id}: no arrangement passed the first-tap rule`);
  }

  const level = best.level;
  const errs = validateLevel(level);
  if (errs.length) throw new Error(`${d.id}: ${errs.join('; ')}`);
  const m = minSlots(level);
  if (m < 1) throw new Error(`${d.id}: solver found no win`);
  const sol = solve(level, { slots: m });
  const s = createState(level);
  const golden = sol.solution.map((lane) => {
    tap(s, lane);
    return hashState(s);
  });
  if (s.blocks !== 0) throw new Error(`${d.id}: stored solution does not clear the picture`);

  return {
    id: d.id,
    n: numberOf(d.id),
    chapter: Math.ceil(numberOf(d.id) / PER_CHAPTER),
    name: d.name,
    world: d.world,
    w: pic.w,
    h: pic.h,
    rows: d.rows,
    materials: d.materials,
    slots: d.slots,
    lanes: level.lanes.map((l) => l.map((b): [string, number, number?] => (b.nap ? [LETTERS[b.color], b.cap, b.nap] : [LETTERS[b.color], b.cap]))),
    target: d.target,
    difficulty: best.diff,
    par: m - 1,
    unique: !!d.unique,
    solution: sol.solution,
    golden,
    seed: best.seed,
    src: srcOf(d),
    ...(best.err > 10 ? { offTarget: true as const } : {}),
  };
}

/** The gates. Returns a list of problems (empty = every level may ship). */
export function checkLevels(levels: LevelFile[] = JSON.parse(fs.readFileSync(OUT, 'utf8'))): string[] {
  const bad: string[] = [];
  const byId = new Map(levels.map((l) => [l.id, l]));
  for (const d of CAMPAIGN) {
    const f = byId.get(d.id);
    if (!f) {
      bad.push(`${d.id}: missing from levels.json`);
      continue;
    }
    if (f.src !== srcOf(d)) bad.push(`${d.id}: picture or numbers changed since it was generated (run npm run levels)`);
    for (const e of checkPicture(d)) bad.push(`${d.id}: ${e}`);
    const lv = toLevelDef(f);
    for (const e of validateLevel(lv)) bad.push(`${d.id}: ${e}`);
    const end = replay(lv, f.solution);
    if (!end || end.blocks !== 0) bad.push(`${d.id}: stored solution does not win`);
    const s = createState(lv);
    f.solution.forEach((lane, i) => {
      tap(s, lane);
      if (hashState(s) !== f.golden[i]) bad.push(`${d.id}: golden hash differs at tap ${i + 1} (the rules changed)`);
    });
    if (!solve(lv).solvable) bad.push(`${d.id}: solver finds no win`);
    if (f.unique) {
      const c = countWins(lv, 2, 4_000_000);
      if (c.count !== 1 || !c.proven) bad.push(`${d.id}: must have exactly one winning order, found ${c.proven ? c.count : 'no proof'}`);
    }
    if (numberOf(d.id) <= PER_CHAPTER && !firstTapSafe(lv)) bad.push(`${d.id}: a first tap can lose the level`);
    const naps = lv.lanes.flat().filter((b) => b.nap).length;
    if (naps !== (d.naps ?? 0)) bad.push(`${d.id}: ${naps} sleepy baskets, expected ${d.naps ?? 0}`);
    if (!napsMatter(lv)) bad.push(`${d.id}: a sleepy basket is awake before it can be tapped`);
  }
  if (levels.length !== CAMPAIGN.length) bad.push(`levels.json has ${levels.length} levels, the campaign has ${CAMPAIGN.length}`);
  return bad;
}

// ---- report and contact sheet -----------------------------------------------------------------

function writeReport(levels: LevelFile[]): void {
  const worlds = ['', 'Sunny Bakery', 'Orchard Picnic', 'Rainy Tea Room', 'Starlight Sweet Shop', 'Snowy Cocoa Cabin'];
  let md = '# KITTEN SNACKS — Level Report\n\nWritten by `npm run levels`. Do not edit by hand.\n\n';
  md += `${levels.length} levels in ${Math.ceil(levels.length / PER_CHAPTER)} chapters of ${PER_CHAPTER}. Score: 0 cannot be lost .. 100 needs a plan from the first tap (level pipeline, section 5).\n`;
  md += '"One order" = the solver proved that exactly one tap order wins.\n\n';
  md += '| Chapter | World | Levels | Grid, smallest to largest | Colours | Blocks | Baskets | Score, lowest to highest |\n|---|---|---|---|---|---|---|---|\n';
  const range = (a: number[]) => `${Math.min(...a)} to ${Math.max(...a)}`;
  const chapters = Math.ceil(levels.length / PER_CHAPTER);
  for (let c = 1; c <= chapters; c++) {
    const ls = levels.filter((l) => l.chapter === c);
    if (!ls.length) continue;
    const size = (l: LevelFile) => l.w * l.h;
    const small = ls.reduce((a, l) => (size(l) < size(a) ? l : a)), big = ls.reduce((a, l) => (size(l) > size(a) ? l : a));
    md += `| ${c} | ${worlds[ls[0].world]} | ${ls[0].n}-${ls[ls.length - 1].n} | ${small.w}x${small.h} to ${big.w}x${big.h} | ${range(ls.map((l) => new Set(l.rows.join('').replace(/\./g, '')).size))} | ${range(ls.map((l) => l.rows.join('').replace(/\./g, '').length))} | ${range(ls.map((l) => l.difficulty.baskets))} | ${range(ls.map((l) => l.difficulty.score))} |\n`;
  }
  for (let c = 1; c <= chapters; c++) {
    const ls = levels.filter((l) => l.chapter === c);
    if (!ls.length) continue;
    md += `\n## Chapter ${c} — ${worlds[ls[0].world]}\n\n| # | Picture | Grid | Blocks | Colours | Cushions | Lanes | Baskets | Target | Score | Band | Random wins | Careful wins | Par | Notes |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
    for (const l of ls) {
      const blocks = l.rows.join('').replace(/\./g, '').length;
      const colours = new Set(l.rows.join('').replace(/\./g, '')).size;
      const naps = l.lanes.flat().filter((b) => b[2]).length;
      const notes = [l.unique ? 'one order' : '', naps ? `${naps} sleepy` : '', l.offTarget ? 'off target' : ''].filter(Boolean).join(', ');
      md += `| ${l.n} | ${l.name} | ${l.w}x${l.h} | ${blocks} | ${colours} | ${l.slots} | ${l.lanes.length} | ${l.difficulty.baskets} | ${l.target} | ${l.difficulty.score} | ${l.difficulty.band} | ${Math.round(l.difficulty.pRandom * 100)}% | ${Math.round(l.difficulty.pGreedy * 100)}% | ${l.par} | ${notes} |\n`;
    }
  }
  fs.writeFileSync(REPORT, md);
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}

export function writeSheet(levels: { w: number; h: number; rows: string[] }[], file = SHEET, cols = 10, tile = 132): void {
  const W = cols * tile;
  const H = Math.ceil(levels.length / cols) * tile;
  const buf = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) buf.set([0xf4, 0xea, 0xd8], i * 3);
  const px = (x: number, y: number, c: number, k: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    buf[i] = Math.min(255, (c >> 16) * k);
    buf[i + 1] = Math.min(255, ((c >> 8) & 255) * k);
    buf[i + 2] = Math.min(255, (c & 255) * k);
  };
  levels.forEach((l, n) => {
    const ox = (n % cols) * tile;
    const oy = Math.floor(n / cols) * tile;
    const s = Math.max(2, Math.floor((tile - 12) / Math.max(l.w, l.h)));
    const x0 = ox + ((tile - l.w * s) >> 1);
    const y0 = oy + ((tile - l.h * s) >> 1);
    l.rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === '.') return;
        const c = FLAVOURS[LETTERS.indexOf(ch)].block;
        for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) px(x0 + x * s + i, y0 + y * s + j, c, i === 0 || j === 0 ? 1.12 : i === s - 1 || j === s - 1 ? 0.8 : 1);
      }),
    );
  });
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) buf.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

function writeLevels(levels: LevelFile[]): void {
  // one level per line group, rows and lanes kept on single lines so a diff stays readable
  const body = levels.map((l) => {
    const { rows, lanes, golden, solution, ...rest } = l;
    const head = JSON.stringify(rest).slice(1, -1);
    return `  {${head},\n   "rows":${JSON.stringify(rows)},\n   "lanes":${JSON.stringify(lanes)},\n   "solution":${JSON.stringify(solution)},\n   "golden":${JSON.stringify(golden)}}`;
  });
  fs.writeFileSync(OUT, `[\n${body.join(',\n')}\n]\n`);
}

// ---- command line -----------------------------------------------------------------------------

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const flag = (name: string) => args.includes(name);
  const value = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

  if (flag('--check')) {
    const bad = checkLevels();
    for (const b of bad) console.error(b);
    console.log(bad.length ? `${bad.length} problem(s)` : `all ${CAMPAIGN.length} levels pass the gates`);
    process.exit(bad.length ? 1 : 0);
  }

  // worker: build the listed ids and print one JSON line each
  if (flag('--child')) {
    for (const id of value('--child')!.split(',')) {
      const d = CAMPAIGN.find((p) => p.id === id)!;
      try {
        process.stdout.write(JSON.stringify(build(d)) + '\n');
      } catch (e) {
        process.stdout.write(JSON.stringify({ id, error: String((e as Error).message) }) + '\n');
      }
    }
    return;
  }

  let bad = 0;
  for (const d of CAMPAIGN) for (const e of checkPicture(d)) { console.error(`${d.id}: ${e}`); bad++; }
  if (bad) process.exit(1);

  const old = new Map<string, LevelFile>(fs.existsSync(OUT) ? (JSON.parse(fs.readFileSync(OUT, 'utf8')) as LevelFile[]).map((l) => [l.id, l]) : []);
  const only = value('--only');
  // --band: rebuild the levels whose measured band differs from their target's band
  const offBand = (id: string) => {
    const l = old.get(id);
    return !!l && !l.unique && bandOf(l.difficulty.score) !== bandOf(l.target);
  };
  const todo = CAMPAIGN.filter((d) => (only ? d.id.startsWith(only) : flag('--band') ? offBand(d.id) : flag('--all') || old.get(d.id)?.src !== srcOf(d)));
  console.log(`${todo.length} of ${CAMPAIGN.length} levels to build`);

  const jobs = Math.max(1, Math.min(Number(value('--jobs') ?? 4), todo.length));
  const queues: string[][] = Array.from({ length: jobs }, () => []);
  // big pictures first, dealt round-robin, so the workers finish together
  [...todo].sort((a, b) => b.rows.join('').length - a.rows.join('').length).forEach((d, i) => queues[i % jobs].push(d.id));
  const t0 = Date.now();
  let failed = 0;
  await Promise.all(
    queues.filter((q) => q.length).map(
      (q) =>
        new Promise<void>((resolve) => {
          const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--child', q.join(','), ...(DAILY ? ['--daily'] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
          let pending = '';
          child.stdout.on('data', (b: Buffer) => {
            pending += b.toString();
            let nl: number;
            while ((nl = pending.indexOf('\n')) >= 0) {
              const r = JSON.parse(pending.slice(0, nl));
              pending = pending.slice(nl + 1);
              if (r.error) {
                failed++;
                console.error(`FAILED ${r.error}`);
              } else {
                old.set(r.id, r);
                const d = r.difficulty as Difficulty;
                console.log(`${r.id} ${String(r.name).padEnd(24)} target ${String(r.target).padStart(3)} score ${String(d.score).padStart(3)} ${d.band.padEnd(7)} baskets ${d.baskets} par ${r.par}${r.unique ? ' ONE ORDER' : ''}${r.offTarget ? ' (off target)' : ''}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
              }
            }
          });
          child.on('close', () => resolve());
        }),
    ),
  );

  const levels = CAMPAIGN.map((d) => old.get(d.id)).filter((l): l is LevelFile => !!l);
  writeLevels(levels);
  if (DAILY) writeSheet(levels, path.join(ROOT, 'docs/img/daily_sheet.png'), 10, 110);
  else {
    writeReport(levels);
    writeSheet(levels, SHEET, 20, 110);
  }
  console.log(`wrote ${levels.length} levels in ${((Date.now() - t0) / 1000).toFixed(0)} s${failed ? `, ${failed} FAILED` : ''}`);
  if (failed || levels.length !== CAMPAIGN.length) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
