/**
 * Decorate a photo (docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 4): stickers and a frame. A tap on a sticker in the tray
 * picks it, a tap on the photo puts it there, a drag moves one, a tap on one takes it off again. Drawn on a canvas at
 * the photo's own size; saved by baking (the album keeps the photo as it was taken, to decorate again).
 */

export const STICKERS = ['heart', 'paw', 'star', 'fish', 'bow', 'crown', 'flower', 'sparkle'] as const;
/**
 * Stickers to earn (collection.ts: three a world for its set of pictures, one for a goal or a daily treat), drawn
 * after the eight: sticker kind STICKERS.length + i.
 */
export const EXTRAS = ['croissant', 'cupcake', 'donut', 'apple', 'cherries', 'daisy', 'teacup', 'umbrella', 'raindrop', 'lollipop', 'candy', 'moon', 'snowflake', 'mitten', 'cocoa'] as const;
export const KINDS = STICKERS.length + EXTRAS.length;
export const FRAMES = ['none', 'gingham', 'hearts', 'polaroid', 'snow', 'candy', 'gold'] as const;

/** A photo's decoration: its frame (an index into FRAMES), and stickers as [kind, x, y, turn] (x, y: 0..1 of the photo). */
export interface Deco {
  frame: number;
  stickers: [number, number, number, number][];
}

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Each sticker: its outline (a path round 0, 0, about `s` from the middle), its colour and line, the bits on top. */
const LOOK: { path: (g: G, s: number) => void; fill: string; line: string; detail?: (g: G, s: number) => void }[] = [
  {
    // heart
    path: (g, s) => {
      g.beginPath();
      g.moveTo(0, s * 0.85);
      g.bezierCurveTo(-s * 1.25, s * 0.05, -s * 0.72, -s * 0.98, 0, -s * 0.36);
      g.bezierCurveTo(s * 0.72, -s * 0.98, s * 1.25, s * 0.05, 0, s * 0.85);
      g.closePath();
    },
    fill: '#ff6fa5', line: '#d94f86',
  },
  {
    // paw: a pad and four toes
    path: (g, s) => {
      g.beginPath();
      g.ellipse(0, s * 0.3, s * 0.55, s * 0.45, 0, 0, TAU);
      for (const [x, y, a] of [[-0.62, -0.18, -0.4], [-0.22, -0.62, -0.12], [0.22, -0.62, 0.12], [0.62, -0.18, 0.4]]) {
        g.moveTo(x * s + s * 0.2, y * s);
        g.ellipse(x * s, y * s, s * 0.2, s * 0.26, a, 0, TAU);
      }
    },
    fill: '#ff9ec4', line: '#d9779f',
  },
  {
    // star
    path: (g, s) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? s * 0.46 : s;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
    },
    fill: '#ffd24d', line: '#d9a520',
  },
  {
    // fish: a body, a tail, an eye
    path: (g, s) => {
      g.beginPath();
      g.ellipse(-s * 0.15, 0, s * 0.72, s * 0.44, 0, 0, TAU);
      g.moveTo(s * 0.4, 0);
      g.lineTo(s * 1.0, -s * 0.42);
      g.lineTo(s * 0.9, 0);
      g.lineTo(s * 1.0, s * 0.42);
      g.closePath();
    },
    fill: '#6ec6ff', line: '#3f97d6',
    detail: (g, s) => {
      g.beginPath();
      g.arc(-s * 0.52, -s * 0.08, s * 0.1, 0, TAU);
      g.fillStyle = '#2f3550';
      g.fill();
      g.beginPath();
      g.arc(-s * 0.08, 0, s * 0.3, -1.1, 1.1);
      g.strokeStyle = '#3f97d6';
      g.lineWidth = s * 0.07;
      g.stroke();
    },
  },
  {
    // bow: two loops and a knot
    path: (g, s) => {
      g.beginPath();
      g.ellipse(-s * 0.5, 0, s * 0.52, s * 0.36, 0.38, 0, TAU);
      g.moveTo(s * 1.02, 0);
      g.ellipse(s * 0.5, 0, s * 0.52, s * 0.36, -0.38, 0, TAU);
      g.moveTo(s * 0.24, 0);
      g.arc(0, 0, s * 0.24, 0, TAU);
    },
    fill: '#ff5f8f', line: '#d63f6d',
    detail: (g, s) => {
      g.beginPath();
      g.arc(0, 0, s * 0.2, 0, TAU);
      g.fillStyle = '#e8467a';
      g.fill();
    },
  },
  {
    // crown and its jewels
    path: (g, s) => {
      g.beginPath();
      g.moveTo(-s, s * 0.55);
      g.lineTo(-s, -s * 0.4);
      g.lineTo(-s * 0.5, s * 0.02);
      g.lineTo(0, -s * 0.68);
      g.lineTo(s * 0.5, s * 0.02);
      g.lineTo(s, -s * 0.4);
      g.lineTo(s, s * 0.55);
      g.closePath();
    },
    fill: '#ffc83d', line: '#d99a12',
    detail: (g, s) => {
      for (const [x, c] of [[-0.5, '#ff6fa5'], [0, '#6ec6ff'], [0.5, '#7fe0a8']] as const) {
        g.beginPath();
        g.arc(x * s, s * 0.3, s * 0.13, 0, TAU);
        g.fillStyle = c;
        g.fill();
      }
    },
  },
  {
    // flower: five petals and its middle
    path: (g, s) => {
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * TAU) / 5;
        g.moveTo(Math.cos(a) * s * 0.55 + s * 0.44, Math.sin(a) * s * 0.55);
        g.arc(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.44, 0, TAU);
      }
    },
    fill: '#ff8fd0', line: '#d965a8',
    detail: (g, s) => {
      g.beginPath();
      g.arc(0, 0, s * 0.3, 0, TAU);
      g.fillStyle = '#ffd24d';
      g.fill();
    },
  },
  {
    // sparkle: a four-pointed twinkle
    path: (g, s) => {
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? s * 0.26 : s;
        const a = -Math.PI / 2 + (i * Math.PI) / 4;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
    },
    fill: '#fff3a8', line: '#e0c040',
  },
  // ---- to earn: the bakery ----
  {
    // croissant: a fat middle, two side lobes, two tips
    path: (g, s) => {
      g.beginPath();
      g.ellipse(0, -s * 0.08, s * 0.4, s * 0.5, 0, 0, TAU);
      for (const k of [-1, 1]) {
        g.moveTo(k * s * 0.55 + s * 0.34, s * 0.16);
        g.ellipse(k * s * 0.55, s * 0.16, s * 0.34, s * 0.4, k * 0.5, 0, TAU);
        g.moveTo(k * s * 0.9 + s * 0.18, s * 0.46);
        g.ellipse(k * s * 0.9, s * 0.46, s * 0.18, s * 0.14, k * 0.9, 0, TAU);
      }
    },
    fill: '#f2b35c', line: '#c27a2a',
    detail: (g, s) => {
      g.strokeStyle = '#c27a2a';
      g.lineWidth = s * 0.06;
      g.beginPath();
      for (const k of [-1, 1]) {
        g.moveTo(k * s * 0.32, -s * 0.35);
        g.quadraticCurveTo(k * s * 0.42, s * 0.05, k * s * 0.3, s * 0.38);
      }
      g.stroke();
    },
  },
  {
    // cupcake: a pink cup, cream on top, a cherry
    path: (g, s) => {
      g.beginPath();
      g.moveTo(-s * 0.62, s * 0.02);
      g.lineTo(s * 0.62, s * 0.02);
      g.lineTo(s * 0.42, s * 0.88);
      g.lineTo(-s * 0.42, s * 0.88);
      g.closePath();
      g.moveTo(s * 0.72, -s * 0.08);
      g.ellipse(0, -s * 0.08, s * 0.72, s * 0.3, 0, 0, TAU);
      g.moveTo(s * 0.48, -s * 0.4);
      g.ellipse(0, -s * 0.4, s * 0.48, s * 0.26, 0, 0, TAU);
      g.moveTo(s * 0.17, -s * 0.76);
      g.arc(0, -s * 0.76, s * 0.17, 0, TAU);
    },
    fill: '#fff1f6', line: '#d9a0b8',
    detail: (g, s) => {
      g.beginPath();
      g.moveTo(-s * 0.6, s * 0.12);
      g.lineTo(s * 0.6, s * 0.12);
      g.lineTo(s * 0.42, s * 0.88);
      g.lineTo(-s * 0.42, s * 0.88);
      g.closePath();
      g.fillStyle = '#ff9ec4';
      g.fill();
      g.strokeStyle = '#e8709c';
      g.lineWidth = s * 0.05;
      g.beginPath();
      for (const x of [-0.25, 0, 0.25]) {
        g.moveTo(x * s * 1.3, s * 0.16);
        g.lineTo(x * s, s * 0.84);
      }
      g.stroke();
      g.beginPath();
      g.arc(0, -s * 0.76, s * 0.16, 0, TAU);
      g.fillStyle = '#e8364a';
      g.fill();
    },
  },
  {
    // donut: a ring, pink icing, sprinkles
    path: (g, s) => {
      g.beginPath();
      g.arc(0, 0, s * 0.9, 0, TAU);
      g.moveTo(s * 0.3, 0);
      g.arc(0, 0, s * 0.3, 0, TAU, true);
    },
    fill: '#e0a060', line: '#b47634',
    detail: (g, s) => {
      g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * TAU;
        const r = s * (0.78 + 0.07 * Math.sin(i * 2.7));
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.moveTo(s * 0.4, 0);
      g.arc(0, 0, s * 0.4, 0, TAU, true);
      g.fillStyle = '#ff9ec4';
      g.fill();
      const cols = ['#ffffff', '#ffd24d', '#6ec6ff', '#7fe0a8'];
      for (let i = 0; i < 12; i++) {
        const a = i * 0.53 + 0.2, r = s * (0.5 + 0.2 * ((i * 7) % 3) / 2);
        g.save();
        g.translate(Math.cos(a) * r, Math.sin(a) * r);
        g.rotate(i * 1.1);
        g.fillStyle = cols[i % 4];
        g.fillRect(-s * 0.07, -s * 0.025, s * 0.14, s * 0.05);
        g.restore();
      }
    },
  },
  // ---- the orchard ----
  {
    // apple, its stem and a leaf
    path: (g, s) => {
      g.beginPath();
      g.ellipse(-s * 0.28, s * 0.12, s * 0.55, s * 0.66, 0.15, 0, TAU);
      g.moveTo(s * 0.83, s * 0.12);
      g.ellipse(s * 0.28, s * 0.12, s * 0.55, s * 0.66, -0.15, 0, TAU);
    },
    fill: '#ff5f5f', line: '#d43c3c',
    detail: (g, s) => {
      g.strokeStyle = '#7a4a2a';
      g.lineWidth = s * 0.09;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, -s * 0.42);
      g.quadraticCurveTo(s * 0.04, -s * 0.72, s * 0.14, -s * 0.85);
      g.stroke();
      g.beginPath();
      g.ellipse(s * 0.36, -s * 0.66, s * 0.24, s * 0.11, -0.5, 0, TAU);
      g.fillStyle = '#5fc25a';
      g.fill();
    },
  },
  {
    // cherries: two, on stems that meet, a leaf
    path: (g, s) => {
      g.beginPath();
      g.arc(-s * 0.42, s * 0.42, s * 0.4, 0, TAU);
      g.moveTo(s * 0.84, s * 0.5);
      g.arc(s * 0.44, s * 0.5, s * 0.4, 0, TAU);
      g.moveTo(s * 0.32, -s * 0.72);
      g.ellipse(s * 0.1, -s * 0.72, s * 0.24, s * 0.13, -0.3, 0, TAU);
    },
    fill: '#e8364a', line: '#b81f33',
    detail: (g, s) => {
      g.strokeStyle = '#5a8a3a';
      g.lineWidth = s * 0.08;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-s * 0.4, s * 0.05);
      g.quadraticCurveTo(-s * 0.2, -s * 0.55, s * 0.0, -s * 0.7);
      g.moveTo(s * 0.42, s * 0.12);
      g.quadraticCurveTo(s * 0.3, -s * 0.4, s * 0.0, -s * 0.7);
      g.stroke();
      g.beginPath();
      g.ellipse(s * 0.1, -s * 0.72, s * 0.22, s * 0.11, -0.3, 0, TAU);
      g.fillStyle = '#5fc25a';
      g.fill();
    },
  },
  {
    // daisy: eight petals round a yellow middle
    path: (g, s) => {
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        g.moveTo(Math.cos(a) * s * 0.55 + Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.55 + Math.sin(a) * s * 0.4);
        g.ellipse(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.4, s * 0.2, a, 0, TAU);
      }
    },
    fill: '#f6efff', line: '#b9a3e0',
    detail: (g, s) => {
      g.beginPath();
      g.arc(0, 0, s * 0.32, 0, TAU);
      g.fillStyle = '#ffd24d';
      g.fill();
      g.strokeStyle = '#e0a520';
      g.lineWidth = s * 0.05;
      g.stroke();
    },
  },
  // ---- the tea room ----
  {
    // teacup on its saucer, a handle, steam
    path: (g, s) => {
      g.beginPath();
      g.moveTo(-s * 0.72, -s * 0.28);
      g.lineTo(s * 0.52, -s * 0.28);
      g.quadraticCurveTo(s * 0.48, s * 0.52, -s * 0.1, s * 0.52);
      g.quadraticCurveTo(-s * 0.68, s * 0.52, -s * 0.72, -s * 0.28);
      g.closePath();
      g.moveTo(s * 0.86, s * 0.62);
      g.ellipse(-s * 0.1, s * 0.62, s * 0.96, s * 0.16, 0, 0, TAU);
      g.moveTo(s * 0.86, -s * 0.02);
      g.arc(s * 0.62, -s * 0.02, s * 0.24, 0, TAU);
    },
    fill: '#9fd3ff', line: '#5a9ad6',
    detail: (g, s) => {
      g.beginPath();
      g.arc(s * 0.62, -s * 0.02, s * 0.12, 0, TAU);
      g.fillStyle = '#fff';
      g.fill();
      g.strokeStyle = '#ff8fbd';
      g.lineWidth = s * 0.07;
      g.beginPath();
      g.moveTo(-s * 0.62, -s * 0.12);
      g.lineTo(s * 0.44, -s * 0.12);
      g.stroke();
      g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      g.lineWidth = s * 0.08;
      g.lineCap = 'round';
      g.beginPath();
      for (const x of [-0.35, 0.05]) {
        g.moveTo(x * s, -s * 0.42);
        g.bezierCurveTo((x - 0.15) * s, -s * 0.6, (x + 0.15) * s, -s * 0.72, x * s, -s * 0.92);
      }
      g.stroke();
    },
  },
  {
    // umbrella: a dome, scallops, a hooked handle
    path: (g, s) => {
      g.beginPath();
      g.arc(0, s * 0.05, s * 0.95, Math.PI, 0);
      for (let i = 3; i >= 0; i--) g.arc(-s * 0.71 + i * s * 0.475, s * 0.05, s * 0.2375, 0, Math.PI, true);
      g.closePath();
    },
    fill: '#ff8fd0', line: '#d965a8',
    detail: (g, s) => {
      g.strokeStyle = '#8a5a3a';
      g.lineWidth = s * 0.09;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, s * 0.1);
      g.lineTo(0, s * 0.78);
      g.arc(-s * 0.16, s * 0.78, s * 0.16, 0, Math.PI);
      g.stroke();
      g.strokeStyle = '#ffd1ea';
      g.lineWidth = s * 0.06;
      g.beginPath();
      for (const x of [-0.45, 0.45]) {
        g.moveTo(0, -s * 0.88);
        g.quadraticCurveTo(x * s * 0.9, -s * 0.5, x * s, s * 0.02);
      }
      g.stroke();
    },
  },
  {
    // raindrop
    path: (g, s) => {
      g.beginPath();
      g.moveTo(0, -s);
      g.quadraticCurveTo(s * 0.78, s * 0.02, s * 0.64, s * 0.36);
      g.arc(0, s * 0.36, s * 0.64, 0, Math.PI);
      g.quadraticCurveTo(-s * 0.78, s * 0.02, 0, -s);
      g.closePath();
    },
    fill: '#6ec6ff', line: '#3f97d6',
  },
  // ---- the sweet shop ----
  {
    // lollipop: a swirl on a stick
    path: (g, s) => {
      g.beginPath();
      g.arc(0, -s * 0.25, s * 0.62, 0, TAU);
      g.rect(-s * 0.07, s * 0.3, s * 0.14, s * 0.7);
    },
    fill: '#ff6fa5', line: '#d94f86',
    detail: (g, s) => {
      g.fillStyle = '#fff6ea';
      g.fillRect(-s * 0.06, s * 0.36, s * 0.12, s * 0.62);
      g.strokeStyle = '#fff';
      g.lineWidth = s * 0.1;
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = i * 0.42;
        const r = s * 0.04 + (i / 40) * s * 0.5;
        g.lineTo(Math.cos(a) * r, -s * 0.25 + Math.sin(a) * r);
      }
      g.stroke();
    },
  },
  {
    // a wrapped sweet
    path: (g, s) => {
      g.beginPath();
      g.ellipse(0, 0, s * 0.52, s * 0.38, 0, 0, TAU);
      for (const k of [-1, 1]) {
        g.moveTo(k * s * 0.42, 0);
        g.lineTo(k * s, -s * 0.42);
        g.lineTo(k * s * 0.92, 0);
        g.lineTo(k * s, s * 0.42);
        g.closePath();
      }
    },
    fill: '#b98ce8', line: '#8a5ac8',
    detail: (g, s) => {
      g.save();
      g.beginPath();
      g.ellipse(0, 0, s * 0.5, s * 0.36, 0, 0, TAU);
      g.clip();
      g.fillStyle = '#e6d6ff';
      for (let x = -s * 0.6; x < s * 0.6; x += s * 0.3) {
        g.beginPath();
        g.moveTo(x, -s * 0.4);
        g.lineTo(x + s * 0.12, -s * 0.4);
        g.lineTo(x + s * 0.32, s * 0.4);
        g.lineTo(x + s * 0.2, s * 0.4);
        g.closePath();
        g.fill();
      }
      g.restore();
    },
  },
  {
    // moon: a crescent with a sleepy eye
    path: (g, s) => {
      g.beginPath();
      g.moveTo(s * 0.25, -s * 0.81);
      g.arc(0, 0, s * 0.85, -1.27, 1.27, true);
      g.quadraticCurveTo(-s * 0.3, 0, s * 0.25, -s * 0.81);
      g.closePath();
    },
    fill: '#ffd24d', line: '#d9a520',
    detail: (g, s) => {
      g.strokeStyle = '#9a6a10';
      g.lineWidth = s * 0.06;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(-s * 0.42, -s * 0.05, s * 0.12, 0.2, Math.PI - 0.2);
      g.stroke();
    },
  },
  // ---- the cocoa cabin ----
  {
    // snowflake: a twelve-pointed star, branches drawn on
    path: (g, s) => {
      g.beginPath();
      for (let i = 0; i < 12; i++) {
        const r = i % 2 ? s * 0.32 : s;
        const a = -Math.PI / 2 + (i * Math.PI) / 6;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
    },
    fill: '#cfeaff', line: '#6ea8d6',
    detail: (g, s) => {
      g.strokeStyle = '#ffffff';
      g.lineWidth = s * 0.07;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        const c = Math.cos(a), sn = Math.sin(a);
        g.moveTo(0, 0);
        g.lineTo(c * s * 0.8, sn * s * 0.8);
        g.moveTo(c * s * 0.5, sn * s * 0.5);
        g.lineTo(c * s * 0.5 + Math.cos(a + 0.7) * s * 0.18, sn * s * 0.5 + Math.sin(a + 0.7) * s * 0.18);
        g.moveTo(c * s * 0.5, sn * s * 0.5);
        g.lineTo(c * s * 0.5 + Math.cos(a - 0.7) * s * 0.18, sn * s * 0.5 + Math.sin(a - 0.7) * s * 0.18);
      }
      g.stroke();
    },
  },
  {
    // mitten: red, a white cuff, a heart
    path: (g, s) => {
      g.beginPath();
      g.ellipse(-s * 0.05, -s * 0.2, s * 0.5, s * 0.66, 0, 0, TAU);
      g.moveTo(s * 0.72, -s * 0.05);
      g.ellipse(s * 0.5, -s * 0.05, s * 0.22, s * 0.34, -0.6, 0, TAU);
      g.rect(-s * 0.55, s * 0.32, s * 1.0, s * 0.5);
    },
    fill: '#e85a5a', line: '#b83a3a',
    detail: (g, s) => {
      g.fillStyle = '#fff6ea';
      g.fillRect(-s * 0.53, s * 0.36, s * 0.96, s * 0.44);
      g.beginPath();
      g.moveTo(-s * 0.05, s * 0.0);
      g.bezierCurveTo(-s * 0.35, -s * 0.22, -s * 0.2, -s * 0.48, -s * 0.05, -s * 0.32);
      g.bezierCurveTo(s * 0.1, -s * 0.48, s * 0.25, -s * 0.22, -s * 0.05, s * 0.0);
      g.fillStyle = '#ffd1e1';
      g.fill();
    },
  },
  {
    // cocoa: a mug, its handle, marshmallows, steam
    path: (g, s) => {
      g.beginPath();
      g.rect(-s * 0.62, -s * 0.42, s * 1.02, s * 1.1);
      g.moveTo(s * 0.72, s * 0.12);
      g.arc(s * 0.45, s * 0.12, s * 0.3, 0, TAU);
    },
    fill: '#e8564a', line: '#b83a30',
    detail: (g, s) => {
      g.beginPath();
      g.arc(s * 0.45, s * 0.12, s * 0.15, 0, TAU);
      g.fillStyle = '#fff';
      g.fill();
      g.fillStyle = '#7a4a2a';
      g.fillRect(-s * 0.58, -s * 0.4, s * 0.94, s * 0.14);
      g.fillStyle = '#fff6ea';
      for (const [x, y] of [[-0.38, -0.5], [-0.08, -0.56], [0.2, -0.48]]) g.fillRect(x * s - s * 0.11, y * s - s * 0.08, s * 0.22, s * 0.16);
      g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      g.lineWidth = s * 0.07;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-s * 0.2, -s * 0.7);
      g.bezierCurveTo(-s * 0.35, -s * 0.8, -s * 0.05, -s * 0.9, -s * 0.2, -s * 1.0);
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(-s * 0.1, s * 0.4);
      g.bezierCurveTo(-s * 0.32, s * 0.2, -s * 0.22, s * 0.0, -s * 0.1, s * 0.14);
      g.bezierCurveTo(s * 0.02, s * 0.0, s * 0.12, s * 0.2, -s * 0.1, s * 0.4);
      g.fill();
    },
  },
];
/** A sticker, die-cut: a white border with a soft shadow, its colour and line, its bits, a shine. */
export function drawSticker(g: G, kind: number, x: number, y: number, s: number, turn: number): void {
  const k = LOOK[kind] ?? LOOK[0];
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.lineJoin = 'round';
  g.shadowColor = 'rgba(70, 35, 20, 0.35)';
  g.shadowBlur = s * 0.25;
  g.shadowOffsetY = s * 0.08;
  k.path(g, s);
  g.fillStyle = '#fff';
  g.fill();
  g.lineWidth = s * 0.32;
  g.strokeStyle = '#fff';
  g.stroke();
  g.shadowColor = 'transparent';
  k.path(g, s);
  g.fillStyle = k.fill;
  g.fill();
  g.lineWidth = s * 0.07;
  g.strokeStyle = k.line;
  g.stroke();
  k.detail?.(g, s);
  g.globalAlpha = 0.55;
  g.beginPath();
  g.ellipse(-s * 0.3, -s * 0.3, s * 0.16, s * 0.08, -0.7, 0, TAU);
  g.fillStyle = '#fff';
  g.fill();
  g.restore();
}

