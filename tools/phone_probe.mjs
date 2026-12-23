/**
 * The game on a real phone, measured through its web view's debugger (debug builds only: the `.dev` app). It installs
 * and starts nothing: have the game open in front (shared phones: `CLAUDE.md`). Nothing it does is saved, and at the end
 * the game starts again with the player's own save.
 *
 *   node tools/phone_probe.mjs fps [low|mid|high] [title,l8,l200,l380,room60]
 *        frames a second with the governor off, the levels playing themselves at 2x (docs/05_TECH_SPEC.md section 7);
 *        SCALE=0.75 for less than the tier's full sharpness
 *   node tools/phone_probe.mjs soak [minutes]
 *        ordinary play by itself, a line a minute: frames a second, slowest tenth and hundredth (ms), what the governor
 *        chose, the page's memory and sound (MB), geometries/textures, the battery's temperature, the app's memory
 *   node tools/phone_probe.mjs eval "__game.stage.tier"
 *
 * Which phone: ANDROID_SERIAL (never written into a file of this repository). APP=<id> for another build.
 */
import { execFileSync } from 'node:child_process';

const S = process.env.ANDROID_SERIAL;
const APP = process.env.APP ?? 'dev.crumbkins.game.dev';
if (!S) {
  console.error('Which phone? Set ANDROID_SERIAL first (adb devices lists them).');
  process.exit(1);
}
const adb = (...a) => execFileSync('adb', ['-s', S, ...a], { encoding: 'utf8' }).trim();
const quiet = (...a) => { try { return adb('shell', ...a); } catch { return ''; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pid = quiet('pidof', APP);
if (!pid) {
  console.error(`${APP} is not running on that phone: open it first.`);
  process.exit(1);
}
const port = adb('forward', 'tcp:0', `localabstract:webview_devtools_remote_${pid}`);
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((p) => p.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok, bad) => ((ws.onopen = ok), (ws.onerror = () => bad(new Error('no debugger')))));
const wait = new Map();
let id = 0;
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  wait.get(d.id)?.(d);
  wait.delete(d.id);
};
/** The value of an expression in the page (promises are waited for). */
const ev = async (expression) => {
  const d = await new Promise((ok) => {
    wait.set(++id, ok);
    ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } }));
  });
  const x = d.result?.exceptionDetails;
  if (d.error || x) throw new Error(x?.exception?.description ?? x?.text ?? d.error.message);
  return d.result.result.value;
};

/** Everything won, nothing written: the save on the phone stays as it is. */
const borrow = `const g=__game;g.store=null;for(let n=1;n<=499;n++)g.save.levels['L'+String(n).padStart(3,'0')]??={stars:3,peak:3,clears:1,clean:true};for(const b of ['rewind','cushion','whistle']){g.save.flags['intro.'+b]=true;g.save.boosters[b]=3}g.save.flags['intro.naps']=true;`;

async function fps(tier = 'low', scenes = 'title,l8,l200,l380,room60') {
  await ev(`(()=>{${borrow}g.save.settings.music=g.save.settings.sfx=0;g.applySettings();g.governor.enabled=false;g.governor.scale=${Number(process.env.SCALE ?? 1)};g.setTier('${tier}');g.resize();g.fast=true})()`);
  for (const w of scenes.split(',')) {
    const n = Number(w.replace(/\D/g, ''));
    if (w === 'title') await ev(`__game.showTitle()`);
    else if (w.startsWith('room')) await ev(`(()=>{const g=__game;g.showRoom();g.room.setCount(${n},true);g.doorAt=1e9})()`);
    else {
      await ev(`(()=>{const g=__game;g.startLevel(${n});g.tut.on=false;g.idleAt=1e9})()`);
      await sleep(2500);
      await ev(`(()=>{const g=__game;g.speed2x=true;g.dir.speed=2;g.startAuto()})()`);
    }
    await sleep(3500);
    const r = await ev(`new Promise(ok=>{const a=[];let t0=0,l=0;const f=t=>{if(l)a.push(t-l);else t0=t;l=t;if(t-t0<5000)return requestAnimationFrame(f);a.sort((x,y)=>x-y);const c=__game.canvas;ok([Math.round(1000*a.length/(t-t0)),a[Math.floor(a.length*.9)].toFixed(1),c.width+'x'+c.height])};requestAnimationFrame(f)})`);
    console.log(`${w.padEnd(8)} ${String(r[0]).padStart(3)} fps   slowest tenth ${r[1]} ms   ${tier} ${r[2]}`);
  }
}

