/**
 * Audio engine (audio bible sections 5 and 6): Web Audio playing the baked OGG files from the registry's manifest.
 *   eat, game -> sfx --+
 *   voices ----> vox --+--> master: high-pass 120 Hz -> shelf -1.5 dB above 9 kHz -> limiter -> out
 *   buttons ---> ui ---+
 *   stems -----> music -> jam low-pass -> duck --+
 * Loudness is baked into the files: every file plays at gain 1 on its bus. Nothing plays before the first tap.
 */
import type { MusicDef, SoundDef } from '../assets/audio/manifest.ts';
import { ASSETS } from '../assets/registry.ts';

const SOUNDS = ASSETS['audio.sounds'] as SoundDef[];
const MUSIC = ASSETS['audio.music'] as MusicDef[];
const STREAK = ASSETS['audio.streak'] as number[];
const BYID = new Map(SOUNDS.map((s) => [s.id, s]));
const STEMS = ['bed', 'lead', 'counter', 'sparkle'] as const;
type Stem = (typeof STEMS)[number];

export interface PlayOpts {
  /** streak step (pitched sounds): index into the pentatonic streak scale */
  step?: number;
  /** extra semitones */
  semi?: number;
  /** gain multiplier */
  gain?: number;
  /** delay in seconds */
  delay?: number;
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private limiter!: DynamicsCompressorNode;
  private bus: Record<'sfx' | 'vox' | 'ui' | 'music', GainNode> = {} as never;
  private duckGain!: GainNode;
  private jamFilter!: BiquadFilterNode;
  private buffers = new Map<string, AudioBuffer | null>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private lastStart = new Map<string, number>();
  private playing = new Map<string, number[]>();
  private eatStarts: number[] = [];
  private eatVoices: number[] = [];
  private biteTimes: number[] = [];
  private munch: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private music: { world: number; def: MusicDef; srcs: AudioBufferSourceNode[]; gains: Record<Stem, GainNode>; start: number } | null = null;
  private wantWorld = 0;
  private stemTarget: Record<Stem, number> = { bed: 0, lead: 0, counter: 0, sparkle: 0 };
  /** semitones that bring pitched effects into the current world's key */
  shift = 0;
  musicVol = 0.7;
  sfxVol = 0.8;
  muted = false;
  /** stats for the stress test: most eating voices at once, largest gain reduction */
  stats = { maxEat: 0, maxReduction: 0, munchOn: false, voxPlayed: 0, voxDropped: 0, voxUnloaded: 0, mews: 0 };

  /** Create (or resume) the context; call from a user gesture. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 120;
    const shelf = ctx.createBiquadFilter();
    shelf.type = 'highshelf';
    shelf.frequency.value = 9000;
    shelf.gain.value = -1.5;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -4;
    this.limiter.ratio.value = 12;
    this.limiter.knee.value = 0;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.12;
    this.master = ctx.createGain();
    this.master.gain.value = 0.89; // -1 dBFS ceiling
    hp.connect(shelf).connect(this.limiter).connect(this.master).connect(ctx.destination);
    for (const b of ['sfx', 'vox', 'ui'] as const) {
      this.bus[b] = ctx.createGain();
      this.bus[b].connect(hp);
    }
    this.bus.music = ctx.createGain();
    this.jamFilter = ctx.createBiquadFilter();
    this.jamFilter.type = 'lowpass';
    this.jamFilter.frequency.value = 20000;
    this.duckGain = ctx.createGain();
    this.bus.music.connect(this.jamFilter).connect(this.duckGain).connect(hp);
    this.applyVolumes();
    // load every effect and voice now (1.5 MB): a sound asked for before its file has loaded is skipped, and that
    // silently ate two kitten voices in three on a first level (owner, 2026-11-27: "Not hearing a lot of mews")
    for (const s of SOUNDS) this.preload(s.id);
    if (this.wantWorld) this.startMusic(this.wantWorld);
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }
  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setVolumes(music: number, sfx: number): void {
    this.musicVol = music;
    this.sfxVol = sfx;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const m = this.muted ? 0 : this.musicVol * this.musicVol;
    const s = this.muted ? 0 : this.sfxVol * this.sfxVol;
    const t = this.ctx.currentTime;
    this.bus.music.gain.setTargetAtTime(m, t, 0.05);
    for (const b of ['sfx', 'vox', 'ui'] as const) this.bus[b].gain.setTargetAtTime(s, t, 0.05);
  }

  private fetchBuffer(file: string): Promise<AudioBuffer | null> {
    const have = this.loading.get(file);
    if (have) return have;
    const p = fetch(`audio/${file}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => this.ctx!.decodeAudioData(data))
      .then((b) => {
        this.buffers.set(file, b);
        return b;
      })
      .catch(() => {
        this.buffers.set(file, null);
        return null;
      });
    this.loading.set(file, p);
    return p;
  }

  preload(id: string): void {
    const s = BYID.get(id);
    if (!s || !this.ctx) return;
    for (const f of s.files) void this.fetchBuffer(f);
  }

  /** the last start of each id: its source and gain (for stop) */
  private lastSrc = new Map<string, { src: AudioBufferSourceNode; g: GainNode }>();

