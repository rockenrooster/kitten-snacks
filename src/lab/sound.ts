/**
 * Soundboard: every baked sound on a button, and each world's music with its four stems.
 * Nothing plays until a button is clicked (PC test runs stay silent).
 */
import { MUSIC, SOUNDS, STREAK_SCALE } from '../assets/audio/manifest.ts';
import type { LabContext, LabView } from './main.ts';

export function mount(ctx: LabContext): LabView {
  ctx.canvas.style.display = 'none';
  const el = document.createElement('div');
  el.className = 'ck';
  el.style.cssText = 'position:absolute;inset:0;overflow:auto;background:#fff7ea;padding:12px;display:flex;flex-direction:column;gap:10px;font-size:13px';
  document.getElementById('stage')!.append(el);

  let ac: AudioContext | null = null;
  const cache = new Map<string, Promise<AudioBuffer>>();
  const audio = () => (ac ??= new AudioContext({ latencyHint: 'interactive' }));
  const load = (file: string) => {
    if (!cache.has(file)) cache.set(file, fetch(`audio/${file}`).then((r) => r.arrayBuffer()).then((b) => audio().decodeAudioData(b)));
    return cache.get(file)!;
  };
  let shift = MUSIC[ctx.world - 1].shift;
  let step = 0;
  const play = async (file: string, semis = 0, loop = false) => {
    const src = audio().createBufferSource();
    src.buffer = await load(file);
    src.playbackRate.value = 2 ** (semis / 12);
    src.loop = loop;
    src.connect(audio().destination);
    src.start();
    if (loop) setTimeout(() => src.stop(), 6000);
  };

  const section = (title: string) => {
    const h = document.createElement('div');
    h.style.cssText = 'font-weight:900;margin-top:6px';
    h.textContent = title;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px';
    el.append(h, row);
    return row;
  };
  const button = (label: string, cls: string, fn: () => void) => {
    const b = document.createElement('button');
    b.className = `ck-btn small ${cls}`;
    b.style.fontSize = '12px';
    b.textContent = label;
    b.onclick = fn;
    return b;
  };

  const keyRow = section('Key of the pitched effects (follows the world)');
  MUSIC.forEach((m) => keyRow.append(button(`W${m.world} ${m.key}`, 'cream', () => { shift = m.shift; })));

  const groups: [string, (id: string) => boolean, string][] = [
    ['Eating', (id) => id.startsWith('sfx.eat') || id === 'sfx.nom' || id === 'sfx.munch.bed' || id === 'sfx.pop', 'butter'],
    ['Kitten and Mama voices', (id) => id.startsWith('vox.'), ''],
    ['Game', (id) => id.startsWith('sfx.') && !id.startsWith('sfx.eat') && id !== 'sfx.nom' && id !== 'sfx.munch.bed' && id !== 'sfx.pop', 'mint'],
    ['Interface', (id) => id.startsWith('ui.'), 'sky'],
  ];
  for (const [title, test, cls] of groups) {
    const row = section(title);
    for (const s of SOUNDS.filter((x) => test(x.id))) {
      let n = 0;
      row.append(button(`${s.id.replace(/^(sfx|vox|ui)\./, '')}${s.files.length > 1 ? ` x${s.files.length}` : ''}`, cls, () => {
        const file = s.files[n++ % s.files.length];
        // pitched sounds follow the key; the pop also climbs the streak scale
        const semis = s.root ? shift + (s.id === 'sfx.pop' || s.id === 'sfx.treat' ? STREAK_SCALE[step++ % STREAK_SCALE.length] : 0) : 0;
        void play(file, semis, !!s.loop);
      }));
    }
  }

  const musicRow = section('Music: tap a world, then switch stems on and off');
  let stop: (() => void) | null = null;
  for (const m of MUSIC) for (const part of m.parts) {
    musicRow.append(button(`W${m.world} ${part.id} ${m.key} ${m.bpm} bpm`, part.id === 'a' ? 'grape' : 'cream', async () => {
      stop?.();
      const a = audio();
      const names = ['bed', 'lead', 'counter', 'sparkle'] as const;
      const bufs = await Promise.all(names.map((k) => load(part.stems[k])));
      const t0 = a.currentTime + 0.1;
      const gains = bufs.map((b, i) => {
        const src = a.createBufferSource();
        const g = a.createGain();
        src.buffer = b;
        src.loop = true;
        g.gain.value = i < 2 ? 1 : 0;
        src.connect(g).connect(a.destination);
        src.start(t0);
        return { src, g };
      });
      stop = () => gains.forEach(({ src }) => src.stop());
      stemRow.replaceChildren(...names.map((k, i) => {
        const b = button(k, i < 2 ? 'mint' : 'cream', () => { const on = gains[i].g.gain.value < 0.5; gains[i].g.gain.linearRampToValueAtTime(on ? 1 : 0, a.currentTime + 0.4); b.className = `ck-btn small ${on ? 'mint' : 'cream'}`; });
        return b;
      }), button('stop', 'coral', () => { stop?.(); stop = null; }));
    }));
  }
  const stemRow = section('Stems');

  return { update() {}, dispose() { stop?.(); void ac?.close(); } };
}
