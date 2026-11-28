// Lets Node run the game's stage without a browser or GPU (tools/bonk_probe.ts):
//   node --import ./tools/headless.mjs tools/bonk_probe.ts
// - imports of .json files load as JSON (the browser build gets them from Vite);
// - a tiny stand-in for the canvas the glyph atlas draws on, and for Path2D.
// Nothing is drawn: the stage's kitten logic runs exactly as in the game, the renderer does nothing.
import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
export async function load(url, context, next) {
  if (url.endsWith('.json')) {
    const { readFile } = await import('node:fs/promises');
    return { format: 'json', source: await readFile(new URL(url), 'utf8'), shortCircuit: true };
  }
  return next(url, context);
}`),
  import.meta.url,
);

const ctx2d = new Proxy({}, { get: (_t, k) => (k === 'canvas' ? undefined : typeof k === 'string' && /^(fillStyle|strokeStyle|lineWidth|lineCap|lineJoin|globalAlpha|shadowBlur|shadowColor|font|textAlign|textBaseline|filter)$/.test(k) ? '' : () => ({ width: 0 })), set: () => true });
globalThis.document ??= {
  createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d, addEventListener() {} }),
  createElementNS: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d, addEventListener() {} }),
};
globalThis.Path2D ??= class {
  constructor() {}
  addPath() {}
};
globalThis.window ??= globalThis;
globalThis.requestAnimationFrame ??= () => 0;
