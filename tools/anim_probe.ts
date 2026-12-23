// The Playroom played headless with the game's own sizes through a scripted session (a snack, the yarn, pets, the
// wind-up mouse, a basket, a milk bowl, bubbles, dress-up, treats, a nap, the count up and down), looking for motion
// that would pop on screen: a turn of more than 0.3 rad in one frame, a jump of more than 0.15 along the table or 0.08
// up or down in one frame, and clip changes that do not cross-fade (or a loop restarted mid-way).
// node tools/anim_probe.ts [kittens=16] [seeds=3]
import fs from 'node:fs';
import { stanceOf } from '../src/assets/art/kittenClips.ts';
import { BALL_MOUSE, Room } from '../src/game/playroom.ts';

const L = JSON.parse(fs.readFileSync(new URL('../src/assets/levels/levels.json', import.meta.url), 'utf8'));
const levels: { name: string; rows: string[]; materials: Record<string, string> }[] = Array.isArray(L) ? L : L.levels;
const food = (name: string) => levels.find((l) => l.name === name)!;
const n = Number(process.argv[2] ?? 16);
const seeds = Number(process.argv[3] ?? 3);
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

const tally = new Map<string, number>();
/** clips between two poses played, and the changes of stance that went without one (kittenClips.ts STANCE) */
const vias = new Map<string, number>();
const joins = new Map<string, number>();
const stances = new Map<number, string>();
const q0 = (id: number) => stances.get(id);
const add = (k: string) => tally.set(k, (tally.get(k) ?? 0) + 1);
let frames = 0;
let switches = 0;

for (let seed = 1; seed <= seeds; seed++) {
  const r = new Room({ cz: -2, cell: 0.275, kh: 0.75, cap: 300, seed });
  r.setCount(n, true);
  const script: [number, () => void][] = [
    [3, () => r.dropSnack(food('Pink donut').rows, food('Pink donut').materials, 0, -2)],
    [20, () => { r.rollBall(1, -1); r.rollBall(3, 0); }],
    [25, () => { for (const p of r.kittens.slice(0, 4)) r.pet(p); }],
    [35, () => r.rollBall(-1, 0, BALL_MOUSE)],
    [45, () => r.toggleBasket(2.5, 1.2)],
    [50, () => r.toggleBowl(-2.5, 1)],
    [60, () => { r.blowBubbles(-1, -1); r.blowBubbles(1, -0.5); }],
    [62, () => { r.kittens.slice(0, 6).forEach((p, i) => r.dress(p, 1 + i, i % 6)); }],
    [70, () => r.scatterTreats(0, -1)],
    [80, () => r.nap(true)],
    [95, () => r.nap(false)],
    [100, () => r.setCount(n + 8)],
    [110, () => r.setCount(n)],
  ];
  const last = new Map<number, { x: number; z: number; y: number; yaw: number; clip: string; clipAt: number }>();
  for (let i = 0; i < 120 * 60; i++) {
    const t = i / 60;
    for (const [at, f] of script) if (Math.abs(at - t) < 1e-6) f();
    r.update(1 / 60);
    r.events.length = 0;
    frames++;
    for (const p of r.kittens) {
      const q = last.get(p.id);
      // (what is on screen: the clip between two poses while one plays)
      const now = { x: p.x, z: p.z, y: p.y, yaw: p.yaw, clip: p.via || p.clip, clipAt: p.via ? p.viaAt : p.clipAt };
      if (p.via && p.viaAt === r.time) vias.set(p.via, (vias.get(p.via) ?? 0) + 1);
      const s = stanceOf(now.clip);
      if (q0(p.id) && s !== q0(p.id) && !p.via && now.clip !== last.get(p.id)?.clip) joins.set(`${q0(p.id)} > ${s}`, (joins.get(`${q0(p.id)} > ${s}`) ?? 0) + 1);
      stances.set(p.id, s);
      last.set(p.id, now);
      if (!q) continue;
      const ctx = `${p.act}/${now.clip}`;
      if (Math.abs(turn(q.yaw, p.yaw)) > 0.3) add(`turn  ${ctx}`);
      if (Math.hypot(p.x - q.x, p.z - q.z) > 0.15) add(`jump  ${ctx} at ${t.toFixed(0)}s (${Math.hypot(p.x - q.x, p.z - q.z).toFixed(2)})`);
      if (Math.abs(p.y - q.y) > 0.08) add(`lift  ${ctx} at ${t.toFixed(0)}s (${(p.y - q.y).toFixed(2)})`);
      // faded: the change began a cross-fade this frame (or between frames, from a touch)
      const faded = r.time - (p as unknown as { fadeAt?: number }).fadeAt! < 1 / 60 + 1e-6;
      if (now.clip !== q.clip) {
        switches++;
        if (!faded) add(`pop   ${q.clip} -> ${now.clip}`);
      } else if (now.clipAt !== q.clipAt && !faded) add(`reset ${now.clip}`);
    }
  }
}
const rows = [...tally.entries()].sort((a, b) => b[1] - a[1]);
console.log(`${n} kittens, ${seeds} seeds, ${frames} frames, ${switches} clip changes`);
const list = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ');
console.log(`between two poses: ${list(vias)}`);
console.log(`cross-faded only: ${list(joins)}`);
for (const [k, v] of rows.slice(0, 40)) console.log(`${String(v).padStart(6)}  ${k}`);
if (!rows.length) console.log('nothing pops');
