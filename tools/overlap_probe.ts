// The Playroom's collisions through the scripted session of tools/anim_probe.ts (a snack, the yarn, pets, the wind-up
// mouse, a basket, a milk bowl, bubbles, dress-up, treats, a nap, the count up and down), at the game's own sizes: per
// stretch of the session, how many pairs of kittens on the table overlap a frame (closer than half a kitten: squished
// together; closer than 0.3 of one: head-on, one through the other), and frames a kitten stands in food or in a bowl
// or a basket's rim. Kittens in the air (a hop) and in a basket are left out; cuddling and bonking pairs too; the nap
// pile is counted on its own line (they may squish there, never head-on). Nose to nose (owner, 2026-12-06: kittens
// "get into very close face to face positions (clipping into each other slightly) and it kind of looks like they are
// making out"): two kittens facing each other (each within 60 degrees) whose heads overlap (the heads' middles, 0.14 of
// a kitten in front of it, closer than 0.62 of one: the big bean heads meet at 0.68), cuddling and bonking pairs too;
// lingering: the frames of a pair nose to nose for more than a quarter of a second running (what reads as a kiss).
// node tools/overlap_probe.ts [kittens=16] [seeds=3]   (ROOM=<path to a playroom.ts> to measure another version;
// DETAIL=<stretch> lists the acts that meet head-on there, with NOSE=1 the ones that meet nose to nose)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const mod = await import(process.env.ROOM ? pathToFileURL(process.env.ROOM).href : '../src/game/playroom.ts');
const { Room, BOWL_R, BASKET_R } = mod;
const L = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));
const levels: { name: string; rows: string[]; materials: Record<string, string> }[] = Array.isArray(L) ? L : L.levels;
const food = (name: string) => levels.find((l) => l.name === name)!;
const n = Number(process.argv[2] ?? 16);
const seeds = Number(process.argv[3] ?? 3);
const KH = 0.75;

type Row = { frames: number; squish: number; headOn: number; worst: number; food: number; rim: number; pile: number; nose: number; linger: number };
const phases: [string, number][] = [['play', 3], ['snack', 20], ['toys', 45], ['basket+bowl', 60], ['bubbles+dress+treats', 80], ['nap', 95], ['wake', 100], ['count', 120]];
const rows = new Map<string, Row>(phases.map(([k]) => [k, { frames: 0, squish: 0, headOn: 0, worst: 0, food: 0, rim: 0, pile: 0, nose: 0, linger: 0 }]));
const HEAD = 0.14 * KH;
const NOSE = 0.62 * KH;
const detail = new Map<string, number>();
const AIR = new Set(['hopoff', 'naphop', 'hopin', 'hopout', 'inbasket', 'held', 'drop', 'leave', 'enter']);

