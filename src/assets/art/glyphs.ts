/**
 * Code-drawn glyphs (art bible sections 2 and 11): the ten "Crumb digits", the twelve colour
 * symbols and a few marks. Paths are SVG path data, so the same strings draw into the WebGL atlas
 * (canvas Path2D) and into DOM icons (inline SVG).
 */
import * as THREE from 'three';
import type { SymbolName } from '../palette.ts';

/** Stroked centre lines in a 100 x 140 box. Draw with a round 22-unit stroke. */
export const DIGIT_PATHS: string[] = [
  'M50 18 C24 18 18 44 18 70 C18 96 24 122 50 122 C76 122 82 96 82 70 C82 44 76 18 50 18 Z',
  'M30 42 L54 18 L54 122 M30 122 L78 122',
  'M20 46 C20 8 80 8 80 46 C80 68 50 86 20 122 L82 122',
  'M22 30 C34 12 78 14 78 42 C78 60 62 68 44 68 C64 68 82 76 82 96 C82 126 34 130 20 108',
  'M66 122 L66 18 L18 92 L86 92',
  'M76 18 L32 18 L24 66 C40 54 82 56 82 90 C82 126 36 130 20 108',
  'M72 22 C40 18 20 50 20 86 C20 110 34 122 50 122 C68 122 80 108 80 92 C80 74 66 62 50 62 C34 62 22 74 20 88',
  'M18 18 L82 18 L44 122',
  'M50 66 C30 66 24 54 24 42 C24 28 34 18 50 18 C66 18 76 28 76 42 C76 54 70 66 50 66 C28 66 18 80 18 94 C18 110 30 122 50 122 C70 122 82 110 82 94 C82 80 72 66 50 66 Z',
  'M80 52 C78 66 66 78 50 78 C34 78 20 66 20 48 C20 32 32 18 50 18 C68 18 80 32 80 54 C80 90 60 122 28 118',
];