/** The band a frame draws on: the photo's edge all round (a polaroid's is deeper at the bottom). */
function band(g: G, w: number, h: number, b: number, bottom: number): void {
  g.beginPath();
  g.rect(0, 0, w, h);
  g.rect(b, b, w - 2 * b, h - b - bottom);
  g.clip('evenodd');
}

const tinyHeart = (g: G, x: number, y: number, s: number) => {
  g.moveTo(x, y + s * 0.85);
  g.bezierCurveTo(x - s * 1.25, y + s * 0.05, x - s * 0.72, y - s * 0.98, x, y - s * 0.36);
  g.bezierCurveTo(x + s * 0.72, y - s * 0.98, x + s * 1.25, y + s * 0.05, x, y + s * 0.85);
};

/** Points spaced round the middle of a band (for the hearts and the snowflakes). */
function round(w: number, h: number, b: number, step: number, each: (x: number, y: number, i: number) => void): void {
  let i = 0;
  for (let x = b / 2; x <= w - b / 2 + 1; x += step) {
    each(x, b / 2, i++);
    each(x, h - b / 2, i++);
  }
  for (let y = b / 2 + step; y < h - b / 2 - step / 2; y += step) {
    each(b / 2, y, i++);
    each(w - b / 2, y, i++);
  }
}

