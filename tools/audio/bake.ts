/**
 * Bakes every sound to public/audio/*.ogg and writes src/assets/audio/manifest.ts.
 *   node tools/audio/bake.ts            everything
 *   node tools/audio/bake.ts vox        only ids that start with "vox" (the manifest is still written in full)
 *   node tools/audio/bake.ts --missing  only files that are not there yet (what is there stays as it is)
 *   node tools/audio/bake.ts --world=3  only the music of world 3 that is not there yet, no manifest (five of these can
 *                                       run side by side; then --missing for the manifest)
 * Needs ffmpeg on the PATH. Also writes spectrograms of the voices to captures/audio/ so they can be looked at.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEMS, TRACKS, WORLDS, renderWorld, trackFile } from './music.ts';
import { SFX } from './sfx.ts';
import { type Buf, activeDb, centroid, dur, level, peakDb, spectrogramPng, trimTail, writeWav } from './synth.ts';
import { TOY, VOICES, voiceRoom } from './voices.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'public/audio');
const SHOTS = path.join(ROOT, 'captures/audio');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'crumbkins-audio-'));
const args = process.argv.slice(2);
const only = args.find((a) => !a.startsWith('--'));
const world = Number(args.find((a) => a.startsWith('--world='))?.slice(8) ?? 0);
const missing = args.includes('--missing') || world > 0;
/** is this file to be written? */
const wanted = (id: string, name: string): boolean => (missing ? !fs.existsSync(path.join(OUT, name + '.ogg')) : !only || id.startsWith(only));
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

function encode(name: string, x: Buf, quality: number): void {
  const wav = path.join(TMP, name + '.wav');
  writeWav(wav, x);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', String(quality), '-ac', '1', path.join(OUT, name + '.ogg')]);
  fs.rmSync(wav);
}
const r1 = (v: number) => Math.round(v * 10) / 10;

const sounds: string[] = [];
let files = 0;
for (const rec of world ? [] : [...SFX, ...VOICES]) {
  const names: string[] = [];
  let seconds = 0, peak = -99, loud = 0, cen = 0;
  for (let v = 0; v < rec.count; v++) {
    const name = `${rec.id.replace(/\./g, '_')}_${v}`;
    names.push(name + '.ogg');
    let x = rec.render(v);
    if (rec.bus === 'vox' && !rec.loop) x = voiceRoom(x, rec.id.startsWith('vox.mama'));
    if (!rec.loop) x = trimTail(x);
    level(x, rec.db, rec.ceiling ?? -3);
    seconds = Math.max(seconds, dur(x)); peak = Math.max(peak, peakDb(x)); loud += activeDb(x) / rec.count; cen += centroid(x) / rec.count;
    if (wanted(rec.id, name)) {
      encode(name, x, 3);
      files++;
      if (rec.bus === 'vox' && v === 0) spectrogramPng(path.join(SHOTS, name + '.png'), x);
    }
  }
  sounds.push(`  { id: '${rec.id}', files: ${JSON.stringify(names)}, bus: '${rec.bus}'${rec.loop ? ', loop: true' : ''}${rec.pitched ? `, root: ${rec.pitched}` : ''}, poly: ${rec.poly ?? (rec.bus === 'vox' ? 2 : 4)}, gapMs: ${rec.gapMs ?? (rec.bus === 'vox' ? 250 : 0)}, seconds: ${Math.round(seconds * 1000) / 1000}, peakDb: ${r1(peak)}, loudDb: ${r1(loud)}, centroidHz: ${Math.round(cen)} },`);
  console.log(rec.id.padEnd(22), `x${rec.count}`, `${seconds.toFixed(2)}s`, `peak ${peak.toFixed(1)}`, `loud ${loud.toFixed(1)}`, `centroid ${Math.round(cen)}`);
}

const STEM_DB = { bed: -22, lead: -20, lead2: -20, counter: -24, sparkle: -27 } as const;
const music: string[] = [];
for (const w of WORLDS) {
  if (world && w.id !== world) continue;
  const beat = 60 / w.bpm;
  const seconds = 16 * 4 * beat;
  for (const part of ['a', 'b'] as const) {
    const todo = TRACKS.filter((s) => wanted('music', trackFile(w, part, s)));
    if (!todo.length) continue;
    const stems = renderWorld(w, part);
    for (const s of todo) {
      const x = level(stems[s], STEM_DB[s], -4);
      encode(trackFile(w, part, s), x, 2);
      files++;
      console.log(`music.w${w.id} ${part} ${s}`.padEnd(22), `${dur(x).toFixed(2)}s`, `peak ${peakDb(x).toFixed(1)}`, `loud ${activeDb(x).toFixed(1)}`);
    }
  }
  // the theme, the theme with its second melody, the other part, and that with its second melody
  const parts = (['a', 'b'] as const).flatMap((p) => (['lead', 'lead2'] as const).map((l) =>
    `{ id: '${p}${l === 'lead2' ? '2' : ''}', stems: { ${STEMS.map((s) => `${s}: '${trackFile(w, p, s === 'lead' ? l : s)}.ogg'`).join(', ')} } }`));
  music.push(`  {\n    id: 'music.w${w.id}', world: ${w.id}, key: '${w.key}', bpm: ${w.bpm}, bars: 16, seconds: ${Math.round(seconds * 1000) / 1000}, shift: ${w.shift},\n    parts: [\n      ${parts.join(',\n      ')},\n    ],\n  },`);
}
if (world) {
  fs.rmSync(TMP, { recursive: true, force: true });
  process.exit(0);
}

fs.writeFileSync(path.join(ROOT, 'src/assets/audio/manifest.ts'), `/**
 * Generated by tools/audio/bake.ts (npm run audio). Do not edit by hand.
 * Files live in public/audio/. Loudness is baked in: play every file at gain 1 on its bus.
 * Voices are in ${TOY ? 'TOY (plush) mode' : 'full formant mode'} (tools/audio/voices.ts, TOY).
 */
export interface SoundDef {
  id: string;
  /** variants: pick one at random each time */
  files: string[];
  bus: 'sfx' | 'vox' | 'ui';
  loop?: boolean;
  /** MIDI note the file is tuned to: such sounds follow the world's key (MusicDef.shift) and the streak scale */
  root?: number;
  /** most copies playing at once */
  poly: number;
  /** shortest time between two starts, in ms */
  gapMs: number;
  seconds: number;
  peakDb: number;
  loudDb: number;
  centroidHz: number;
}
export interface MusicDef {
  id: string;
  world: number;
  key: string;
  bpm: number;
  bars: number;
  /** exact loop length */
  seconds: number;
  /** semitones to shift pitched effects (authored in C) into this world's key */
  shift: number;
  /** what can play in this world, each \`seconds\` long, in the same key and time: the theme first */
  parts: { id: string; stems: { bed: string; lead: string; counter: string; sparkle: string } }[];
}

/** The streak scale: semitone steps above the root, one per bite in a settle (audio bible section 3). */
export const STREAK_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

export const SOUNDS: SoundDef[] = [
${sounds.join('\n')}
];

export const MUSIC: MusicDef[] = [
${music.join('\n')}
];
`);
fs.rmSync(TMP, { recursive: true, force: true });
const bytes = fs.readdirSync(OUT).reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`\n${files} files baked; public/audio holds ${fs.readdirSync(OUT).length} files, ${(bytes / 1048576).toFixed(2)} MB`);