for (let seed = 1; seed <= seeds; seed++) {
  const r = new Room({ cz: -2, cell: 0.275, kh: KH, cap: 300, seed });
  r.setCount(n, true);
  // how many frames running each pair has been nose to nose (a pass at a run is a few; past a quarter of a second it
  // reads as a kiss: lingering)
  const streak = new Map<number, number>();
  const seen = new Set<number>();
  const script: [number, () => void][] = [
    [3, () => r.dropSnack(food('Pink donut').rows, food('Pink donut').materials, 0, -2)],
    [20, () => { r.rollBall(1, -1); r.rollBall(3, 0); }],
    [25, () => { for (const p of r.kittens.slice(0, 4)) r.pet(p); }],
    [35, () => r.rollBall(-1, 0, 1)],
    [45, () => r.toggleBasket(2.5, 1.2)],
    [50, () => r.toggleBowl(-2.5, 1)],
    [60, () => { r.blowBubbles(-1, -1); r.blowBubbles(1, -0.5); }],
    [62, () => { r.kittens.slice(0, 6).forEach((p: { id: number }, i: number) => r.dress(p, 1 + i, i % 6)); }],
    [70, () => r.scatterTreats(0, -1)],
    [80, () => r.nap(true)],
    [95, () => r.nap(false)],
    [100, () => r.setCount(n + 8)],
    [110, () => r.setCount(n)],
  ];
  for (let i = 0; i < 120 * 60; i++) {
    const t = i / 60;
    for (const [at, f] of script) if (Math.abs(at - t) < 1e-6) f();
    r.update(1 / 60);
    r.events.length = 0;
    const row = rows.get(phases.find(([, end]) => t < end)![0])!;
    row.frames++;
    const ks = r.kittens.filter((p: { gone: boolean; act: string }) => !p.gone && !AIR.has(p.act));
    let here = 0;
    seen.clear();
    for (let a = 0; a < ks.length; a++) {
      const p = ks[a];
      const c = r.cellAt(p.x, p.z);
      if (c >= 0 && r.grid[c] && r.grid[c] !== '#') row.food++;
      for (const w of r.bowls) if (Math.hypot(p.x - w.x, p.z - w.z) < BOWL_R) row.rim++;
      for (const b of r.baskets) if (Math.hypot(p.x - b.x, p.z - b.z) < BASKET_R) row.rim++;
      for (let b = a + 1; b < ks.length; b++) {
        const q = ks[b];
        const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (d < 1.2 * KH && !(p.act === 'nap' && q.act === 'nap')) {
          const ux = (q.x - p.x) / (d || 1);
          const uz = (q.z - p.z) / (d || 1);
          const fp = Math.sin(p.yaw) * ux + Math.cos(p.yaw) * uz;
          const fq = -(Math.sin(q.yaw) * ux + Math.cos(q.yaw) * uz);
          const h = Math.hypot(q.x + Math.sin(q.yaw) * HEAD - p.x - Math.sin(p.yaw) * HEAD, q.z + Math.cos(q.yaw) * HEAD - p.z - Math.cos(p.yaw) * HEAD);
          if (fp > 0.5 && fq > 0.5 && h < NOSE) {
            row.nose++;
            const key = Math.min(p.id, q.id) * 4096 + Math.max(p.id, q.id);
            const k = (streak.get(key) ?? 0) + 1;
            streak.set(key, k);
            seen.add(key);
            if (k > 15) row.linger++;
            if (process.env.NOSE && process.env.DETAIL && t < phases.find(([k]) => k === process.env.DETAIL)![1] && t >= (phases[phases.findIndex(([k]) => k === process.env.DETAIL) - 1]?.[1] ?? 0)) {
              const key = [p.act + '/' + p.clip, q.act + '/' + q.clip].sort().join(' + ');
              detail.set(key, (detail.get(key) ?? 0) + 1);
            }
          }
        }
        if (p.partner === q.id || q.partner === p.id) continue;
        if (d >= 0.5 * KH) continue;
        if (p.act === 'nap' && q.act === 'nap') {
          if (d < 0.3 * KH) row.pile++;
          continue;
        }
        row.squish++;
        here++;
        if (d < 0.3 * KH) {
          row.headOn++;
          // DETAIL=<stretch>: which acts meet head-on there
          if (!process.env.NOSE && process.env.DETAIL && t < phases.find(([k]) => k === process.env.DETAIL)![1] && t >= (phases[phases.findIndex(([k]) => k === process.env.DETAIL) - 1]?.[1] ?? 0)) {
            const key = [p.act + "/" + p.clip, q.act + "/" + q.clip].sort().join(" + ");
            detail.set(key, (detail.get(key) ?? 0) + 1);
          }
        }
      }
    }
    row.worst = Math.max(row.worst, here);
    for (const key of streak.keys()) if (!seen.has(key)) streak.delete(key);
  }
}
console.log(`${n} kittens, ${seeds} seeds${process.env.ROOM ? `, ${process.env.ROOM}` : ''}`);
console.log('stretch                 squished/frame  head-on/frame  worst frame  in food  in a rim  head-on in the pile  nose to nose/frame  lingering');
for (const [k, v] of rows) {
  const f = Math.max(1, v.frames);
  console.log(`${k.padEnd(22)}  ${(v.squish / f).toFixed(2).padStart(14)}  ${(v.headOn / f).toFixed(3).padStart(13)}  ${String(v.worst).padStart(11)}  ${String(v.food).padStart(7)}  ${String(v.rim).padStart(8)}  ${String(v.pile).padStart(19)}  ${(v.nose / f).toFixed(3).padStart(18)}  ${(v.linger / f).toFixed(3).padStart(9)}`);
}
if (process.env.DETAIL) for (const [k, v] of [...detail].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(String(v).padStart(6), k);