  /** Stop the last start of a sound id (the music box's lullaby), fading over `fade` seconds. */
  stop(id: string, fade = 0.12): void {
    const n = this.lastSrc.get(id);
    if (!n || !this.ctx) return;
    const t = this.ctx.currentTime;
    n.g.gain.setTargetAtTime(0, t, fade / 3);
    try {
      n.src.stop(t + fade);
    } catch {
      /* already stopped */
    }
    this.lastSrc.delete(id);
    this.playing.set(id, []);
    this.lastStart.delete(id); // wound again at once: it plays again
  }

  /** Play a sound id. Respects its voice limits; returns false when skipped. */
  play(id: string, o: PlayOpts = {}): boolean {
    const ctx = this.ctx;
    const s = BYID.get(id);
    if (!ctx || !s || ctx.state !== 'running') return false;
    const now = ctx.currentTime + (o.delay ?? 0);
    const eat = id.startsWith('sfx.eat.');
    // voice limits: per id (poly, gap), eating (6 at once, 12 starts a second), voices (vox bus: 2 at once, 250 ms)
    const last = this.lastStart.get(id) ?? -1;
    if ((now - last) * 1000 < s.gapMs) return false;
    const live = (this.playing.get(id) ?? []).filter((end) => end > now);
    if (live.length >= s.poly) return false;
    let gain = o.gain ?? 1;
    if (eat || id === 'sfx.nom' || id === 'sfx.pop') {
      this.eatStarts = this.eatStarts.filter((t) => t > now - 1);
      this.eatVoices = this.eatVoices.filter((t) => t > now);
      if (eat && (this.eatVoices.length >= 6 || this.eatStarts.length >= 12)) return false;
      if (this.biteRate(now) > 10) gain *= 0.5;
    }
    if (s.bus === 'sfx') {
      // many effects at once (a frenzy at 2x): each new one a little quieter, so the limiter barely works
      let live = 0;
      for (const [k, ends] of this.playing) if (BYID.get(k)?.bus === 'sfx') for (const e of ends) if (e > now) live++;
      if (live > 4) gain *= Math.sqrt(4 / live);
    }
    if (s.bus === 'vox') {
      const voxLive = [...this.playing.entries()].filter(([k]) => BYID.get(k)?.bus === 'vox' && !k.startsWith('vox.mama')).flatMap(([, v]) => v.filter((e) => e > now));
      if (!id.startsWith('vox.mama') && voxLive.length >= 2) return (this.stats.voxDropped++, false);
    }
    const file = s.files[Math.floor(Math.random() * s.files.length)];
    const buf = this.buffers.get(file);
    if (buf === undefined) {
      void this.fetchBuffer(file);
      if (s.bus === 'vox') this.stats.voxUnloaded++;
      return false; // first use: loads now, plays next time
    }
    if (!buf) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    let semi = o.semi ?? 0;
    if (s.root !== undefined) semi += this.shift + (o.step !== undefined ? STREAK[Math.min(o.step, STREAK.length - 1)] : 0);
    if (semi) src.playbackRate.value = 2 ** (semi / 12);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.bus[s.bus]);
    src.start(now);
    this.lastSrc.set(id, { src, g });
    const end = now + buf.duration / (2 ** (semi / 12));
    live.push(end);
    this.playing.set(id, live);
    this.lastStart.set(id, now);
    if (eat) {
      this.eatStarts.push(now);
      this.eatVoices.push(end);
      this.stats.maxEat = Math.max(this.stats.maxEat, this.eatVoices.length);
    }
    if (s.bus === 'vox') {
      this.stats.voxPlayed++;
      if (id.startsWith('vox.mew')) this.stats.mews++;
      this.duck(-4, 0.03, 0.35);
    }
    this.stats.maxReduction = Math.max(this.stats.maxReduction, -this.limiter.reduction);
    return true;
  }

  /** Tell the engine a bite happened (for the munch bed above 10 bites a second). */
  bite(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.biteTimes.push(now);
    const fast = this.biteRate(now) > 10;
    if (fast && !this.munch) this.startMunch();
    this.stats.munchOn ||= fast;
  }

  /** Called every frame: fades the munch bed out when the bites slow down. */
  tick(): void {
    if (!this.ctx || !this.munch) return;
    if (this.biteRate(this.ctx.currentTime) < 6) {
      const m = this.munch;
      m.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      m.src.stop(this.ctx.currentTime + 0.8);
      this.munch = null;
    }
  }

  private biteRate(now: number): number {
    while (this.biteTimes.length && this.biteTimes[0] < now - 0.5) this.biteTimes.shift();
    return this.biteTimes.length * 2;
  }

  private startMunch(): void {
    const ctx = this.ctx!;
    const s = BYID.get('sfx.munch.bed');
    const buf = s && this.buffers.get(s.files[0]);
    if (!s || !buf) {
      if (s) void this.fetchBuffer(s.files[0]);
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.12);
    src.connect(gain).connect(this.bus.sfx);
    src.start();
    this.munch = { src, gain };
  }

  /** Music ducks under voices (-4 dB) and the win jingle (-9 dB). */
  duck(db: number, down: number, up: number, hold = 0): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = this.duckGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(10 ** (db / 20), t + down);
    g.setValueAtTime(10 ** (db / 20), t + down + hold);
    g.linearRampToValueAtTime(1, t + down + hold + up);
  }

  /** On a jam the music is low-passed to 800 Hz and drops 6 dB. */
  setJam(on: boolean): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.jamFilter.frequency.setTargetAtTime(on ? 800 : 20000, t, 0.25);
    this.bus.music.gain.setTargetAtTime((this.muted ? 0 : this.musicVol * this.musicVol) * (on ? 0.5 : 1), t, 0.25);
  }

  // ---- music --------------------------------------------------------------------------------------

  /** The world's loop, all four stems started together; only `bed` audible at first. */
  startMusic(world: number): void {
    this.wantWorld = world;
    const def = MUSIC.find((m) => m.world === world);
    if (def) this.shift = def.shift;
    if (!this.ctx || !def) return;
    if (this.music?.world === world) return;
    this.stopMusic();
    const ctx = this.ctx;
    const files = STEMS.map((s) => def.stems[s]);
    void Promise.all(files.map((f) => this.fetchBuffer(f))).then((bufs) => {
      if (this.wantWorld !== world || this.music?.world === world || bufs.some((b) => !b)) return;
      const start = ctx.currentTime + 0.1;
      const gains = {} as Record<Stem, GainNode>;
      const srcs = STEMS.map((stem, i) => {
        const src = ctx.createBufferSource();
        src.buffer = bufs[i]!;
        src.loop = true;
        src.loopEnd = def.seconds;
        const g = ctx.createGain();
        g.gain.value = 0;
        gains[stem] = g;
        src.connect(g).connect(this.bus.music);
        src.start(start);
        return src;
      });
      this.music = { world, def, srcs, gains, start };
      for (const s of STEMS) this.setStem(s, this.stemTarget[s], 1.5);
    });
  }

  stopMusic(): void {
    if (!this.music || !this.ctx) return;
    const t = this.ctx.currentTime;
    for (const s of STEMS) this.music.gains[s].gain.setTargetAtTime(0, t, 0.3);
    for (const src of this.music.srcs) src.stop(t + 1.5);
    this.music = null;
  }

  /** Which stems should sound: bed always; lead, counter, sparkle by how much of the picture is gone. */
  setStems(target: Partial<Record<Stem, number>>): void {
    for (const s of STEMS) {
      const want = target[s] ?? this.stemTarget[s];
      if (Math.abs(want - this.stemTarget[s]) < 0.01) continue;
      this.stemTarget[s] = want;
      if (this.music) this.setStem(s, want);
    }
  }

  /** Fade a stem over two bars, starting on the next bar line. */
  private setStem(s: Stem, value: number, overSeconds?: number): void {
    const m = this.music!;
    const ctx = this.ctx!;
    const bar = (60 / m.def.bpm) * 4;
    const since = ctx.currentTime - m.start;
    const nextBar = m.start + Math.ceil(Math.max(0, since) / bar) * bar;
    const g = m.gains[s].gain;
    const at = overSeconds !== undefined ? ctx.currentTime : nextBar;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.setValueAtTime(g.value, at);
    g.linearRampToValueAtTime(value, at + (overSeconds ?? bar * 2));
  }

  /** The picture's progress: 0 = nothing eaten. `bitten`: the first bite has happened. */
  progress(cleared: number, bitten: boolean, lastCushion: boolean): void {
    this.setStems({
      bed: 1,
      lead: bitten ? Math.min(1, 0.35 + cleared / 0.2 * 0.65) : 0,
      counter: cleared >= 0.35 ? 1 : 0,
      sparkle: cleared >= 0.7 && !lastCushion ? 1 : 0,
    });
  }
}

/** Haptics (audio bible section 7): Capacitor Haptics in the app, navigator.vibrate in the browser. */
export class Haptics {
  on = true;
  /** browsers refuse vibration before the first tap: stays false until then */
  armed = false;
  private last = 0;
  private biteCount: number[] = [];
  pulse(pattern: number | number[]): void {
    if (!this.on || !this.armed) return;
    const cap = (window as unknown as { Capacitor?: { Plugins?: { Haptics?: { vibrate(o: { duration: number }): Promise<void> } } } }).Capacitor;
    const h = cap?.Plugins?.Haptics;
    if (h && typeof pattern === 'number') {
      void h.vibrate({ duration: pattern }).catch(() => {});
      return;
    }
    try {
      navigator.vibrate?.(pattern);
    } catch {
      /* not allowed before a gesture */
    }
  }
  /** Bite ticks: at most 12 a second, none above 20 bites a second. */
  bite(): void {
    const now = performance.now();
    this.biteCount = this.biteCount.filter((t) => t > now - 1000);
    this.biteCount.push(now);
    if (this.biteCount.length > 20 || now - this.last < 1000 / 12) return;
    this.last = now;
    this.pulse(4);
  }
}
