// Scripted screenshots of the game's key moments (tech spec section 10), through a headless, muted Chrome at a phone
// viewport (390 x 844 CSS px, 3x). Needs the dev server running (npm run dev).
//   node tools/shots.mjs [--set m1|m2|m3|all] [--base http://localhost:8094/] [--only name]
// Writes captures/<set>/<name>.png and prints any console error or exception per shot.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const set = arg('--set', 'm1');
const base = arg('--base', 'http://localhost:8094/');
const only = arg('--only', '');
// --size WxH@S: CSS size and pixel ratio (default a 390 x 844 phone at 3x)
const [sw, sh, ss] = (arg('--size', '390x844@3').match(/^(\d+)x(\d+)@([\d.]+)$/) ?? [0, 390, 844, 3]).slice(1).map(Number);

const SETS = {
  m1: [
    ['level1_start', 'shot=start&n=1&tier=low'],
    ['level8_swarm_low', 'shot=swarm&n=8&tier=low'],
    ['level380_swarm_low', 'shot=swarm&n=380&tier=low&taps=3'],
    ['level20_warn_low', 'shot=warn&n=20&tier=low'],
    ['level20_fail_low', 'shot=fail&n=20&tier=low'],
    ['level8_win_low', 'shot=win&n=8&tier=low'],
  ],
  m2: [
    ['1_start', 'shot=start&n=8&tier=high'],
    ['2_tumble', 'shot=swarm&n=8&tier=high&taps=1&at=0.45'],
    ['3_swarm', 'shot=swarm&n=8&tier=high&taps=2&at=1.1'],
    ['4_wait', 'shot=wait&n=8&tier=high'],
    ['5_warn', 'shot=warn&n=8&tier=high'],
    ['6_jam', 'shot=fail&n=8&tier=high'],
    ['7_win_pile', 'shot=win&n=8&tier=high'],
    ['8_win_card', 'shot=wincard&n=8&tier=high'],
    ['9_swarm_mid', 'shot=swarm&n=8&tier=mid&taps=2&at=1.1'],
    ['10_swarm_low', 'shot=swarm&n=8&tier=low&taps=2&at=1.1'],
  ],
  // milestone 5: both palettes (the high-contrast one with symbols) on one level of every chapter
  palettes: [
    ['ch01_L10', 'shot=start&n=10&tier=low'],
    ['ch01_L10_cvd', 'shot=start&n=10&tier=low&cvd=1&symbols=1'],
    ['ch02_L30', 'shot=start&n=30&tier=low'],
    ['ch02_L30_cvd', 'shot=start&n=30&tier=low&cvd=1&symbols=1'],
    ['ch03_L50', 'shot=start&n=50&tier=low'],
    ['ch03_L50_cvd', 'shot=start&n=50&tier=low&cvd=1&symbols=1'],
    ['ch04_L70', 'shot=start&n=70&tier=low'],
    ['ch04_L70_cvd', 'shot=start&n=70&tier=low&cvd=1&symbols=1'],
    ['ch05_L90', 'shot=start&n=90&tier=low'],
    ['ch05_L90_cvd', 'shot=start&n=90&tier=low&cvd=1&symbols=1'],
    ['ch06_L110', 'shot=start&n=110&tier=low'],
    ['ch06_L110_cvd', 'shot=start&n=110&tier=low&cvd=1&symbols=1'],
    ['ch07_L130', 'shot=start&n=130&tier=low'],
    ['ch07_L130_cvd', 'shot=start&n=130&tier=low&cvd=1&symbols=1'],
    ['ch08_L150', 'shot=start&n=150&tier=low'],
    ['ch08_L150_cvd', 'shot=start&n=150&tier=low&cvd=1&symbols=1'],
    ['ch09_L170', 'shot=start&n=170&tier=low'],
    ['ch09_L170_cvd', 'shot=start&n=170&tier=low&cvd=1&symbols=1'],
    ['ch10_L190', 'shot=start&n=190&tier=low'],
    ['ch10_L190_cvd', 'shot=start&n=190&tier=low&cvd=1&symbols=1'],
    ['ch11_L210', 'shot=start&n=210&tier=low'],
    ['ch11_L210_cvd', 'shot=start&n=210&tier=low&cvd=1&symbols=1'],
    ['ch12_L230', 'shot=start&n=230&tier=low'],
    ['ch12_L230_cvd', 'shot=start&n=230&tier=low&cvd=1&symbols=1'],
    ['ch13_L250', 'shot=start&n=250&tier=low'],
    ['ch13_L250_cvd', 'shot=start&n=250&tier=low&cvd=1&symbols=1'],
    ['ch14_L270', 'shot=start&n=270&tier=low'],
    ['ch14_L270_cvd', 'shot=start&n=270&tier=low&cvd=1&symbols=1'],
    ['ch15_L290', 'shot=start&n=290&tier=low'],
    ['ch15_L290_cvd', 'shot=start&n=290&tier=low&cvd=1&symbols=1'],
    ['ch16_L310', 'shot=start&n=310&tier=low'],
    ['ch16_L310_cvd', 'shot=start&n=310&tier=low&cvd=1&symbols=1'],
    ['ch17_L330', 'shot=start&n=330&tier=low'],
    ['ch17_L330_cvd', 'shot=start&n=330&tier=low&cvd=1&symbols=1'],
    ['ch18_L350', 'shot=start&n=350&tier=low'],
    ['ch18_L350_cvd', 'shot=start&n=350&tier=low&cvd=1&symbols=1'],
    ['ch19_L370', 'shot=start&n=370&tier=low'],
    ['ch19_L370_cvd', 'shot=start&n=370&tier=low&cvd=1&symbols=1'],
    ['ch20_L390', 'shot=start&n=390&tier=low'],
    ['ch20_L390_cvd', 'shot=start&n=390&tier=low&cvd=1&symbols=1'],
    ['ch21_L410', 'shot=start&n=410&tier=low'],
    ['ch21_L410_cvd', 'shot=start&n=410&tier=low&cvd=1&symbols=1'],
    ['ch22_L430', 'shot=start&n=430&tier=low'],
    ['ch22_L430_cvd', 'shot=start&n=430&tier=low&cvd=1&symbols=1'],
    ['ch23_L450', 'shot=start&n=450&tier=low'],
    ['ch23_L450_cvd', 'shot=start&n=450&tier=low&cvd=1&symbols=1'],
    ['ch24_L470', 'shot=start&n=470&tier=low'],
    ['ch24_L470_cvd', 'shot=start&n=470&tier=low&cvd=1&symbols=1'],
    ['ch25_L490', 'shot=start&n=490&tier=low'],
    ['ch25_L490_cvd', 'shot=start&n=490&tier=low&cvd=1&symbols=1'],
  ],
  // kittens on routes round the food, and the end-of-level pile at each picture size
  kittens: [
    ['swarm_L8', 'shot=swarm&n=8&tier=high&taps=3&at=0.9'],
    ['swarm_L150', 'shot=swarm&n=150&tier=high&taps=4&at=0.9'],
    ['swarm_L380', 'shot=swarm&n=380&tier=high&taps=5&at=0.9'],
    ['crowd_L150', 'shot=swarm&n=150&tier=high&taps=8&at=4'],
    ['crowd_L41', 'shot=swarm&n=41&tier=high&taps=6&at=3'],
    ['hop_L41', 'shot=swarm&n=41&tier=high&taps=6&at=1&hop=1'],
    ['hop_L150', 'shot=swarm&n=150&tier=high&taps=6&at=1&hop=1'],
    ['pile_L8', 'shot=win&n=8&tier=high'],
    ['pile_L380', 'shot=win&n=380&tier=high'],
  ],
  // milestone 3, acceptance 1: every level won through the interface from an empty save
  playthrough: [['playthrough', 'shot=playthrough&tier=low']],
  // milestone 2, acceptance 4: the mix under a 2x auto-solve (Chrome stays muted)
  stress: [['stress_L8', 'shot=stress&n=8&tier=low'], ['stress_L380', 'shot=stress&n=380&tier=low']],
  // kittens never go through one another: frames with two still overlapping, auto-solved at 2x
  crowd: [['stress_crowd_L8', 'shot=crowd&n=8&tier=low'], ['stress_crowd_L41', 'shot=crowd&n=41&tier=low'], ['stress_crowd_L150', 'shot=crowd&n=150&tier=low']],
  // layout check (milestone 5): run with --size 360x800@3, 360x640@3, 395x869@3.2, 600x960@2
  layout: [
    ['level', 'shot=swarm&n=150&tier=low&taps=2'],
    ['fail', 'shot=fail&n=20&tier=low'],
    ['wincard', 'shot=wincard&n=8&tier=low'],
    ['shelf', 'shot=shelf&chapter=1&tier=low'],
    ['settings', 'shot=settings&tier=low'],
  ],
  m3: [
    ['title', 'shot=title&tier=high'],
    ['shelf_ch1', 'shot=shelf&chapter=1&tier=mid'],
    ['shelf_ch21', 'shot=shelf&chapter=21&tier=mid'],
    ['settings', 'shot=settings&tier=mid'],
    ['album', 'shot=album&n=8&tier=high'],
    ['symbols_L150', 'shot=swarm&n=150&tier=high&symbols=1&taps=2'],
    ['world2_L21', 'shot=start&n=21&tier=high'],
    ['world3_L41', 'shot=start&n=41&tier=high'],
    ['world4_L61', 'shot=start&n=61&tier=high'],
    ['world5_L81', 'shot=start&n=81&tier=high'],
    ['finale_L500', 'shot=swarm&n=500&tier=high&taps=3'],
  ],
};
const list = (set === 'all' ? [...SETS.m1, ...SETS.m2, ...SETS.m3] : SETS[set]).filter(([n]) => !only || n.includes(only));
const outDir = resolve('captures', arg('--size', '') ? `${set}_${sw}x${sh}` : set);
mkdirSync(outDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--mute-audio', `--remote-debugging-port=${port}`, `--user-data-dir=${resolve('captures', '.profile')}`,
  '--no-first-run', '--no-default-browser-check', '--use-angle=d3d11', '--enable-unsafe-swiftshader', '--window-size=390,844',
  '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });

let page;
for (let i = 0; i < 150 && !page; ++i) {
  try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
  if (!page) await sleep(200);
}
if (!page) { console.log('no chrome'); process.exit(2); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let nextId = 0;
const pending = new Map();
let logs = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) logs.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
});
const send = (method, params = {}) => new Promise((r) => { const id = ++nextId; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: sw, height: sh, deviceScaleFactor: ss, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

let bad = 0;
for (const [name, query] of list) {
  logs = [];
  await send('Page.navigate', { url: `${base}?${query}&mute=1&fresh=1` });
  const t0 = Date.now();
  let ready = false;
  while (Date.now() - t0 < (name === 'playthrough' || name.startsWith('stress') ? 900000 : 60000) && !(ready = await evaluate('!!window.__shotReady').catch(() => false))) await sleep(250);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}/${name}.png`, Buffer.from(r.result.data, 'base64'));
  const errs = logs.filter((l) => !/vite|DevTools/.test(l));
  if (name.startsWith('stress')) console.log(`     ${await evaluate('JSON.stringify(window.__stress)')}`);
  if (name === 'playthrough') {
    const r = await evaluate('JSON.stringify(window.__playthrough)');
    console.log(`     ${r}`);
    if (!r || JSON.parse(r).errors.length || !JSON.parse(r).saveRoundTrip) bad++;
  }
  if (!ready || errs.length) bad++;
  console.log(`${ready ? 'ok  ' : 'TIME'} ${name} ${((Date.now() - t0) / 1000).toFixed(1)}s${errs.length ? `\n     ${errs.slice(0, 5).join('\n     ')}` : ''}`);
}
ws.close();
chrome.kill();
console.log(`${list.length} shots in captures/${set}, ${bad} with problems`);
process.exit(bad ? 1 : 0);