async function soak(minutes = 30) {
  await ev(`(()=>{${borrow}g.save.settings.music=g.save.settings.sfx=0.03;g.save.settings.haptics=false;g.applySettings();g.audio.unlock();window.__ms=[];let l=0;const f=t=>{if(l)window.__ms.push(t-l);l=t;requestAnimationFrame(f)};requestAnimationFrame(f);window.__errs=[];addEventListener('error',e=>window.__errs.push(e.message))})()`);
  const [w, h] = /(\d+)x(\d+)/.exec(quiet('wm', 'size').split('\n').at(-1)).slice(1).map(Number);
  const levels = [8, 47, 130, 220, 75, 380, 455, 300, 96, 341];
  const t0 = Date.now();
  let on = true;
  const log = async () => {
    for (let m = 1; m <= minutes; m++) {
      while (Date.now() - t0 < m * 60000) await sleep(500);
      const r = await ev(`(()=>{const a=window.__ms.sort((x,y)=>x-y),g=__game,q=u=>(a[Math.floor(a.length*u)]??0).toFixed(1);window.__ms=[];return [Math.round(1000*a.length/a.reduce((x,y)=>x+y,0))+' fps',q(.9),q(.99),g.stage.tier,g.governor.scale,g.screen+(g.screen==='level'?' '+g.level.n:''),Math.round(performance.memory.usedJSHeapSize/1048576),g.audio.memory().all,g.renderer.info.memory.geometries+'/'+g.renderer.info.memory.textures].join('  ')})()`);
      const mem = /TOTAL(?: PSS:)?\s+(\d+)/.exec(quiet('dumpsys', 'meminfo', APP))?.[1];
      console.log(`${String(m).padStart(2)} min  ${r}  | ${(/temperature: (\d+)/.exec(quiet('dumpsys', 'battery'))?.[1] / 10).toFixed(1)} C  app ${Math.round(mem / 1024)} MB`);
    }
    on = false;
  };
  const play = async () => {
    for (let i = 0; on; i++) {
      await ev(`(()=>{const g=__game;g.startLevel(${levels[i % levels.length]});g.tut.on=false})()`);
      await sleep(3500);
      await ev(`__game.startAuto()`);
      for (const from = Date.now(); on && Date.now() - from < 110000; ) {
        await sleep(5000);
        quiet('input', 'tap', String(w >> 1), String(Math.round(h * 0.47))); // (on the food, where it does nothing: the screen stays on)
        if ((await ev(`__game.result`)) === 'win') { await sleep(9000); break; }
      }
      if (i % 3 !== 2 || !on) continue;
      await ev(`(()=>{const g=__game;g.showRoom();g.doorAt=1e9;g.room.setCount(60)})()`);
      for (let k = 0; k < 5 && on; k++) {
        await ev(`(()=>{const g=__game,l=g.roomFood();g.room.dropSnack(l.rows,l.materials,(Math.random()-0.5)*4,-2)})()`);
        await sleep(9000);
      }
      await ev(`__game.showTitle()`);
      await sleep(6000);
    }
  };
  await Promise.all([log(), play()]);
  console.log('errors in the page:', await ev(`JSON.stringify(window.__errs)`));
}

const [, , what, a, b] = process.argv;
try {
  if (what === 'eval') console.log(JSON.stringify(await ev(a)));
  else if (what === 'fps') await fps(a, b);
  else if (what === 'soak') await soak(Number(a ?? 30));
  else console.error('fps, soak or eval: see the top of this file');
} finally {
  if (what === 'fps' || what === 'soak') await ev(`(()=>{__game.store=null;location.reload()})()`).catch(() => {});
  ws.close();
  try { adb('forward', '--remove', `tcp:${port}`); } catch { /* gone already */ }
}
