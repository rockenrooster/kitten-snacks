/** All levels as thumbnails with their measured difficulty. Click one to open it in the beauty shot. */
import levelsJson from '../assets/levels/levels.json';
import { FLAVOURS, LETTERS, hex } from '../assets/palette.ts';
import type { LabContext, LabView } from './main.ts';

interface L { id: string; name: string; world: number; w: number; h: number; rows: string[]; slots: number; lanes: unknown[]; target: number; unique: boolean; difficulty: { score: number; band: string; baskets: number } }

export function mount(ctx: LabContext): LabView {
  ctx.canvas.style.display = 'none';
  const el = document.createElement('div');
  el.style.cssText = 'position:absolute;inset:0;overflow:auto;background:#f4ead8;color:#5b3a2e;padding:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;align-content:start';
  // all 500 would be slow to lay out on a phone: one chapter at a time, chapter=1..25 (default all on a wide screen)
  const chapter = Number(ctx.params.get('chapter') ?? 0);
  (levelsJson as unknown as L[]).filter((_l, i) => !chapter || Math.floor(i / 20) + 1 === chapter).forEach((l) => {
    const n = Number(l.id.slice(1)) - 1;
    const a = document.createElement('a');
    a.href = `?view=beauty&level=${l.id}&world=${l.world}`;
    a.style.cssText = 'text-decoration:none;color:inherit;background:#fffdf8;border-radius:12px;padding:6px;text-align:center;font:700 11px/1.25 system-ui;box-shadow:0 2px 0 #e7d3b3';
    const cv = document.createElement('canvas');
    const s = Math.floor(88 / Math.max(l.w, l.h));
    cv.width = l.w * s;
    cv.height = l.h * s;
    const g = cv.getContext('2d')!;
    l.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = hex(FLAVOURS[LETTERS.indexOf(ch)].block); g.fillRect(x * s, y * s, s, s); } }));
    a.append(cv, document.createElement('br'), `${n + 1}. ${l.name}`, document.createElement('br'), `${l.w}x${l.h} · ${l.difficulty.baskets} baskets · ${l.slots} cushions`, document.createElement('br'), `${l.difficulty.band} ${l.difficulty.score}${l.unique ? ' · one order' : ''}`);
    el.append(a);
  });
  document.getElementById('stage')!.append(el);
  return { update() {} };
}