const poly = (n: number, r: number, rot = -Math.PI / 2, inner = 0): string => {
  const pts: string[] = [];
  const m = inner ? n * 2 : n;
  for (let i = 0; i < m; i++) {
    const a = rot + (i / m) * Math.PI * 2;
    const rr = inner && i % 2 ? inner : r;
    pts.push(`${(50 + rr * Math.cos(a)).toFixed(1)} ${(50 + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
};
const circle = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;

/** Filled shapes in a 100 x 100 box. `ring` uses the even-odd rule. */
export const SYMBOL_PATHS: Record<SymbolName, string> = {
  heart: 'M50 88 C8 58 12 20 35 20 C44 20 50 28 50 36 C50 28 56 20 65 20 C88 20 92 58 50 88 Z',
  ring: `${circle(50, 50, 38)} ${circle(50, 50, 18)}`,
  star: poly(5, 42, -Math.PI / 2, 19),
  leaf: 'M16 84 C14 42 44 14 86 16 C88 58 60 88 16 84 Z',
  diamond: 'M50 8 L88 50 L50 92 L12 50 Z',
  drop: 'M50 8 C66 34 82 50 82 64 C82 82 68 92 50 92 C32 92 18 82 18 64 C18 50 34 34 50 8 Z',
  triangle: 'M50 12 L90 84 L10 84 Z',
  flower: [0, 1, 2, 3, 4].map((i) => circle(50 + 24 * Math.cos((i / 5) * 6.2832 - 1.5708), 50 + 24 * Math.sin((i / 5) * 6.2832 - 1.5708), 17)).join(' ') + ' ' + circle(50, 50, 13),
  square: 'M24 16 L76 16 Q84 16 84 24 L84 76 Q84 84 76 84 L24 84 Q16 84 16 76 L16 24 Q16 16 24 16 Z',
  moon: 'M64 10 A42 42 0 1 0 90 62 A32 32 0 1 1 64 10 Z',
  plus: 'M38 12 L62 12 L62 38 L88 38 L88 62 L62 62 L62 88 L38 88 L38 62 L12 62 L12 38 L38 38 Z',
  hexagon: poly(6, 42, 0),
};
export const SYMBOL_ORDER: SymbolName[] = ['heart', 'ring', 'star', 'leaf', 'diamond', 'drop', 'triangle', 'flower', 'square', 'moon', 'plus', 'hexagon'];

/** Extra marks (100 x 100, stroked with a round 14-unit line unless noted). */
export const MARK_PATHS = {
  tick: 'M18 54 L42 76 L84 26',
  hourglass: 'M26 14 L74 14 L50 50 L74 86 L26 86 L50 50 Z',
  cross: 'M24 24 L76 76 M76 24 L24 76',
  paw: `${circle(50, 62, 20)} ${circle(22, 40, 10)} ${circle(40, 22, 10)} ${circle(60, 22, 10)} ${circle(78, 40, 10)}`,
  /** filled: a quaver */
  note: `${circle(34, 74, 16)} M44 74 L44 18 L80 28 L80 44 L52 36 L52 74 Z`,
  /** stroked: the Z of a sleeping kitten */
  zed: 'M26 24 L74 24 L26 76 L74 76',
};

/** Atlas layout: 8 x 4 cells. */
export const ATLAS = { cols: 8, rows: 4, cell: 96 };
export const atlasCell = {
  digit: (d: number) => d,
  tick: 10,
  hourglass: 11,
  cross: 12,
  paw: 13,
  note: 14,
  zed: 15,
  /** colour id 1..12 */
  symbol: (id: number) => 16 + id - 1,
};

let cached: THREE.CanvasTexture | null = null;

/** White glyphs with a soft dark edge on transparent. Browser only (uses a canvas). */
export function glyphAtlas(): THREE.CanvasTexture {
  if (cached) return cached;
  const { cols, rows, cell } = ATLAS;
  const cv = document.createElement('canvas');
  cv.width = cols * cell;
  cv.height = rows * cell;
  const g = cv.getContext('2d')!;
  g.lineJoin = g.lineCap = 'round';
  const at = (i: number, boxW: number, boxH: number, pad: number) => {
    const s = (cell - pad * 2) / Math.max(boxW, boxH);
    g.setTransform(s, 0, 0, s, (i % cols) * cell + (cell - boxW * s) / 2, Math.floor(i / cols) * cell + (cell - boxH * s) / 2);
  };
  const stroked = (i: number, d: string, w: number, h: number, lw: number) => {
    at(i, w, h, 10);
    const p = new Path2D(d);
    g.strokeStyle = 'rgba(60,30,20,0.55)';
    g.lineWidth = lw + 12;
    g.stroke(p);
    g.strokeStyle = '#fff';
    g.lineWidth = lw;
    g.stroke(p);
  };
  const filled = (i: number, d: string) => {
    at(i, 100, 100, 12);
    const p = new Path2D(d);
    g.strokeStyle = 'rgba(60,30,20,0.5)';
    g.lineWidth = 10;
    g.stroke(p);
    g.fillStyle = '#fff';
    g.fill(p, 'evenodd');
  };
  DIGIT_PATHS.forEach((d, i) => stroked(atlasCell.digit(i), d, 100, 140, 22));
  stroked(atlasCell.tick, MARK_PATHS.tick, 100, 100, 18);
  filled(atlasCell.hourglass, MARK_PATHS.hourglass);
  stroked(atlasCell.cross, MARK_PATHS.cross, 100, 100, 18);
  filled(atlasCell.paw, MARK_PATHS.paw);
  filled(atlasCell.note, MARK_PATHS.note);
  stroked(atlasCell.zed, MARK_PATHS.zed, 100, 100, 16);
  SYMBOL_ORDER.forEach((name, i) => filled(atlasCell.symbol(i + 1), SYMBOL_PATHS[name]));
  g.setTransform(1, 0, 0, 1, 0, 0);
  cached = new THREE.CanvasTexture(cv);
  cached.colorSpace = THREE.NoColorSpace;
  cached.flipY = false;
  cached.minFilter = THREE.LinearMipmapLinearFilter;
  cached.magFilter = THREE.LinearFilter;
  cached.generateMipmaps = true;
  cached.anisotropy = 4;
  return cached;
}

/** Inline SVG for a symbol, for DOM use. */
export function symbolSvg(name: SymbolName, fill = '#fff', size = 24): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><path d="${SYMBOL_PATHS[name]}" fill="${fill}" fill-rule="evenodd"/></svg>`;
}

/** Inline SVG for a whole number in Crumb digits. */
export function numberSvg(n: number, color = '#5B3A2E', height = 28): string {
  const s = String(Math.max(0, Math.floor(n)));
  const paths = [...s].map((ch, i) => `<path transform="translate(${i * 92} 0)" d="${DIGIT_PATHS[Number(ch)]}"/>`).join('');
  const w = s.length * 92 + 8;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 140" height="${height}" width="${(height * w) / 140}" fill="none" stroke="${color}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}
