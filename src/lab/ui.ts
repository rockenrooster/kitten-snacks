/** The interface kit: every button colour and state, the booster bar, toggles, a card, digits, symbols, icons. */
import { numberSvg, SYMBOL_ORDER, symbolSvg } from '../assets/art/glyphs.ts';
import { FLAVOURS, hex } from '../assets/palette.ts';
import { ICONS, type IconName, icon } from '../assets/ui/icons.ts';
import type { LabContext, LabView } from './main.ts';

export function mount(ctx: LabContext): LabView {
  ctx.canvas.style.display = 'none';
  const el = document.createElement('div');
  el.className = 'ck';
  el.style.cssText = 'position:absolute;inset:0;overflow:auto;background:linear-gradient(180deg,#ffe9f2,#fff7ea 40%,#e8f7ff);padding:16px;display:flex;flex-direction:column;gap:18px;align-items:center';
  const colours = ['', 'mint', 'butter', 'sky', 'grape', 'coral', 'cream'];
  const row = (html: string) => `<div style="display:flex;flex-wrap:wrap;gap:14px;justify-content:center;align-items:center;max-width:560px">${html}</div>`;
  el.innerHTML = [
    row(`<button class="ck-btn big">${icon('play')} Play</button>`),
    row(colours.map((c, i) => `<button class="ck-btn round ${c}">${icon((['retry', 'home', 'next', 'settings', 'music', 'sound', 'album'] as IconName[])[i])}</button>`).join('')),
    row(`<button class="ck-btn is-pressed">pressed</button><button class="ck-btn mint" disabled>disabled</button><button class="ck-btn butter is-breathing">${icon('retry')} again</button>`),
    `<div class="ck-bar" style="width:100%;max-width:420px;box-sizing:border-box">
       <button class="ck-btn round cream small">${icon('pause')}</button>
       <button class="ck-btn round grape">${icon('yarn')}<span class="ck-count">2</span></button>
       <button class="ck-btn round mint">${icon('cushion')}<span class="ck-count">1</span></button>
       <button class="ck-btn round butter">${icon('whistle')}<span class="ck-count">0</span></button>
       <button class="ck-btn round cream small">${icon('speed')}</button>
     </div>`,
    `<div class="ck-card" style="width:min(86%,360px);text-align:center">
       <div class="ck-stars">${icon('star')}${icon('star')}${icon('star')}</div>
       <div style="margin:10px 0;display:flex;gap:10px;justify-content:center;align-items:center"><span class="ck-pill">${icon('jar')} ${numberSvg(4, '#5B3A2E', 20)}</span><span class="ck-pill">${icon('heart')} ${numberSvg(100, '#E85C96', 20)}</span></div>
       <div style="display:flex;gap:12px;justify-content:center;align-items:center;margin:12px 0"><button class="ck-toggle" role="switch" aria-checked="true"></button><button class="ck-toggle" role="switch" aria-checked="false"></button><input class="ck-slider" type="range" style="--v:70%;max-width:120px" value="70" /></div>
       <button class="ck-btn big mint">${icon('next')}</button>
     </div>`,
    row(FLAVOURS.slice(1).map((f) => `<span class="ck-badge" style="--c:${hex(f.block)}" title="${f.name}">${symbolSvg(SYMBOL_ORDER[f.id - 1], hex(f.block), 22)}</span>`).join('')),
    row([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => numberSvg(d, '#5B3A2E', 34)).join('') + numberSvg(1234567890, '#E85C96', 22)),
    row((Object.keys(ICONS) as IconName[]).map((k) => `<span title="${k}" style="color:#5B3A2E">${icon(k, 30)}</span>`).join('')),
  ].join('');
  document.getElementById('stage')!.append(el);
  const stars = el.querySelectorAll('.ck-stars svg');
  stars[0]?.classList.add('is-on');
  stars[1]?.classList.add('is-on');
  el.querySelectorAll<HTMLElement>('.ck-toggle').forEach((t) => (t.onclick = () => t.setAttribute('aria-checked', String(t.getAttribute('aria-checked') !== 'true'))));
  return { update() {} };
}