/** A frame over the photo's edge (`wide`: its band so many times as wide, for the tray's little ones). */
export function drawFrame(g: G, kind: number, w: number, h: number, wide = 1): void {
  if (kind <= 0) return;
  const name = FRAMES[kind];
  const b = Math.max(4, Math.round(w * 0.065 * wide));
  g.save();
  if (name === 'polaroid') {
    band(g, w, h, b, Math.round(h * 0.16));
    g.fillStyle = '#fffdf7';
    g.fillRect(0, 0, w, h);
    g.restore();
    g.save();
    g.strokeStyle = 'rgba(120, 90, 60, 0.25)';
    g.lineWidth = Math.max(1, w * 0.004);
    g.strokeRect(b, b, w - 2 * b, h - b - Math.round(h * 0.16));
    g.restore();
    return;
  }
  band(g, w, h, b, b);
  if (name === 'gingham') {
    g.fillStyle = '#ffe1ec';
    g.fillRect(0, 0, w, h);
    const c = b / 3;
    g.fillStyle = 'rgba(255, 120, 170, 0.38)';
    for (let x = 0; x < w; x += 2 * c) g.fillRect(x, 0, c, h);
    for (let y = 0; y < h; y += 2 * c) g.fillRect(0, y, w, c);
  } else if (name === 'hearts') {
    g.fillStyle = '#ff9ec4';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.beginPath();
    round(w, h, b, b * 1.25, (x, y) => tinyHeart(g, x, y, b * 0.3));
    g.fill();
  } else if (name === 'snow') {
    g.fillStyle = '#bfe3ff';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff';
    g.lineWidth = Math.max(1, b * 0.08);
    g.lineCap = 'round';
    g.beginPath();
    round(w, h, b, b * 1.4, (x, y, i) => {
      const r = b * (i % 2 ? 0.26 : 0.32);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3 + i * 0.4;
        g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r);
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
    });
    g.stroke();
  } else if (name === 'candy') {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff5f6d';
    const st = b * 0.9;
    for (let d = -h; d < w + h; d += st * 2) {
      g.beginPath();
      g.moveTo(d, 0);
      g.lineTo(d + st, 0);
      g.lineTo(d + st - h, h);
      g.lineTo(d - h, h);
      g.closePath();
      g.fill();
    }
  } else if (name === 'gold') {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#f7d774');
    gr.addColorStop(0.5, '#c9962c');
    gr.addColorStop(1, '#f7d774');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255, 248, 210, 0.8)';
    g.lineWidth = Math.max(1, b * 0.1);
    g.strokeRect(b * 0.3, b * 0.3, w - b * 0.6, h - b * 0.6);
  }
  g.restore();
  // a thin line where the frame meets the photo
  g.save();
  g.strokeStyle = name === 'gold' ? '#8a6418' : 'rgba(255, 255, 255, 0.9)';
  g.lineWidth = Math.max(1, b * 0.12);
  g.strokeRect(b, b, w - 2 * b, h - 2 * b);
  g.restore();
}

