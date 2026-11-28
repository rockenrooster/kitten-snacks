// The Playroom played headless with the game's own sizes (kh 0.75 on the 0.275 grid): how long each tray snack takes
// to finish for a few kitten counts, and what the kittens are doing when blocks are left.
// node tools/room_probe.ts [kittens=12] [seconds=180] [seeds=3]
import fs from 'node:fs';
import { Room } from '../src/game/playroom.ts';

const L = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));
const levels: { name: string; rows: string[]; materials: Record<string, string> }[] = Array.isArray(L) ? L : L.levels;
const SNACKS = ['Jam heart cookie', 'Pink donut', 'Cupcake', 'Chocolate chip cookie', 'Strawberry', 'Cherries', 'Cream puff', 'Kitten cookie', 'Birthday cake'];
const n = Number(process.argv[2] ?? 12);
const limit = Number(process.argv[3] ?? 180);
const seeds = Number(process.argv[4] ?? 3);

for (const name of SNACKS) {
  const lv = levels.find((l) => l.name === name)!;
  const out: string[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed });
    r.setCount(n, true);
    for (let i = 0; i < 180; i++) r.update(1 / 60);
    r.dropSnack(lv.rows, lv.materials, 0, -2);
    const total = r.grid.filter(Boolean).length;
    let t = 0;
    let lastLeft = total;
    let lastEat = 0;
    let tail = -1;
    while (r.snacks.size && t < limit) {
      r.update(1 / 60);
      r.events.length = 0;
      t += 1 / 60;
      const left = r.grid.filter(Boolean).length;
      if (tail < 0 && left <= Math.max(3, total * 0.05)) tail = t;
      if (left !== lastLeft) {
        lastLeft = left;
        lastEat = t;
      }
    }
    if (!r.snacks.size) out.push(`${t.toFixed(0)}s (last 5%: ${(t - tail).toFixed(1)}s)`);
    else {
      const acts: Record<string, number> = {};
      for (const p of r.kittens) acts[p.act] = (acts[p.act] ?? 0) + 1;
      out.push(`STUCK ${lastLeft}/${total} left (last bite ${lastEat.toFixed(0)}s) ${JSON.stringify(acts)}`);
    }
  }
  console.log(name.padEnd(22), out.join(' | '));
}