/** The photo with its frame and stickers. */
export function drawDecorated(g: G, img: CanvasImageSource, d: Deco, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  drawFrame(g, d.frame, w, h);
  const s = stickerSize(w);
  for (const [k, x, y, t] of d.stickers) drawSticker(g, k, x * w, y * h, s, t);
}

/** A sticker's size (half across) on a photo w wide. */
export const stickerSize = (w: number): number => w * 0.075;

/** Is the decoration empty (no frame, no stickers)? */
export const plain = (d: Deco | undefined): boolean => !d || (!d.frame && !d.stickers.length);

/** A saved decoration, checked (bad numbers dropped). */
export function decoFrom(v: unknown): Deco {
  const d = v as Partial<Deco> | null;
  const frame = d && Number.isInteger(d.frame) && d.frame! >= 0 && d.frame! < FRAMES.length ? d.frame! : 0;
  const stickers = Array.isArray(d?.stickers)
    ? d!.stickers.filter((s) => Array.isArray(s) && s.length === 4 && s.every(Number.isFinite) && s[0] >= 0 && s[0] < KINDS).slice(0, 40)
    : [];
  return { frame, stickers: stickers.map((s) => [s[0] | 0, Math.min(1, Math.max(0, s[1])), Math.min(1, Math.max(0, s[2])), s[3]]) };
}

/**
 * The editor on a canvas: `pick` is the sticker a tap on an empty spot puts down (-1: none). Pointer handling: a press
 * on a sticker drags it (a press without a drag takes it off); a press elsewhere puts the picked sticker there.
 */
export class Decorator {
  pick = 0;
  private drag: { i: number; dx: number; dy: number; x0: number; y0: number; moved: boolean; fresh: boolean } | null = null;

  private readonly canvas: HTMLCanvasElement;
  private readonly img: CanvasImageSource;
  readonly deco: Deco;
  private readonly onChange: (what: 'put' | 'move' | 'off') => void;

  constructor(canvas: HTMLCanvasElement, img: CanvasImageSource, deco: Deco, onChange: (what: 'put' | 'move' | 'off') => void) {
    this.canvas = canvas;
    this.img = img;
    this.deco = deco;
    this.onChange = onChange;
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', () => (this.drag = null));
    this.draw();
  }

  draw(): void {
    const g = this.canvas.getContext('2d');
    if (g) drawDecorated(g, this.img, this.deco, this.canvas.width, this.canvas.height);
  }

  /** The photo as it is now, a JPEG data URL. */
  bake(): string {
    this.draw();
    return this.canvas.toDataURL('image/jpeg', 0.86);
  }

  private at(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / Math.max(1, r.width), (e.clientY - r.top) / Math.max(1, r.height)];
  }

  private down(e: PointerEvent): void {
    const [x, y] = this.at(e);
    const w = this.canvas.width, h = this.canvas.height;
    const s = stickerSize(w) * 1.15;
    const st = this.deco.stickers;
    // the top one under the finger
    for (let i = st.length - 1; i >= 0; i--) {
      if (Math.hypot((st[i][1] - x) * w, (st[i][2] - y) * h) < s) {
        this.drag = { i, dx: st[i][1] - x, dy: st[i][2] - y, x0: e.clientX, y0: e.clientY, moved: false, fresh: false };
        this.canvas.setPointerCapture?.(e.pointerId);
        return;
      }
    }
    if (this.pick < 0 || st.length >= 40) return;
    st.push([this.pick, x, y, (Math.random() - 0.5) * 0.5]);
    this.drag = { i: st.length - 1, dx: 0, dy: 0, x0: e.clientX, y0: e.clientY, moved: false, fresh: true };
    this.canvas.setPointerCapture?.(e.pointerId);
    this.draw();
    this.onChange('put');
  }

  private move(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8) return;
    d.moved = true;
    const [x, y] = this.at(e);
    const s = this.deco.stickers[d.i];
    s[1] = Math.min(1, Math.max(0, x + d.dx));
    s[2] = Math.min(1, Math.max(0, y + d.dy));
    this.draw();
  }

  private up(e: PointerEvent): void {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    this.canvas.releasePointerCapture?.(e.pointerId);
    if (d.moved) this.onChange('move');
    else if (!d.fresh) {
      // a tap on a sticker: off it comes
      this.deco.stickers.splice(d.i, 1);
      this.draw();
      this.onChange('off');
    }
  }
}
