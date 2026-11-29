/**
 * KITTEN SNACKS — the game. Screens: title, shelf (chapters of 20 levels), level, album; cards: pause, win, fail;
 * the settings sheet. Owns the loop: input -> controller -> director -> juice -> stage.
 *
 * URL parameters: level=N (start there), debug=1 (debug panel), tier=low|mid|high, shot=<name> (scripted screenshots,
 * see tools/shots.mjs), fresh=1 (ignore the save), mute=1.
 */
import * as THREE from 'three';
import type { Tier } from '../assets/art/lighting.ts';
import { ASSETS } from '../assets/registry.ts';
import type { IconName } from '../assets/ui/icons.ts';
import { mulberry32 } from '../sim/rng.ts';
import { hashState } from '../sim/rules.ts';
import { solve } from '../sim/solver.ts';
import { AudioEngine, Haptics } from './audio.ts';
import { CHAPTERS, DAILY, LEVEL_COUNT, LEVELS, levelByNumber } from './catalog.ts';
import { Controller, type Move } from './controller.ts';
import { type DirEvent, Director } from './director.ts';
import { juice, juiceJam, juiceWin, resetJuice } from './juice.ts';
import { type LevelData, PER_CHAPTER, worldOfChapter } from './levels.ts';
import { BAK_KEY, SAVE_KEY, type Save, type Settings, addTreats, boosterKnown, freshSave, introduce, kindness, levelNumber, loadSave, recordFail, recordWin, spend, totalStars, unlockedUpTo, writeSave } from './save.ts';
import { Stage } from './stage.ts';
import { type Pet, BALL_MOUSE, Room } from './playroom.ts';
import { LAYOUT, cellSize, kittenHeight } from '../assets/art/layout.ts';
import { LETTERS } from '../assets/palette.ts';
import { Governor, PIXEL_CAP, gpuName, tierFor } from './tier.ts';
import { type BoosterId, TUNING } from './tuning.ts';
import { Decorator, FRAMES, STICKERS, EXTRAS, decoFrom, drawFrame, drawSticker, plain, type Deco } from './decorate.ts';
import { DAILY_BASE, PER_WORLD, SUBJECTS, collected, dailyFor, dayOf, giveSticker, goalProgress, goalsOf, isDaily, newGoals, newWorldSets, stickersHad, streakToday, subjectsOf, winDaily, worldCount, worldsDone } from './collection.ts';

const icon = (name: IconName, size = 24) => ASSETS['icon.ui'].svg(name, size);
const FLAVOURS = ASSETS['pal.flavours'];
const RIGS = ASSETS['rig.worlds'];
const params = new URLSearchParams(location.search);
const $ = (id: string) => document.getElementById(id)!;
const html = (el: HTMLElement, s: string) => ((el.innerHTML = s), el);

type Screen = 'title' | 'shelf' | 'level' | 'album' | 'room';
type RoomTool = 'hand' | 'snack' | 'toy' | 'dress';
type RoomToy = 'yarn' | 'mouse' | 'wand' | 'bubbles' | 'basket' | 'box' | 'milk' | 'music';
const TOYS: { id: RoomToy; icon: IconName; label: string }[] = [
  { id: 'yarn', icon: 'yarn', label: 'Yarn ball' },
  { id: 'mouse', icon: 'mouse', label: 'Wind-up mouse' },
  { id: 'wand', icon: 'wand', label: 'Sparkle wand' },
  { id: 'bubbles', icon: 'bubbles', label: 'Bubbles' },
  { id: 'basket', icon: 'basket', label: 'Basket' },
  { id: 'box', icon: 'box', label: 'Cardboard box' },
  { id: 'milk', icon: 'milk', label: 'Milk bowl' },
  { id: 'music', icon: 'musicbox', label: 'Music box' },
];
/** the dress-up tray's name tag (not something worn: a tap names the kitten) */
const NAME_TAG = 99;
/** names to pick from (the dice in the name card) */
const KITTEN_NAMES = ['Mochi', 'Biscuit', 'Pudding', 'Peaches', 'Bean', 'Muffin', 'Pebble', 'Sprinkles', 'Waffles', 'Noodle', 'Button',
  'Cupcake', 'Tofu', 'Marshmallow', 'Pumpkin', 'Clover', 'Jellybean', 'Pickles', 'Nugget', 'Butterscotch', 'Cocoa', 'Honey', 'Dumpling',
  'Truffle', 'Mittens', 'Socks', 'Whiskers', 'Toffee', 'Bubbles', 'Sugar', 'Cinnamon', 'Gumdrop', 'Peanut', 'Snowball', 'Sunny', 'Bramble'];
/** the most photos kept */
const PHOTOS = 12;
/** the photos' own key (not in the save: they are large), and the most room they may take, in characters */
const PHOTO_KEY = 'crumbkins.photos.v1';
const PHOTO_ROOM = 2_400_000;
/** a photo of the album: when, the JPEG; a decorated one keeps its first self and its decoration */
type Photo = { at: number; data: string; orig?: string; deco?: Deco };
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
/** dress-up kinds 1..12 (src/assets/art/dress.ts) */
const DRESSES: { kind: number; icon: IconName; label: string }[] = [
  { kind: 1, icon: 'bow', label: 'Bow' },
  { kind: 2, icon: 'flower', label: 'Flower crown' },
  { kind: 3, icon: 'partyhat', label: 'Party hat' },
  { kind: 4, icon: 'crown', label: 'Crown' },
  { kind: 5, icon: 'bowtie', label: 'Bow tie' },
  { kind: 6, icon: 'tophat', label: 'Top hat' },
  { kind: 7, icon: 'glasses', label: 'Heart glasses' },
  { kind: 8, icon: 'scarf', label: 'Scarf' },
  { kind: 9, icon: 'chefhat', label: "Chef's hat" },
  { kind: 10, icon: 'bell', label: 'Bell collar' },
  { kind: 11, icon: 'beanie', label: 'Knit cap' },
  { kind: 12, icon: 'strawberry', label: 'Strawberry cap' },
  { kind: NAME_TAG, icon: 'tag', label: 'Name tag' },
];
/** the tray's picture for treats: a few nibbles scattered */
const TREATS_PIC = ['.......', '.C...P.', '...O...', '.P...C.', '...C...', '.O...P.', '.......'];
/** The Playroom's snacks: the game's own hand-drawn foods (docs/12_PLAYROOM.md); the last one is any of the hundred. */
const SNACKS = ['Jam heart cookie', 'treats', 'Pink donut', 'Cupcake', 'Strawberry', 'Macaron', 'Cherries', 'Cake pop', 'Chocolate chip cookie', 'Ice cream cone',
  'Cream puff', 'Gummy bear', 'Soft serve', 'Cotton candy', 'Bubble tea', 'Latte heart', 'Kitten cookie', 'Star cookie', 'Gingerbread man', 'Sundae',
  'Rainbow cake', 'Kitten teapot', 'Birthday cake', '?'];
/** the snacks a kitten can love (each kitten of the pool loves one: Room.favourite) */
const FAVS = SNACKS.filter((n) => n !== 'treats' && n !== '?');
/** this build's number (vite.config.ts: GitHub's builds; '' on the PC) */
declare const __BUILD__: string;
const BUILD = typeof __BUILD__ === 'string' && __BUILD__ ? `build ${__BUILD__}` : 'dev build';
/** The Android app's updater (android/app/src/main/java/dev/crumbkins/game/UpdaterPlugin.java). */
interface UpdaterPlugin {
  check(): Promise<{ current: number; latest: number }>;
  install(): Promise<void>;
  addListener(event: 'progress', f: (e: { fraction: number }) => void): unknown;
}

class App {
  store = (() => {
    try {
      return params.has('fresh') ? null : window.localStorage;
    } catch {
      return null;
    }
  })();
  save: Save = params.has('fresh') ? freshSave() : loadSave(this.store);
  canvas = $('gl') as HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  stage: Stage;
  audio = new AudioEngine();
  haptics = new Haptics();
  governor: Governor;
  screen: Screen = 'title';
  level: LevelData | null = null;
  ctrl: Controller | null = null;
  dir: Director | null = null;
  result: 'none' | 'win' | 'jam' = 'none';
  paused = false;
  whistleArmed = false;
  speed2x = false;
  time = 0;
  last = performance.now();
  frameMs: number[] = [];
  raf = 0;
  events: DirEvent[] = [];
  pointer: { id: number; x: number; y: number; t0: number; lane: number; row: number; peeking: boolean; moved: boolean } | null = null;
  idleAt = 0;
  tut = { on: false, step: 0, peekShown: false, booster: null as BoosterId | null };
  autoSolve: { path: number[]; next: number } | null = null;
  shelfChapter = 1;
  frozen: number | null = null;
  reducedMotion = false;
  debug = params.has('debug');
  /** the automated playthrough: no waiting for animations */
  fast = false;

  /**
   * Milestone 3, acceptance 1: from an empty save, win every level through the interface (shelf medal, lane taps,
   * the win card's next button), then check stars, boosters and that the save reads back the same.
   */
  async playthrough(): Promise<{ won: number; stars: number; boosters: Record<string, number>; saveRoundTrip: boolean; errors: string[] }> {
    this.fast = true;
    // an empty save in this browser profile (the tool runs in its own profile)
    this.store = window.localStorage;
    this.store.removeItem(SAVE_KEY);
    this.store.removeItem(BAK_KEY);
    this.save = loadSave(this.store);
    const errors: string[] = [];
    this.showShelf(1);
    ($('screen').querySelector('[data-n="1"]') as HTMLElement).click();
    let won = 0;
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      if (!this.level || this.level.n !== n || !this.ctrl || !this.dir) {
        errors.push(`level ${n}: not started (on ${this.level?.n})`);
        break;
      }
      for (const lane of this.level.solution) {
        this.tapLane(lane, 0);
        this.dir.drain(this.events);
        for (const e of this.events) {
          if (e.type === 'clear') this.onWin();
          if (e.type === 'jam') this.onJam();
        }
        this.events.length = 0;
      }
      if (this.result !== 'win') {
        errors.push(`level ${n}: not won (${this.ctrl.status})`);
        break;
      }
      won++;
      if (this.save.levels[this.level.id]?.stars !== 3) errors.push(`level ${n}: ${this.save.levels[this.level.id]?.stars} stars`);
      const next = $('cards').querySelector<HTMLElement>('[data-a="next"]');
      if (n < LEVEL_COUNT) {
        if (!next) {
          errors.push(`level ${n}: no next button`);
          break;
        }
        next.click();
      }
      if (n % 25 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    this.fast = false;
    const reread = loadSave(this.store);
    return { won, stars: totalStars(this.save), boosters: { ...this.save.boosters }, saveRoundTrip: JSON.stringify(reread) === JSON.stringify(this.save), errors };
  }

  constructor() {
    // photos kept in an old save move to their own key now, before the save is written again
    this.photos();
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('shot') });
    const forced = params.get('tier') as Tier | null;
    const setting = this.save.settings.tier;
    const tier: Tier = forced && ['low', 'mid', 'high'].includes(forced) ? forced : setting !== 'auto' ? setting : ((this.save.perf.tier as Tier) || tierFor(gpuName(this.renderer)));
    this.governor = new Governor(tier, setting === 'auto' && !forced ? this.save.perf.scale || 1 : 1);
    this.governor.enabled = setting === 'auto' && !forced && !params.has('shot');
    this.stage = new Stage(this.renderer, tier);
    // a head bonk (docs/09_JUICE_CHECKLIST.md "Head bonk, made hard to miss"): the knock with the music ducked, a squeak,
    // the other kitten's short mew, a buzz you feel
    this.stage.onBonk = () => {
      this.audio.play('sfx.bonk');
      this.audio.play('vox.squeak', { delay: 0.08 });
      // bonks thick and fast (owner, 2026-11-28: "Lots of bonking may happen and that's fine"): the duck, the mew and the
      // buzz at most once a second
      if (this.time - this.bonkAt < 1) return;
      this.bonkAt = this.time;
      this.audio.duck(-5, 0.03, 0.4, 0.5);
      this.audio.play('vox.mew.short', { delay: 0.75 });
      this.haptics.pulse([22, 40, 12]);
    };
    // a bowl kitten jumps out to join the win: a pounce each; at the first one a chirp, and half the time a short mew at
    // 0.6 s (docs/09 "Bowl kittens join the pile")
    this.stage.onWinJump = (first) => {
      this.audio.play('sfx.pounce');
      if (!first) return;
      this.audio.play('vox.chirp');
      if (Math.random() < 0.5) this.audio.play('vox.mew.short', { delay: Math.max(0, 0.6 - this.stage.winTime) });
    };
    this.applySettings();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => (document.hidden ? this.sleep() : this.wake()));
    this.bindInput();
    // in the Android app (Capacitor): hardware back, and pause/resume from the system
    const capApp = (window as unknown as { Capacitor?: { Plugins?: { App?: { addListener(ev: string, f: () => void): unknown; exitApp(): void } } } }).Capacitor?.Plugins?.App;
    if (capApp) {
      capApp.addListener('backButton', () => this.back(() => capApp.exitApp()));
      capApp.addListener('pause', () => this.sleep());
      capApp.addListener('resume', () => this.wake());
    }
    // the first touch anywhere unlocks sound and vibration (browsers refuse both before it)
    document.addEventListener('pointerdown', () => {
      this.haptics.armed = true;
      this.audio.unlock();
      // owner: the browser's address bar is in the way on a phone: full screen on the first touch
      this.fullScreen();
    }, { capture: true });
    if (this.debug) this.buildDebug();
    if (params.has('mute')) this.audio.muted = true;
    if (params.has('symbols') || params.has('cvd')) {
      this.save.settings.symbols = params.has('symbols');
      this.save.settings.cvdPalette = params.has('cvd');
      this.applySettings();
    }
    const start = Number(params.get('level') ?? 0);
    if (params.has('shot')) void this.shot(params.get('shot')!);
    else if (start) this.startLevel(start);
    else this.showTitle();
    this.raf = requestAnimationFrame((t) => this.frame(t));
    (window as unknown as { __game: App }).__game = this;
  }

  /**
   * The web app on a phone: Play goes full screen and holds portrait (the browser's bars would take a fifth of the
   * screen). Not on a PC, not in the Android app, not when it already runs from the home screen.
   */
  fullScreen(): void {
    const touch = matchMedia('(pointer: coarse)').matches;
    const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
    const inApp = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
    if (!touch || standalone || inApp || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
    document.documentElement
      .requestFullscreen({ navigationUI: 'hide' })
      .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('portrait').catch(() => {}))
      .catch(() => {});
  }

  /**
   * An iPhone browser cannot go full screen: once, on the title, a hint to add the game to the home screen (it then
   * opens full screen, manifest.webmanifest). Not in the app, not when it already runs from the home screen.
   */
  homeScreenHint(): string {
    const iphone = /iPhone|iPod/.test(navigator.userAgent);
    const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (!iphone || standalone || this.save.flags.homeHint) return '';
    return `<button class="ck-pill a2hs hit" data-a="hint">Tap <b>Share</b>, then <b>Add to Home Screen</b> ${icon('close', 16)}</button>`;
  }

  /** the in-app updater: the newer build GitHub has (0: none known), the download (0..1, -1: none), asked yet */
  private upd = { latest: 0, progress: -1, listening: false, checkedAt: -Infinity };
  /** the last head bonk's sound with its duck, mew and buzz */
  private bonkAt = -10;

  /** The Android app's updater, or null (the browser; a build without it). */
  updater(): UpdaterPlugin | null {
    return (window as unknown as { Capacitor?: { Plugins?: { Updater?: UpdaterPlugin } } }).Capacitor?.Plugins?.Updater ?? null;
  }

  /**
   * Each time the title shows, and when the app comes back to the front, the Android app asks GitHub whether a newer
   * build is out, at most once a minute (only a GitHub build asks; docs/RELEASE_PIPELINE.md). The title then shows a
   * gold button; a tap downloads it and Android asks to install it. Owner, 2026-11-28: "I'm not seeing an update button
   * now": it used to ask once a launch, and Android keeps the app alive in the background for days.
   */
  checkForUpdate(): void {
    const u = this.updater();
    if (!u || this.upd.progress >= 0) return;
    const now = performance.now() / 1000;
    if (now - this.upd.checkedAt < 60) return;
    this.upd.checkedAt = now;
    if (!this.upd.listening) {
      this.upd.listening = true;
      u.addListener('progress', (e) => {
        this.upd.progress = e.fraction;
        this.showUpdate();
      });
    }
    u.check()
      .then((r) => {
        if (r.latest > r.current) this.upd.latest = r.latest;
        this.showUpdate();
      })
      .catch(() => {});
  }

  updateButton(): string {
    if (!this.upd.latest) return '';
    const p = this.upd.progress;
    return `<button class="ck-pill update hit" data-a="update">${p >= 0 ? `Downloading ${Math.round(p * 100)}%` : `New version! Tap to update`}</button>`;
  }

  showUpdate(): void {
    const el = document.getElementById('upd');
    if (el) el.innerHTML = this.updateButton();
  }

  // ---- the Playroom (docs/12_PLAYROOM.md) ------------------------------------------------------------

  /** the room (kept while the app runs: the kittens are where they were left), the tool in the hand, the snack picked */
  room: Room | null = null;
  roomTool: RoomTool = 'hand';
  roomToy: RoomToy = 'yarn';
  /** dress-up: the kind in the hand, the next tint, the kittens a drag has dressed already */
  roomDress = 1;
  roomTint = 0;
  roomDressed = new Set<number>();
  /** the picked tool's tray is open (a second tap on the tool closes it) */
  roomTrayOpen = true;
  /** the tray drawn last time ('' none): a tray that was not there rises into view */
  roomTrayShown = '';
  roomBlowAt = -10;
  /** small pixel pictures of the foods, made once */
  pixelCache = new Map<string, string>();
  /** fingers on the table, and a pinch (two of them: zoom about their middle, drag to pan) */
  roomPointers = new Map<number, { x: number; y: number }>();
  pinch: { d0: number; z0: number; wx: number; wz: number } | null = null;
  /** where the last touch on the table was (the magnifier looks there) */
  roomLastPt: { x: number; z: number; at: number } | null = null;
  /** the last touch on the table (game time), and the five kittens nearest the camera's focus (no allocation a frame) */
  roomTouchAt = 0;
  followD = new Float64Array(5);
  followX = new Float64Array(5);
  followZ = new Float64Array(5);
  roomSnack = 0;
  /** the finger on the table: where it went down, when, the kitten under it, whether it is held or stroked */
  rp: { id: number; x: number; y: number; t0: number; kitten: Pet | null; held: boolean; moved: boolean; pending: boolean; px: number; pz: number } | null = null;
  /** taps on one kitten in a row (a pet, a hop, zoomies) */
  roomTaps = { kitten: -1, n: 0, at: -10 };
  /** a sound's last time (the room can ask for a lot at once) */
  roomSound = new Map<string, number>();
  roomRepeat = 0;
  roomSaveAt = 0;

  /** The Playroom; again: the same visit drawn anew (a change of graphics), the camera and the kittens as they were. */
  showRoom(again = false): void {
    this.leaveLevel();
    this.screen = 'room';
    const cell = cellSize(40, 40);
    const cap = this.stage.tier === 'low' ? 120 : 300;
    if (this.room && this.room.cap !== cap) {
      // the graphics tier changed with the room open: same room, toys and all; fewer kittens on low
      this.room.cap = cap;
      if (this.room.count > cap) this.room.setCount(cap);
    }
    // the worlds' sets complete: their basket colours and bowl glazes join the room's (docs/13 phase 5)
    const sets = worldsDone(this.save);
    const setColours = { basketColours: sets.map((w) => [12, 4, 2, 1, 9][w - 1]), bowlColours: sets.map((w) => 3 + w) };
    this.room?.setColours(setColours.basketColours, setColours.bowlColours);
    if (!this.room) {
      const saved = (this.save.room as { count?: number } | undefined)?.count;
      // kittens bigger than in a level's big pictures (0.5 kh there): this is where they are looked at
      this.room = new Room({ cz: LAYOUT.pictureZ, cell, kh: Math.max(0.75, kittenHeight(cell)), cap, seed: (Math.random() * 1e9) | 0, favourites: FAVS.length, ...setColours });
      // the baskets and bowls where they were left (before the kittens, who then come in round them)
      const things = (this.save.room as { things?: unknown } | undefined)?.things;
      if (things) this.room.thingsFrom(things);
      this.room.setCount(Math.min(cap, saved ?? 12), true);
      const wardrobe = (this.save.room as { dress?: number[] } | undefined)?.dress;
      if (Array.isArray(wardrobe)) this.room.dressFrom(wardrobe);
      const names = (this.save.room as { names?: string[] } | undefined)?.names;
      if (Array.isArray(names)) this.room.namesFrom(names);
    }
    const upto = unlockedUpTo(this.save, LEVEL_COUNT);
    const world = levelByNumber(Math.max(1, Math.min(LEVEL_COUNT, upto - 1))).world;
    this.room.calm = this.reducedMotion;
    this.stage.showRoom(this.room, world, again);
    html($('screen'), '');
    this.roomHud();
    if (!again) this.room.greet();
    $('ui').classList.toggle('dusk', this.room.napping);
    this.audio.startMusic(world);
    this.audio.setStems({ bed: 1, lead: 0.5, counter: 0, sparkle: 0.6 });
  }

  leaveRoom(): void {
    this.room?.endWand();
    document.getElementById('rnames')?.remove();
    this.roomPointers.clear();
    this.pinch = null;
    $('ui').classList.remove('dusk');
    this.rp = null;
    clearInterval(this.roomRepeat);
    this.audio.stop('sfx.musicbox');
    if (this.room?.music) this.room.music.playAt = -Infinity;
    this.stage.hideRoom();
    html($('screen'), '');
    this.saveRoom(true);
  }

  saveRoom(now = false): void {
    if (!this.room) return;
    this.save.room = { count: this.room.count, dress: this.room.wardrobe(), names: this.room.naming(), things: this.room.things() };
    if (now || this.time - this.roomSaveAt > 2) {
      this.roomSaveAt = this.time;
      this.persist();
    }
  }

  /** The room's bar: back and the count on top; more and fewer, the tools and nap below; the snack tray when picking. */
  roomHud(): void {
    const room = this.room!;
    const tool = (t: RoomTool, ic: IconName, col: string, label: string) =>
      `<button class="ck-btn round ${col} hit${this.roomTool === t ? ' is-picked' : ''}" data-tool="${t}" aria-label="${label}">${icon(ic)}</button>`;
    html($('top'), `<button class="ck-btn round cream small hit" data-a="home" aria-label="Back">${icon('back')}</button><span class="ck-pill room-count"><button class="ck-btn round cream small hit" data-a="less" aria-label="Fewer kittens">${icon('minus', 20)}</button><span>${icon('paw', 18)}<b id="rcount">${room.count}</b></span><button class="ck-btn round cream small hit" data-a="more" aria-label="More kittens">${icon('plus', 20)}</button></span><button class="ck-btn round cream small hit" data-a="zoom" aria-label="Zoom">${icon('zoom')}</button><button class="ck-btn round cream small hit${room.napping ? ' is-on' : ''}" data-a="nap" aria-label="Nap time">${icon('moon')}</button>`);
    html($('bar'), `${tool('hand', 'heart', 'pink', 'Pet')}${tool('snack', 'cookie', 'butter', 'Snacks')}${tool('toy', this.toyIcon(), 'mint', 'Toys')}${tool('dress', this.dressIcon(), 'grape', 'Dress up')}<button class="ck-btn round cream hit" data-a="photo" aria-label="Take a photo">${icon('camera')}</button>`);
    this.roomTray();
    const click = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!t || !this.room) return;
      this.audio.unlock();
      this.audio.play('ui.tap');
      this.haptics.pulse(8);
      if (t.dataset.a === 'home') this.showTitle();
      else if (t.dataset.a === 'zoom') this.roomZoomStep();
      else if (t.dataset.a === 'photo') this.takePhoto();
      else if (t.dataset.a === 'nap') {
        this.room.nap(!this.room.napping);
        t.classList.toggle('is-on', this.room.napping);
        // the lights go down for nap time
        $('ui').classList.toggle('dusk', this.room.napping);
        this.audio.setStems(this.room.napping ? { bed: 0.6, lead: 0, counter: 0, sparkle: 0.3 } : { bed: 1, lead: 0.5, counter: 0, sparkle: 0.6 });
      } else if (t.dataset.tool) {
        const next = t.dataset.tool as RoomTool;
        // the picked tool again: its tray opens or closes
        this.roomTrayOpen = next === this.roomTool ? !this.roomTrayOpen : true;
        if (next !== this.roomTool) this.room.endWand();
        this.roomTool = next;
        for (const b of $('bar').querySelectorAll<HTMLElement>('[data-tool]')) b.classList.toggle('is-picked', b.dataset.tool === this.roomTool);
        this.roomTray();
      }
    };
    $('top').onclick = (e) => {
      // more and fewer are held down (pointer events below), not clicked
      const t = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (t?.dataset.a === 'home' || t?.dataset.a === 'nap' || t?.dataset.a === 'zoom') click(e);
    };
    $('bar').onclick = click;
    // more and fewer: one a tap; held, five a second, then twenty
    for (const b of $('top').querySelectorAll<HTMLElement>('[data-a="more"], [data-a="less"]')) {
      const step = b.dataset.a === 'more' ? 1 : -1;
      const stop = () => clearInterval(this.roomRepeat);
      b.onpointerdown = (e) => {
        e.preventDefault();
        this.audio.unlock();
        this.roomAdd(step);
        let n = 0;
        clearInterval(this.roomRepeat);
        this.roomRepeat = window.setInterval(() => {
          n++;
          if (n >= 4) this.roomAdd(step * (n > 9 ? 4 : 1));
        }, 100);
      };
      b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
    }
    this.showHud();
  }

  roomAdd(step: number): void {
    const room = this.room;
    if (!room) return;
    const before = room.count;
    room.setCount(before + step);
    if (room.count === before) {
      this.audio.play('ui.locked');
      return;
    }
    this.audio.play(step > 0 ? 'ui.tap' : 'ui.back');
    this.haptics.pulse(6);
    const c = document.getElementById('rcount');
    if (c) c.textContent = String(room.count);
    this.saveRoom();
  }

  toyIcon(): IconName {
    return TOYS.find((o) => o.id === this.roomToy)?.icon ?? 'yarn';
  }
  dressIcon(): IconName {
    return DRESSES.find((o) => o.kind === this.roomDress)?.icon ?? 'bow';
  }

  /**
   * The tray above the bar for the tool in the hand: the foods as tiny pixel pictures (a strip of two rows that
   * scrolls), the toys, the dress-up. Picking a toy or a dress closes its tray; the bar's button then shows it.
   */
  roomTray(): void {
    const t = this.roomTool;
    if (t === 'hand' || !this.roomTrayOpen) {
      this.roomTrayShown = '';
      this.photoThumb();
      return;
    }
    const rise = this.roomTrayShown !== t;
    this.roomTrayShown = t;
    let items = '';
    if (t === 'snack') {
      items = SNACKS.map((name, i) => {
        const lv = name === '?' || name === 'treats' ? null : LEVELS.find((l) => l.name === name);
        const pic = lv ? `<img src="${this.pixelImg(name, lv.rows)}" alt="">` : name === 'treats' ? `<img src="${this.pixelImg('treats', TREATS_PIC)}" alt="">` : `<span class="room-any">?</span>`;
        const label = name === '?' ? 'Surprise' : name === 'treats' ? 'Treats' : name;
        return `<button class="room-snack hit${i === this.roomSnack ? ' is-on' : ''}" data-snack="${i}" aria-label="${label}">${pic}</button>`;
      }).join('');
    } else if (t === 'toy') {
      items = TOYS.map((o) => `<button class="room-snack room-icon hit${o.id === this.roomToy ? ' is-on' : ''}" data-toy="${o.id}" aria-label="${o.label}">${icon(o.icon)}</button>`).join('');
    } else {
      items = DRESSES.map((o) => `<button class="room-snack room-icon hit${o.kind === this.roomDress ? ' is-on' : ''}" data-dress="${o.kind}" aria-label="${o.label}">${icon(o.icon)}</button>`).join('');
    }
    // the dress-up tray (thirteen) in two rows of smaller tiles
    html($('screen'), `<div class="room-tray${t === 'snack' ? ' scroll' : t === 'dress' ? ' many' : ''}${rise ? ' rise' : ''}">${items}</div>`);
    $('screen').onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      this.audio.play('ui.tap');
      this.haptics.pulse(6);
      if (b.dataset.snack) {
        this.roomSnack = Number(b.dataset.snack);
        for (const x of $('screen').querySelectorAll<HTMLElement>('button')) x.classList.toggle('is-on', x === b);
        return;
      }
      if (b.dataset.toy) {
        if (this.roomToy === 'wand') this.room?.endWand();
        this.roomToy = b.dataset.toy as RoomToy;
      } else if (b.dataset.dress) this.roomDress = Number(b.dataset.dress);
      const tool = $('bar').querySelector<HTMLElement>(`[data-tool="${this.roomTool}"]`);
      if (tool) tool.innerHTML = icon(this.roomTool === 'toy' ? this.toyIcon() : this.dressIcon());
      this.roomTrayOpen = false;
      this.roomTray();
    };
  }

  /** A picture's rows as a small pixel image (a data URL, made once per food). */
  pixelImg(key: string, rows: string[]): string {
    const got = this.pixelCache.get(key);
    if (got) return got;
    const w = rows[0].length;
    const h = rows.length;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return '';
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = LETTERS.indexOf(rows[y][x]);
        if (k <= 0) continue;
        g.fillStyle = `#${FLAVOURS[k].block.toString(16).padStart(6, '0')}`;
        g.fillRect(x, y, 1, 1);
      }
    }
    const url = c.toDataURL('image/png');
    this.pixelCache.set(key, url);
    return url;
  }

  /** The magnifier: 1x, 2x, 3x, then back to the whole table; it looks where the last touch was (or at the kittens). */
  roomZoomStep(): void {
    const room = this.room;
    if (!room) return;
    const z = this.stage.roomZoom;
    const next = z < 1.5 ? 2 : z < 2.5 ? 3 : 1;
    // a zoom holds where it looks for a moment before the camera follows the kittens
    this.roomTouchAt = this.time;
    let fx = this.stage.roomFx;
    let fz = this.stage.roomFz;
    if (z < 1.5) {
      const lp = this.roomLastPt;
      if (lp && this.time - lp.at < 20) {
        fx = lp.x;
        fz = lp.z;
      } else if (room.kittens.length) {
        fx = fz = 0;
        for (const p of room.kittens) {
          fx += p.x;
          fz += p.z;
        }
        fx /= room.kittens.length;
        fz /= room.kittens.length;
      }
    }
    this.stage.roomView(next, fx, fz);
  }

  /** World units a screen pixel covers on the table at zoom 1 (across; down the screen it is longer, by the tilt). */
  roomUnits(): number {
    return (2 * LAYOUT.distance * Math.tan(((LAYOUT.hFovDeg / 2) * Math.PI) / 180)) / innerWidth;
  }

  /** Two fingers down: what the first was doing stops (a carried kitten is put down, the wand goes); a pinch begins. */
  pinchStart(): void {
    const room = this.room;
    if (!room) return;
    const rp = this.rp;
    if (rp?.held && rp.kitten) room.letGo(rp.kitten);
    this.rp = null;
    room.endWand();
    const [a, b] = [...this.roomPointers.values()];
    const z = this.stage.roomZoom;
    const u = this.roomUnits() / z;
    const mx = (a.x + b.x) / 2 - innerWidth / 2;
    const my = (a.y + b.y) / 2 - innerHeight / 2;
    // the point of the table between the fingers (the screen's middle is the camera's focus)
    this.pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: z, wx: this.stage.roomFx + mx * u, wz: this.stage.roomFz + (my * u) / 0.8 };
  }

  pinchMove(): void {
    const pz = this.pinch;
    if (!pz || this.roomPointers.size < 2) return;
    const [a, b] = [...this.roomPointers.values()];
    const zoom = Math.max(1, Math.min(3, (pz.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / pz.d0));
    // that point stays between the fingers as they spread, close and move
    const u = this.roomUnits() / zoom;
    const mx = (a.x + b.x) / 2 - innerWidth / 2;
    const my = (a.y + b.y) / 2 - innerHeight / 2;
    this.stage.roomView(zoom, pz.wx - mx * u, pz.wz - (my * u) / 0.8);
  }

  /** Up close and left alone a while: the camera drifts after the kittens nearest its focus, so they stay in view. */
  roomFollow(dt: number): void {
    const room = this.room;
    const st = this.stage;
    if (!room || st.roomZoom < 1.3 || this.roomPointers.size || room.napping || this.time - this.roomTouchAt < 3) return;
    const fx = st.roomFx;
    const fz = st.roomFz;
    const D = this.followD;
    const X = this.followX;
    const Z = this.followZ;
    D.fill(Infinity);
    for (const p of room.kittens) {
      if (p.act === 'leave' || p.act === 'enter') continue;
      const d = (p.x - fx) ** 2 + (p.z - fz) ** 2;
      if (d >= D[4]) continue;
      let k = 4;
      while (k > 0 && D[k - 1] > d) {
        D[k] = D[k - 1];
        X[k] = X[k - 1];
        Z[k] = Z[k - 1];
        k--;
      }
      D[k] = d;
      X[k] = p.x;
      Z[k] = p.z;
    }
    let n = 0;
    let sx = 0;
    let sz = 0;
    for (let k = 0; k < 5; k++) {
      if (D[k] === Infinity) continue;
      n++;
      sx += X[k];
      sz += Z[k];
    }
    if (!n) return;
    const e = Math.min(1, dt * 0.8);
    st.roomView(st.roomZoom, fx + (sx / n - fx) * e, fz + (sz / n - fz) * e);
  }

  /** The name card: type a name or roll one; OK names the kitten, the cross takes its name away. */
  nameCard(k: Pet): void {
    const roll = () => KITTEN_NAMES[Math.floor(Math.random() * KITTEN_NAMES.length)];
    const wrap = this.openCard(
      `<div class="ck-title">${icon('tag', 22)} Name this kitten</div>
       ${this.favRow(k)}
       <div class="row name-row"><input id="kname" class="name-input" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(k.name)}" placeholder="${esc(roll())}"><button class="ck-btn round butter" data-a="dice" aria-label="Pick a name">${icon('dice')}</button></div>
       <div class="row"><button class="ck-btn round cream" data-a="clear" aria-label="No name">${icon('close')}</button><button class="ck-btn big mint" data-a="ok">${icon('check')}</button></div>`,
      (a) => {
        const input = document.getElementById('kname') as HTMLInputElement | null;
        if (!input || !this.room) return;
        if (a === 'dice') {
          input.value = roll();
          return;
        }
        this.room.rename(k, a === 'clear' ? '' : (input.value.trim() || input.placeholder));
        this.roomNameAt.set(k.id, this.time);
        this.saveRoom(true);
        this.closeCard();
      },
    );
    const input = wrap.querySelector<HTMLInputElement>('#kname');
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') wrap.querySelector<HTMLElement>('[data-a="ok"]')?.click();
    });
  }

  /** The kitten's favourite snack, with its picture, for its name card (docs/13 phase 4). */
  favRow(k: Pet): string {
    const i = this.room?.favourite(k) ?? -1;
    const food = i >= 0 ? LEVELS.find((l) => l.name === FAVS[i]) : undefined;
    if (!food) return '';
    return `<div class="fav-row">${icon('heart', 18)} Loves <img class="fav-pic" src="${this.pixelImg(food.name, food.rows)}" alt=""> <b>${esc(food.name.toLowerCase())}</b></div>`;
  }

  /** when each kitten was last named or petted (its name shows for a moment) */
  roomNameAt = new Map<number, number>();
  /** this frame's name labels (x, bottom, half width each), their widths by name, a line's height, each one's lift */
  roomNameBox: number[] = [];
  roomNameW = new Map<string, number>();
  roomNameH = 20;
  roomNameLift = new Map<number, number>();

  levelNameLift = new Map<number, number>();

  /**
   * A named kitten out of its bowl in a level: its name over it a moment (Stage.nameTags; none: all hidden). A name on
   * top of another goes up a line, easing there (as in the Playroom).
   */
  levelNames(): void {
    const n = this.stage.nameCount;
    let box = document.getElementById('lnames');
    if (!box) {
      if (!n) return;
      box = document.createElement('div');
      box.id = 'lnames';
      $('ui').prepend(box);
    }
    if (!n) this.levelNameLift.clear();
    const boxes = this.roomNameBox;
    boxes.length = 0;
    for (let i = 0; i < n; i++) {
      const g = this.stage.nameTags[i];
      const s = this.stage.project(g.x, g.y, g.z, innerWidth, innerHeight);
      let el = box.children[i] as HTMLElement | undefined;
      if (!el) {
        el = document.createElement('span');
        el.className = 'room-name';
        box.appendChild(el);
      }
      if (el.textContent !== g.name) el.textContent = g.name;
      el.style.display = '';
      let w = this.roomNameW.get(g.name);
      if (w === undefined) {
        w = el.offsetWidth;
        this.roomNameH = el.offsetHeight + 2;
        this.roomNameW.set(g.name, w);
      }
      let y = s.y;
      for (let tries = 0; tries < 4; tries++) {
        let hit = false;
        for (let j = 0; j < boxes.length && !hit; j += 3) hit = Math.abs(boxes[j] - s.x) < boxes[j + 2] + w / 2 && Math.abs(boxes[j + 1] - y) < this.roomNameH;
        if (!hit) break;
        y -= this.roomNameH;
      }
      boxes.push(s.x, y, w / 2);
      const was = this.levelNameLift.get(g.id);
      const lift = was === undefined ? y - s.y : was + (y - s.y - was) * 0.25;
      this.levelNameLift.set(g.id, lift);
      el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y + lift)}px) translate(-50%, -100%)`;
      el.style.opacity = g.alpha >= 0.99 ? '' : g.alpha.toFixed(2);
    }
    for (let i = n; i < box.children.length; i++) (box.children[i] as HTMLElement).style.display = 'none';
  }

  /** Names over the kittens: all of them up close (zoom 1.6 and more), else a moment after a pet or a naming. */
  roomNames(): void {
    const room = this.room!;
    let box = document.getElementById('rnames');
    if (!box) {
      box = document.createElement('div');
      box.id = 'rnames';
      $('ui').prepend(box); // under the room's buttons
    }
    // up close every name shows (fading in round 1.5x); further out a name shows for a moment after a pet, then fades
    const close = Math.min(1, Math.max(0, (this.stage.roomZoom - 1.45) / 0.25));
    const boxes = this.roomNameBox;
    boxes.length = 0;
    let n = 0;
    for (const p of room.kittens) {
      if (!p.name || p.act === 'leave') continue;
      if (p.heartAt > room.time - 0.05) this.roomNameAt.set(p.id, this.time);
      const since = this.time - (this.roomNameAt.get(p.id) ?? -10);
      const alpha = Math.max(close, since < 2.1 ? 1 : 1 - (since - 2.1) / 0.4);
      if (alpha <= 0.01) continue;
      const s = this.stage.project(p.x, p.y + room.kh * 1.3, p.z, innerWidth, innerHeight);
      if (s.x < -40 || s.y < -20 || s.x > innerWidth + 40 || s.y > innerHeight + 20) continue;
      let el = box.children[n] as HTMLElement | undefined;
      if (!el) {
        el = document.createElement('span');
        el.className = 'room-name';
        box.appendChild(el);
      }
      if (el.textContent !== p.name) el.textContent = p.name;
      el.style.display = '';
      let w = this.roomNameW.get(p.name);
      if (w === undefined) {
        w = el.offsetWidth;
        this.roomNameH = el.offsetHeight + 2;
        this.roomNameW.set(p.name, w);
      }
      // a name on top of another (kittens in a pile) goes up a line, a few lines at most
      let y = s.y;
      for (let tries = 0; tries < 4; tries++) {
        let hit = false;
        for (let i = 0; i < boxes.length && !hit; i += 3) hit = Math.abs(boxes[i] - s.x) < boxes[i + 2] + w / 2 && Math.abs(boxes[i + 1] - y) < this.roomNameH;
        if (!hit) break;
        y -= this.roomNameH;
      }
      boxes.push(s.x, y, w / 2);
      const was = this.roomNameLift.get(p.id);
      const lift = was === undefined ? y - s.y : was + (y - s.y - was) * 0.25;
      this.roomNameLift.set(p.id, lift);
      el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y + lift)}px) translate(-50%, -100%)`;
      el.style.opacity = alpha >= 0.99 ? '' : alpha.toFixed(2);
      n++;
    }
    for (let i = n; i < box.children.length; i++) (box.children[i] as HTMLElement).style.display = 'none';
  }

  private photoList: Photo[] | null = null;

  /**
   * The photos kept in the game (newest last). They live under their own key, not in the save (which is written
   * twice, the save and its backup): the save must never fail to be written because of them. Photos from before are
   * moved out of the save the first time.
   */
  photos(): Photo[] {
    if (this.photoList) return this.photoList;
    const ok = (p: unknown): p is Photo => !!p && typeof (p as Photo).data === 'string' && Number.isFinite((p as Photo).at);
    let list: Photo[] = [];
    try {
      const raw = JSON.parse(this.store?.getItem(PHOTO_KEY) ?? '[]') as unknown;
      if (Array.isArray(raw)) list = raw.filter(ok);
    } catch {
      list = [];
    }
    const old = this.save.photos;
    if (Array.isArray(old)) {
      for (const p of old) if (ok(p) && !list.some((q) => q.at === p.at)) list.push(p);
      list.sort((a, b) => a.at - b.at);
      list = list.slice(-PHOTOS);
      // the save without them, over the backup too (it held them as well), then the photos under their own key
      delete this.save.photos;
      try {
        const json = JSON.stringify(this.save);
        this.store?.setItem(SAVE_KEY, json);
        this.store?.setItem(BAK_KEY, json);
      } catch {
        /* written again at the next persist */
      }
      this.photoList = list;
      this.keepPhotos();
    }
    this.photoList = list;
    return list;
  }

  /** The photos changed: kept under their own key, in their room (see keepPhotos). */
  setPhotos(list: Photo[]): void {
    this.photoList = list;
    this.keepPhotos();
  }

  /**
   * Writes the photos. Past their room (or when the storage is full): first the oldest decorated photo lets go of its
   * first self (it stays as decorated), then the oldest photo goes, until they fit.
   */
  private keepPhotos(): void {
    const list = this.photoList;
    if (!list || !this.store) return;
    for (;;) {
      const json = JSON.stringify(list);
      if (json.length <= PHOTO_ROOM) {
        try {
          this.store.setItem(PHOTO_KEY, json);
          return;
        } catch {
          /* the storage is full: make room as below */
        }
      }
      const old = list.find((p) => p.orig);
      if (old) {
        delete old.orig;
        delete old.deco;
      } else if (list.length) list.shift();
      else return;
    }
  }

  /** Click: a flash, a shutter, the picture into the album (the oldest goes past twelve). */
  takePhoto(): void {
    const flash = document.createElement('div');
    flash.className = 'flash';
    $('ui').appendChild(flash);
    setTimeout(() => flash.remove(), 450);
    this.audio.play('sfx.reveal');
    this.haptics.pulse(12);
    this.stage.snapshot((data) => {
      this.setPhotos(this.photos().concat([{ at: Date.now(), data }]).slice(-PHOTOS));
      if (this.screen === 'room' && (this.roomTool === 'hand' || !this.roomTrayOpen)) this.photoThumb();
    });
  }

  /** The newest photo, small, above the bar (it opens the album), when no tray is open. */
  photoThumb(): void {
    const last = this.photos().at(-1);
    html($('screen'), last ? `<button class="photo-thumb hit" data-album="1" aria-label="Photos"><img src="${last.data}" alt=""></button>` : '');
    $('screen').onclick = (e) => {
      if (!(e.target as HTMLElement).closest('[data-album]')) return;
      this.audio.play('ui.tap');
      this.albumCard();
    };
  }

  /** The album: the photos, newest first; one tapped is shown big, to keep (on the web) or let go. */
  albumCard(show = -1): void {
    const list = this.photos();
    const inApp = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
    if (!list.length) {
      this.closeCard();
      return;
    }
    const inner =
      show >= 0 && list[show]
        ? `<img class="photo-big" src="${list[show].data}" alt="">
           <div class="row"><button class="ck-btn round cream" data-a="grid" aria-label="All photos">${icon('back')}</button>${inApp ? '' : `<a class="ck-btn round sky" data-a="save" href="${list[show].data}" download="kitten-snacks-${list[show].at}.jpg" aria-label="Save">${icon('download')}</a>`}<button class="ck-btn round butter" data-a="deco" aria-label="Decorate">${icon('sticker')}</button><button class="ck-btn round coral" data-a="del" aria-label="Delete">${icon('trash')}</button></div>`
        : `<div class="ck-title">${icon('camera', 22)} Photos</div>
           <div class="photo-grid">${list.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => `<button class="photo-cell hit" data-a="show" data-i="${i}"><img src="${p.data}" alt=""></button>`).join('')}</div>
           <div class="row"><button class="ck-btn round cream" data-a="close" aria-label="Close">${icon('close')}</button></div>`;
    this.openCard(inner, (a, el) => {
      if (a === 'show') this.albumCard(Number(el.dataset.i));
      else if (a === 'grid') this.albumCard();
      else if (a === 'deco') this.decorateCard(show);
      else if (a === 'del') {
        this.setPhotos(list.filter((_, i) => i !== show));
        this.albumCard();
        if (this.screen === 'room') this.roomTray();
      } else if (a === 'close') this.closeCard();
    }, true);
  }

  /**
   * Decorate photo `show` (docs/13 phase 4): a tray of stickers (one picked: a tap on the photo puts it there, a drag
   * moves one, a tap on one takes it off) and a tray of frames. Done: baked over the photo, its first self kept, so it
   * can be decorated again from the start; nothing left on it: the photo as it was.
   */
  decorateCard(show: number): void {
    const ph = this.photos()[show];
    if (!ph) {
      this.albumCard();
      return;
    }
    const deco = decoFrom(ph.deco);
    let ed: Decorator | null = null;
    const pick = (el: HTMLElement) => el.parentElement?.querySelectorAll('.deco-pick').forEach((b) => b.classList.toggle('is-on', b === el));
    const kinds = [...STICKERS.map((_, k) => k), ...stickersHad(this.save).map((k) => STICKERS.length + k)];
    const nameOf = (k: number) => (k < STICKERS.length ? STICKERS[k] : EXTRAS[k - STICKERS.length]);
    const stickers = kinds.map((k, i) => `<button class="deco-pick hit${i === 0 ? ' is-on' : ''}" data-a="dsticker" data-k="${k}" aria-label="${nameOf(k)} sticker"><canvas width="64" height="64"></canvas></button>`).join('');
    const frames = FRAMES.map((n, k) => `<button class="deco-pick frame hit${k === deco.frame ? ' is-on' : ''}" data-a="dframe" data-k="${k}" aria-label="${k ? n + ' frame' : 'No frame'}"><canvas width="48" height="64"></canvas></button>`).join('');
    const wrap = this.openCard(
      `<div class="ck-title">${icon('sticker', 22)} Decorate</div>
       <canvas class="deco-photo"></canvas>
       <div class="deco-tray">${stickers}</div>
       <div class="deco-tray">${frames}</div>
       <div class="row"><button class="ck-btn round cream" data-a="dcancel" aria-label="Cancel">${icon('close')}</button><button class="ck-btn big mint" data-a="ddone" aria-label="Done">${icon('check')}</button></div>`,
      (a, el) => {
        if (a === 'dcancel') {
          this.albumCard(show);
          return;
        }
        if (!ed) return;
        if (a === 'dsticker') {
          ed.pick = Number(el.dataset.k);
          pick(el);
        } else if (a === 'dframe') {
          ed.deco.frame = Number(el.dataset.k);
          ed.draw();
          pick(el);
        } else if (a === 'ddone') {
          const list = this.photos();
          const p = list.find((q) => q.at === ph.at);
          if (p) {
            const orig = p.orig ?? p.data;
            if (plain(ed.deco)) {
              p.data = orig;
              delete p.orig;
              delete p.deco;
            } else {
              p.orig = orig;
              p.data = ed.bake();
              p.deco = ed.deco;
            }
            this.setPhotos(list);
          }
          this.audio.play('sfx.shimmer');
          this.albumCard(show);
        }
      },
      true,
    );
    // the trays' little stickers and frames
    wrap.querySelectorAll<HTMLCanvasElement>('[data-a="dsticker"] canvas').forEach((c, i) => {
      const g = c.getContext('2d');
      if (g) drawSticker(g, kinds[i], 32, 33, 21, 0);
    });
    wrap.querySelectorAll<HTMLCanvasElement>('[data-a="dframe"] canvas').forEach((c, k) => {
      const g = c.getContext('2d');
      if (!g) return;
      g.fillStyle = '#f6ead9';
      g.fillRect(0, 0, 48, 64);
      drawFrame(g, k, 48, 64, 2.4);
    });
    const img = new Image();
    img.onload = () => {
      const cv = wrap.querySelector<HTMLCanvasElement>('.deco-photo');
      if (!cv) return;
      cv.width = img.naturalWidth;
      cv.height = img.naturalHeight;
      ed = new Decorator(cv, img, deco, (what) => {
        this.audio.play(what === 'off' ? 'ui.back' : what === 'put' ? 'sfx.pop' : 'ui.tap');
        this.haptics.pulse(6);
      });
    };
    img.src = ph.orig ?? ph.data;
  }

  /** The next dress's tint (they take turns: a room of colours). */
  nextTint(): number {
    this.roomTint = (this.roomTint + 1) % 6;
    return this.roomTint;
  }

  /** The snack picked (a surprise: any of the hundred hand-drawn foods). */
  roomFood(): LevelData {
    const name = SNACKS[this.roomSnack];
    if (name === '?') return LEVELS[Math.floor(Math.random() * Math.min(100, LEVELS.length))];
    return LEVELS.find((l) => l.name === name) ?? LEVELS[0];
  }

  roomDown(e: PointerEvent): void {
    const room = this.room;
    if (!room) return;
    this.roomPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.roomPointers.size >= 2) {
      if (!this.pinch) this.pinchStart();
      return;
    }
    this.roomTouchAt = this.time;
    if (this.rp || this.pinch) return;
    const pt = this.stage.tablePoint(e.clientX, e.clientY, innerWidth, innerHeight);
    if (!pt) return;
    this.roomLastPt = { x: pt.x, z: pt.z, at: this.time };
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events have no pointer to capture */
    }
    // a tool's action waits a moment (roomStart): a second finger now is a pinch, and calls it off
    this.rp = { id: e.pointerId, x: e.clientX, y: e.clientY, t0: performance.now() / 1000, kitten: null, held: false, moved: false, pending: this.roomTool !== 'hand', px: pt.x, pz: pt.z };
    if (this.roomTool === 'hand') this.rp.kitten = room.pick(pt.x, pt.z, 0.5);
  }

  /** The tool's action where the finger went down (a moment late, or at once when it moves or lifts). */
  roomStart(): void {
    const room = this.room;
    const rp = this.rp;
    if (!room || !rp || !rp.pending) return;
    rp.pending = false;
    const pt = { x: rp.px, z: rp.pz };
    if (this.roomTool === 'snack') {
      let ok: boolean;
      if (SNACKS[this.roomSnack] === 'treats') ok = room.scatterTreats(pt.x, pt.z);
      else {
        const food = this.roomFood();
        ok = room.dropSnack(food.rows, food.materials, pt.x, pt.z, FAVS.indexOf(food.name));
      }
      if (!ok) this.audio.play('ui.locked');
      return;
    }
    if (this.roomTool === 'toy') {
      if (this.roomToy === 'yarn') room.rollBall(pt.x, pt.z);
      else if (this.roomToy === 'mouse') room.rollBall(pt.x, pt.z, BALL_MOUSE);
      else if (this.roomToy === 'basket' || this.roomToy === 'box') {
        if (!room.toggleBasket(pt.x, pt.z, this.roomToy === 'box')) this.audio.play('ui.locked');
      } else if (this.roomToy === 'music') {
        if (!room.toggleMusic(pt.x, pt.z)) this.audio.play('ui.locked');
      } else if (this.roomToy === 'milk') {
        if (!room.toggleBowl(pt.x, pt.z)) this.audio.play('ui.locked');
      } else if (this.roomToy === 'wand') {
        room.setWand(pt.x, pt.z);
        this.audio.play('sfx.reveal');
      } else {
        room.blowBubbles(pt.x, pt.z);
        this.roomBlowAt = this.time;
        this.audio.play('sfx.shimmer', { gain: 0.7 });
      }
      return;
    }
    if (this.roomTool === 'dress') {
      this.roomDressed.clear();
      const k = room.pick(pt.x, pt.z, 0.5);
      if (k && this.roomDress === NAME_TAG) {
        this.nameCard(k);
        return;
      }
      if (k) {
        this.roomDressed.add(k.id);
        room.dress(k, this.roomDress, this.nextTint());
      }
    }
  }

  roomMove(e: PointerEvent): void {
    if (this.roomPointers.has(e.pointerId)) {
      this.roomPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.roomTouchAt = this.time;
    }
    if (this.pinch) {
      this.pinchMove();
      return;
    }
    const room = this.room;
    const rp = this.rp;
    if (!room || !rp || rp.id !== e.pointerId) return;
    const pt = this.stage.tablePoint(e.clientX, e.clientY, innerWidth, innerHeight);
    if (!pt) return;
    if (Math.hypot(e.clientX - rp.x, e.clientY - rp.y) > TUNING.slop) rp.moved = true;
    if (rp.pending && rp.moved) this.roomStart();
    // the tap's own action has not happened yet: a wobble of the finger is not a drag (it put a bow on, then the tap
    // took it off again: owner, 2026-11-28 "I seem to have to double tap the kittens to get the bowtie to stay")
    if (rp.pending) return;
    if (this.roomTool === 'toy' && this.roomToy === 'wand') room.setWand(pt.x, pt.z);
    else if (this.roomTool === 'toy' && this.roomToy === 'bubbles') {
      // a drag blows a trail of them (the room keeps at most 30 in the air)
      if (this.time - this.roomBlowAt > 0.22) {
        this.roomBlowAt = this.time;
        room.blowBubbles(pt.x, pt.z);
      }
    } else if (this.roomTool === 'dress' && this.roomDress !== NAME_TAG) {
      // a drag over the crowd dresses every kitten it passes (only puts on)
      const k = room.pick(pt.x, pt.z, 0.45);
      if (k && !this.roomDressed.has(k.id)) {
        this.roomDressed.add(k.id);
        room.dress(k, this.roomDress, this.nextTint(), true);
      }
    } else if (this.roomTool === 'hand') {
      if (rp.held && rp.kitten) room.carry(rp.kitten, pt.x, pt.z);
      else if (rp.moved) room.stroke(pt.x, pt.z);
    }
  }

  roomUp(e: PointerEvent): void {
    this.roomPointers.delete(e.pointerId);
    if (this.pinch) {
      // the pinch is over when every finger is off (one left behind does nothing)
      if (!this.roomPointers.size) this.pinch = null;
      return;
    }
    const room = this.room;
    const rp = this.rp;
    if (!room || !rp || rp.id !== e.pointerId) return;
    if (rp.pending && e.type === 'pointerup') this.roomStart();
    this.rp = null;
    if (this.roomTool === 'toy' && this.roomToy === 'wand') {
      room.endWand();
      return;
    }
    if (this.roomTool !== 'hand') return;
    if (rp.held && rp.kitten) {
      room.letGo(rp.kitten);
      return;
    }
    if (rp.moved || e.type !== 'pointerup') return;
    const k = rp.kitten;
    if (!k) {
      const pt = this.stage.tablePoint(e.clientX, e.clientY, innerWidth, innerHeight);
      if (pt) {
        room.call(pt.x, pt.z);
        this.stage.fxAt('fx.tap', pt.x, 0.05, pt.z, 0xffffff, 0.8);
      }
      return;
    }
    // a pet; quickly again on the same kitten: a happy hop; a third time: zoomies
    const tp = this.roomTaps;
    const now = performance.now() / 1000;
    if (tp.kitten === k.id && now - tp.at < 0.45) tp.n++;
    else tp.n = 1;
    tp.kitten = k.id;
    tp.at = now;
    if (tp.n === 1) room.pet(k);
    else room.hop(k, tp.n >= 3);
  }

  /** A finger held still on a kitten picks it up. */
  roomHold(): void {
    const rp = this.rp;
    if (rp?.pending && performance.now() / 1000 - rp.t0 >= 0.09) this.roomStart();
    if (!rp || rp.held || rp.moved || !rp.kitten || this.roomTool !== 'hand' || !this.room) return;
    if (performance.now() / 1000 - rp.t0 < TUNING.peekHold) return;
    rp.held = true;
    this.room.lift(rp.kitten);
  }

  /** What happened in the room: sounds (not too many at once), effects, buzzes. */
  roomEvents(): void {
    const room = this.room!;
    const kh = room.kh;
    const play = (id: string, gap: number, delay = 0) => {
      const last = this.roomSound.get(id) ?? -10;
      if (this.time - last < gap) return;
      this.roomSound.set(id, this.time);
      this.audio.play(id, { delay });
    };
    for (const e of room.events) {
      switch (e.type) {
        case 'pop': {
          const color = LETTERS.indexOf(e.letter);
          const mat = room.materials[e.letter] ?? 'frosting';
          this.stage.pop(e.cx, e.cy, color, mat, false);
          play(`sfx.eat.${mat}`, 0.06);
          if (Math.random() < 0.2) play('sfx.nom', 0.25);
          break;
        }
        case 'land':
          this.stage.roomPicture(e.cells);
          this.stage.fxAt('fx.land', e.x, 0.05, e.z, 0xffffff, 1.4);
          this.stage.fxAt('fx.sparkle', e.x, 0.8, e.z, 0xffffff, 1.2);
          play('sfx.basket.land', 0.1);
          play('sfx.treat', 0.2, 0.08);
          this.haptics.pulse(14);
          break;
        case 'crumble':
          this.stage.roomCrumble(e.cells);
          play('sfx.pop', 0.1);
          break;
        case 'heart':
          this.stage.fxAt('fx.heart', e.x, kh * 1.25, e.z, 0xff7fb0, e.big ? 0.95 : 0.6);
          break;
        case 'zzz':
          this.stage.fxAt('fx.zzz', e.x, kh * 0.9, e.z, 0xffffff, 0.7);
          break;
        case 'bonk':
          this.stage.fxAt('fx.bonk', e.x, kh * 0.7, e.z, 0xffffff, 0.9);
          this.stage.fxAt('fx.heart', e.x, kh * 1.4, e.z, 0xff9ec8, 0.7);
          play('sfx.bonk', 0.4);
          play('vox.squeak', 0.4, 0.08);
          this.haptics.pulse([18, 40, 10]);
          break;
        case 'wind':
          // a ratchet: the key wound, click by click
          play('sfx.mouse.wind', 0.3);
          this.stage.fxAt('fx.sparkle', e.x, 0.3, e.z, 0xfff1a6, 0.6);
          this.haptics.pulse(8);
          break;
        case 'bat':
          this.stage.fxAt('fx.sparkle', e.x, 0.25, e.z, 0xffd6f0, 0.5);
          play('sfx.pounce', 0.08);
          if (Math.random() < 0.3) play('vox.chirp', 0.3);
          break;
        case 'sparkle':
          this.stage.fxAt('fx.sparkle', e.x, 0.4, e.z, 0xffffff, 0.9);
          break;
        case 'bowl':
          if (e.on) {
            // a bowl of milk: it lands with a clink, or fills again with a splash
            this.stage.fxAt('fx.sparkle', e.x, 0.35, e.z, 0xffffff, e.refill ? 1.1 : 0.8);
            if (!e.refill) this.stage.fxAt('fx.land', e.x, 0.05, e.z, 0xffffff, 1);
            play(e.refill ? 'sfx.eat.cream' : 'sfx.treat', 0.1);
            play('vox.chirp', 0.3, 0.2);
            this.haptics.pulse(10);
          } else {
            this.stage.fxAt('fx.poof', e.x, 0.3, e.z);
            play('ui.back', 0.1);
          }
          this.saveRoom();
          break;
        case 'basket':
          if (e.on) {
            this.stage.fxAt('fx.land', e.x, 0.05, e.z, 0xffffff, 1.6);
            this.stage.fxAt('fx.sparkle', e.x, 0.7, e.z, 0xffffff, 1);
            play('sfx.basket.land', 0.1);
            this.haptics.pulse(12);
          } else {
            this.stage.fxAt('fx.poof', e.x, 0.5, e.z);
            play('ui.back', 0.1);
          }
          this.saveRoom();
          break;
        case 'fav':
          // its favourite snack: a happy dance, a trill and a twinkle
          play('vox.trill', 0.3, 0.1);
          play('sfx.shimmer', 0.3);
          this.stage.fxAt('fx.sparkle', e.x, kh * 1.1, e.z, 0xfff1a6, 0.8);
          break;
        case 'music':
          // the music box (docs/13 phase 3): it lands and plays (the ratchet, then the lullaby); a tap while it plays puts
          // it away; a tap once it has run down winds it again
          if (e.what === 'placed') {
            this.stage.fxAt('fx.land', e.x, 0.05, e.z, 0xffffff, 1.1);
            this.stage.fxAt('fx.sparkle', e.x, 0.6, e.z, 0xfff1a6, 0.8);
            play('sfx.basket.land', 0.1);
            this.haptics.pulse(10);
            this.saveRoom();
          } else if (e.what === 'removed') {
            this.audio.stop('sfx.musicbox');
            this.stage.fxAt('fx.poof', e.x, 0.5, e.z);
            play('ui.back', 0.1);
            this.saveRoom();
          } else if (e.what === 'on') {
            this.audio.play('sfx.mouse.wind');
            this.audio.play('sfx.musicbox', { delay: 0.45 });
            this.stage.fxAt('fx.sparkle', e.x, 0.7, e.z, 0xfff1a6, 0.9);
            this.haptics.pulse([6, 40, 6, 40, 6]);
          } else {
            this.audio.stop('sfx.musicbox');
            play('ui.back', 0.1);
          }
          break;
        case 'dress':
          // ta-da: a twinkle on its head, a shimmer, now and then a trill
          this.stage.fxAt('fx.sparkle', e.x, kh * 1.15, e.z, e.kind ? 0xfff1a6 : 0xffffff, 0.75);
          if (e.kind === 10) play('sfx.bell.jingle', 0.1); // the bell collar: a jingle as it goes on
          if (e.kind) {
            play('sfx.shimmer', 0.12);
            if (Math.random() < 0.35) play('vox.trill', 0.4, 0.1);
          } else play('ui.back', 0.1);
          this.saveRoom();
          break;
        case 'bubble': {
          // pop! a ring and a glint where it was, a little pop a bit higher or lower each time
          this.stage.fxAt('fx.popring', e.x, e.y, e.z, 0xd9f1ff, 0.55);
          this.stage.fxAt('fx.sparkle', e.x, e.y, e.z, 0xf2fbff, 0.45);
          const last = this.roomSound.get('bubble') ?? -10;
          if (this.time - last > 0.05) {
            this.roomSound.set('bubble', this.time);
            this.audio.play('sfx.pop', { semi: 3 + Math.random() * 6, gain: 0.75 });
          }
          if (e.batted && Math.random() < 0.35) play('vox.chirp', 0.3, 0.05);
          break;
        }
        case 'buzz':
          this.haptics.pulse(e.ms);
          break;
        case 'finished':
          if (e.small) {
            // the last treat: a twinkle and a chirp
            this.stage.fxAt('fx.sparkle', e.x, 0.5, e.z, 0xfff1a6, 0.9);
            this.stage.fxAt('fx.heart', e.x, kh * 1.3, e.z, 0xff7fb0, 0.7);
            play('vox.chirp', 0.3);
            break;
          }
          // a snack is gone: confetti, a cheer of chirps, a happy buzz
          this.stage.fxAt('fx.confetti', e.x, 0.6, e.z);
          this.stage.fxAt('fx.heart', e.x, kh * 1.6, e.z, 0xff7fb0, 1.1);
          play('sfx.confetti', 0.5);
          play('vox.trill', 0.5, 0.15);
          play('vox.chirp', 0.25, 0.35);
          this.haptics.pulse([20, 50, 20]);
          break;
        case 'fx':
          this.stage.fxAt(e.fx as Parameters<Stage['fxAt']>[0], e.x, kh * 0.8, e.z, 0xffffff, 0.8);
          break;
        case 'sound':
          play(e.id, e.id === 'vox.purr' ? 0.9 : e.id.startsWith('vox.') ? 0.25 : 0.07, e.delay ?? 0);
          break;
      }
    }
    room.events.length = 0;
  }

  /** The phone's back button: close a card; in a level the pause card, then leave; shelf to title; title exits. */
  back(exit: () => void): void {
    const cardOpen = !!$('cards').innerHTML;
    if (this.screen === 'level') {
      if (this.paused && cardOpen) this.showShelf();
      else if (cardOpen && this.result !== 'none') this.showShelf();
      else this.pauseCard();
    } else if (cardOpen) this.closeCard();
    else if (this.screen === 'album') this.showAlbum();
    else if (this.screen === 'shelf' || this.screen === 'room') this.showTitle();
    else exit();
  }

  // ---- settings, size, sleep -----------------------------------------------------------------------

  get settings(): Settings {
    return this.save.settings;
  }

  applySettings(): void {
    const s = this.settings;
    this.reducedMotion = s.reducedMotion ?? window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    document.body.classList.toggle('reduced', this.reducedMotion);
    this.stage.setOptions({ symbols: s.symbols, cvd: s.cvdPalette, reducedMotion: this.reducedMotion });
    this.audio.setVolumes(s.music, s.sfx);
    this.haptics.on = s.haptics;
  }

  persist(): void {
    writeSave(this.store, this.save); // no store with ?fresh=1
  }

  resize(): void {
    this.roomNameW.clear(); // the names' sizes follow the screen's
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, PIXEL_CAP[this.stage.tier]) * this.governor.scale;
    this.stage.setSize(w, h, dpr);
  }

  sleep(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.audio.suspend();
    this.persist();
  }

  wake(): void {
    if (this.raf) return;
    // back in front (perhaps days later): a newer build may be out
    if (this.screen === 'title') this.checkForUpdate();
    this.audio.resume();
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  setTier(t: Tier): void {
    if (t === this.stage.tier) return;
    this.stage.build(t);
    this.applySettings();
    this.resize();
    if (this.level && this.ctrl && this.dir && this.screen === 'level') this.stage.load(this.level, this.ctrl, this.dir, false);
    else if (this.screen === 'title') this.showTitle();
    // the same room (toys, snacks and all), the camera where it was looking
    else if (this.screen === 'room') this.showRoom(true);
  }

  // ---- the loop --------------------------------------------------------------------------------------

  frame(ts: number): void {
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const realDt = Math.min(0.1, (ts - this.last) / 1000);
    const ms = ts - this.last;
    this.last = ts;
    this.time = this.frozen ?? this.time + realDt;
    const dt = this.frozen !== null ? 0 : realDt;
    if (this.screen === 'level' && this.dir && this.ctrl && this.level && !this.paused) {
      this.events.length = 0;
      this.dir.update(dt, this.events);
      const ctx = { stage: this.stage, audio: this.audio, haptics: this.haptics, level: this.level, ctrl: this.ctrl, dir: this.dir, reducedMotion: this.reducedMotion, total: this.totalBlocks };
      for (const e of this.events) {
        juice(e, ctx);
        if (e.type === 'clear') this.onWin();
        if (e.type === 'jam') this.onJam();
      }
      if (this.result !== 'win') this.dir.prune();
      this.updatePeek();
      this.updateIdle();
      this.updateTutorial();
      this.updateAuto();
      if (this.dir.freeCushions() !== this.ctrl.slots - this.cushUsed) this.updateHud();
    }
    this.levelNames();
    if (this.screen === 'room' && this.room && !this.paused) {
      this.roomHold();
      this.roomFollow(dt);
      this.roomNames();
      this.room.update(dt);
      this.roomEvents();
    }
    this.audio.tick();
    this.stage.frame(this.time, this.paused ? 0 : dt);
    // performance: the governor watches the frame time
    this.frameMs.push(ms);
    if (this.frameMs.length > 240) this.frameMs.shift();
    if (this.frozen === null && ms < 250) {
      const change = this.governor.frame(ms, ts / 1000);
      if (change === 'tier') {
        this.setTier(this.governor.tier);
        this.save.perf = { tier: this.governor.tier, scale: this.governor.scale };
      } else if (change === 'scale') {
        this.resize();
        this.save.perf = { tier: this.governor.tier, scale: this.governor.scale };
      }
    }
    if (this.debug) this.updateDebug();
    (window as unknown as { __frames: number }).__frames = ((window as unknown as { __frames: number }).__frames ?? 0) + 1;
  }

  totalBlocks = 1;

  // ---- levels --------------------------------------------------------------------------------------

  startLevel(n: number, opts: { retry?: boolean } = {}): void {
    // a daily treat (docs/13 phase 5): a level of its own, no kindness, no lessons, no chapter opening
    const daily = isDaily(n) && DAILY.length >= n - DAILY_BASE;
    if (!daily) n = Math.max(1, Math.min(LEVEL_COUNT, n));
    const lv = daily ? DAILY[n - DAILY_BASE - 1] : levelByNumber(n);
    const lent = daily ? false : kindness(this.save, n);
    const firstOfChapter = !daily && (n - 1) % PER_CHAPTER === 0 && !opts.retry;
    this.level = lv;
    this.ctrl = new Controller(lv, { lent });
    this.dir = new Director(lv.w, lv.h, this.ctrl.def.cells, this.ctrl.slots, lv.lanes.length);
    this.dir.speed = this.speed2x ? 2 : 1;
    this.totalBlocks = this.dir.viewBlocks;
    this.result = 'none';
    this.paused = false;
    this.whistleArmed = false;
    this.autoSolve = null;
    this.screen = 'level';
    this.speed2x = this.settings.keep2x ? this.save.speed2x : false;
    this.dir.speed = this.speed2x ? 2 : 1;
    resetJuice();
    this.audio.setJam(false);
    // your kittens in the levels: the Playroom's outfits and names (docs/13 phase 2)
    const pool = this.save.room as { dress?: number[]; names?: string[] } | undefined;
    this.stage.setPool(this.room?.wardrobe() ?? (Array.isArray(pool?.dress) ? pool.dress : []), this.room?.naming() ?? (Array.isArray(pool?.names) ? pool.names : []));
    this.stage.load(lv, this.ctrl, this.dir, true, !!opts.retry);
    this.moveBites = [];
    if (firstOfChapter && n > 1 && !opts.retry) {
      this.stage.introAt = this.time;
      this.audio.play('sfx.unlock');
      this.haptics.pulse(15);
    }
    this.audio.startMusic(lv.world);
    this.audio.progress(0, false, false);
    if (!opts.retry) this.audio.play('sfx.level.start', { delay: 0.25 });
    if (!opts.retry && Math.random() < 0.4) this.audio.play('vox.mew.short', { delay: 0.6 });
    if (!opts.retry && Math.random() < 0.3) this.audio.play('vox.mama.mrow', { delay: 0.9 });
    // tutorial and booster introductions
    const intro = daily ? null : introduce(this.save, n);
    this.tut = { on: !daily && n <= 3 && !this.save.levels[lv.id], step: 0, peekShown: false, booster: intro };
    this.hintShown = { lane: -1, taps: -1 };
    if (intro) this.persist();
    this.idleAt = this.time;
    html($('screen'), '');
    this.closeCard();
    $('ui').classList.remove('dim');
    this.buildHud();
    if (lent) this.toast('cushion', '+1');
  }

  retry(): void {
    if (!this.level) return;
    this.audio.play('sfx.booster.rewind', { gain: 0.6 });
    this.haptics.pulse(8);
    const n = this.level.n;
    // the picture pops back in a wave from the far row (juice 41)
    this.startLevel(n, { retry: true });
  }

  /** A tap on a lane basket. */
  tapLane(lane: number, row: number): void {
    const ctrl = this.ctrl;
    const dir = this.dir;
    if (!ctrl || !dir || this.result !== 'none' || this.paused) return;
    this.idleAt = this.time;
    // a basket goes only where it can be seen to land: a cushion that is empty on screen
    if (row > 0 || !ctrl.canTap(lane) || dir.freeCushions() === 0) {
      this.stage.refuse(lane);
      this.audio.play('ui.locked');
      return;
    }
    const m = ctrl.tap(lane);
    if (!m) return;
    this.stage.pressLane(lane);
    this.stage.laneAdvanced(lane);
    dir.play(m);
    this.afterMove(m);
  }

  /** the bites of each move, for Yarn Rewind's reverse playback */
  moveBites: { x: number; y: number }[][] = [];

  afterMove(m: Move): void {
    this.moveBites.push(m.bites.map((b) => ({ x: b.x, y: b.y })));
    if (this.moveBites.length > 64) this.moveBites.shift();
    if (this.tut.on && this.level) {
      if (this.level.solution[this.ctrl!.taps - 1] === m.lane) this.tut.step++;
      else this.tut.on = false;
    }
    if (this.settings.hints && m.status === 'playing' && this.ctrl && !this.ctrl.winnable(TUNING.hintNodes)) this.stage.mamaSays('worry');
    this.updateHud();
  }

  onWin(): void {
    if (!this.ctrl || !this.level || this.result !== 'none') return;
    this.result = 'win';
    this.clearPeek();
    this.stage.setMode('win');
    juiceWin({ stage: this.stage, audio: this.audio, haptics: this.haptics, reducedMotion: this.reducedMotion });
    const stars = this.ctrl.stars();
    const daily = isDaily(this.level.n);
    const res = daily ? { stars, treats: [] as number[], payouts: [] as BoosterId[] } : recordWin(this.save, this.level.n, stars, this.ctrl.state.peak, LEVEL_COUNT, this.ctrl.boostersUsed === 0);
    const extra = daily ? this.dailyRewards() : this.winRewards(this.level.chapter);
    this.persist();
    this.hideHud();
    if (this.fast) {
      this.winCard(res.stars, res.treats, res.payouts, extra);
      return;
    }
    // the card waits for the cuddle pile to form (5.3 s, or until the last kitten has curled up, 6 s at most; Fable's
    // beat, docs/09 "Cuddle pile"); a tap after 2.6 s opens it at once (bindInput)
    this.winAt = this.time;
    const open = () => {
      if (this.winOpen !== open || this.screen !== 'level' || this.result !== 'win') return;
      this.winOpen = null;
      this.winCard(res.stars, res.treats, res.payouts, extra);
    };
    this.winOpen = open;
    setTimeout(open, this.reducedMotion ? 1500 : 1000 * Math.min(6, Math.max(5.3, this.stage.pileDone)));
  }

  /**
   * What a campaign win earned besides its stars (docs/13 phase 5): a world's set of pictures complete (its three
   * stickers, its basket and bowl in the Playroom), Mama's goals of the chapter met (two treats and a sticker each).
   * Lines for the win card.
   */
  winRewards(chapter: number): string[] {
    const out: string[] = [];
    for (const w of newWorldSets(this.save, collected(LEVELS, this.save.levels))) out.push(`${icon('album', 20)} The ${RIGS[w - 1].name} set is complete! Its basket, bowl and three stickers are yours`);
    const goals = goalsOf(chapter);
    for (const k of newGoals(this.save, chapter)) {
      addTreats(this.save, 2);
      const st = giveSticker(this.save);
      out.push(`${icon('heart', 20)} Mama's goal: ${goals[k].text}. +2 treats${st >= 0 ? ', a new sticker' : ''}`);
    }
    if (out.length) setTimeout(() => this.stage.mamaPurr(), 3200);
    return out;
  }

  /** Today's daily treat won: the first time today, three treats, a sticker, the streak; a line for the win card. */
  dailyRewards(): string[] {
    const day = dayOf(new Date());
    if (this.level?.n !== dailyFor(day) || !winDaily(this.save, day)) return [`${icon('gift', 20)} Back tomorrow for a new treat`];
    addTreats(this.save, 3);
    const st = giveSticker(this.save);
    const streak = streakToday(this.save, day);
    return [`${icon('gift', 20)} Today's treat! +3 treats${st >= 0 ? ', a new sticker' : ''}${streak > 1 ? `. ${streak} days in a row` : ''}`];
  }

  /** this win's card, until it opens (onWin), and when the win began */
  private winOpen: (() => void) | null = null;
  private winAt = 0;

  onJam(): void {
    if (!this.ctrl || !this.level || this.result !== 'none') return;
    this.result = 'jam';
    this.clearPeek();
    this.stage.setMode('jam');
    juiceJam({ stage: this.stage, audio: this.audio, haptics: this.haptics });
    $('ui').classList.add('dim');
    if (!isDaily(this.level.n)) recordFail(this.save, this.level.n);
    this.persist();
    setTimeout(() => this.screen === 'level' && this.result === 'jam' && this.failCard(), 1300);
  }

  /** Leave a jam or a waiting state through a booster. */
  useBooster(b: BoosterId): void {
    const ctrl = this.ctrl;
    const dir = this.dir;
    if (!ctrl || !dir || this.result === 'win') return;
    if (this.save.boosters[b] <= 0) {
      this.audio.play('ui.locked');
      this.toast('jar', `${this.save.jar}/${TUNING.jarSize}`);
      const btn = document.querySelector<HTMLElement>(`#bar [data-b="${b}"]`);
      btn?.classList.remove('is-shaking');
      void btn?.offsetWidth;
      btn?.classList.add('is-shaking');
      return;
    }
    if (b === 'rewind') {
      if (!ctrl.canRewind) { this.audio.play("ui.locked"); return; }
      ctrl.rewind();
      spend(this.save, b);
      this.audio.play('sfx.booster.rewind');
      this.haptics.pulse(8);
      // the kittens out on the board puff away and pop up on their seats (Fable's beat, docs/09 "Yarn Rewind")
      const out = this.stage.rewindStart();
      if (out > 0 && Math.random() < 0.6) this.audio.play('vox.squeak', { delay: 0.3 });
      dir.reset(this.rulesCells(), ctrl.state.slots);
      dir.setSlots(ctrl.slots);
      this.stage.unpop(this.moveBites.pop() ?? []);
      this.stage.syncPictureFromRules(false);
      this.stage.rewindEnd();
      this.leaveJam();
    } else if (b === 'cushion') {
      if (!ctrl.addSlot()) { this.audio.play("ui.locked"); return; }
      spend(this.save, b);
      dir.setSlots(ctrl.slots);
      this.stage.setSlots(ctrl.slots);
      this.audio.play('sfx.booster.cushion');
      this.haptics.pulse(15);
      this.stage.fxAt('fx.poof', 0, 0.3, 5.7);
      this.leaveJam();
    } else {
      if (!ctrl.waitingSlots().length) { this.audio.play("ui.locked"); return; }
      this.whistleArmed = !this.whistleArmed;
      if (this.result === 'jam') this.leaveJam();
      this.toast('whistle', '');
    }
    if (this.tut.booster === b && b !== 'whistle') this.tut.booster = null;
    this.persist();
    this.updateHud();
  }

  whistleSlot(slot: number): void {
    const ctrl = this.ctrl;
    const dir = this.dir;
    if (!ctrl || !dir) return;
    if (!ctrl.state.slots[slot]) {
      this.audio.play('ui.locked');
      return;
    }
    const m = ctrl.whistle(slot);
    if (!m) return;
    spend(this.save, 'whistle');
    this.whistleArmed = false;
    if (this.tut.booster === 'whistle') this.tut.booster = null;
    dir.play(m);
    this.afterMove(m);
    this.persist();
  }

  leaveJam(): void {
    if (this.result !== 'jam') return;
    this.result = 'none';
    this.audio.setJam(false);
    $('ui').classList.remove('dim');
    this.stage.setMode('play');
    this.closeCard();
    this.showHud();
  }

  rulesCells(): Uint8Array {
    const { cells, geo } = this.ctrl!.state;
    const out = new Uint8Array(geo.w * geo.h);
    for (let y = 0; y < geo.h; y++) for (let x = 0; x < geo.w; x++) out[y * geo.w + x] = cells[(y + 1) * geo.pw + x + 1];
    return out;
  }

  // ---- input -----------------------------------------------------------------------------------------

  bindInput(): void {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      if (this.screen === 'room') {
        this.roomDown(e);
        return;
      }
      if (this.screen === 'title') {
        // poke a kitten: it reacts; tap the floor: a treat, and a kitten trots over for it; the basket: a kitten wakes
        const i = this.stage.pickTitleKitten(e.clientX, e.clientY, innerWidth, innerHeight);
        if (i >= 0) {
          this.audio.play(this.stage.pokeTitle(i));
          this.haptics.pulse(8);
          return;
        }
        const treat = this.stage.dropTreat(e.clientX, e.clientY, innerWidth, innerHeight);
        if (treat) {
          this.audio.play('vox.chirp');
          this.audio.play('sfx.pounce', { delay: treat.arrive });
          this.audio.play('sfx.nom', { delay: treat.arrive + 0.4 });
          this.audio.play('sfx.nom', { delay: treat.arrive + 0.95 });
          this.audio.play('vox.purr', { delay: treat.eaten + 0.1 });
          return;
        }
        this.stage.titleWake = this.time;
        this.audio.play('vox.mew.short');
        return;
      }
      if (this.screen === 'album') {
        const i = this.stage.pickTitleKitten(e.clientX, e.clientY, innerWidth, innerHeight);
        if (i >= 0) {
          this.stage.pet(i);
          this.audio.play('vox.purr');
          this.haptics.pulse([5, 33, 5, 33, 5, 33, 5]);
          const p = this.stage.project(0, 1, 0, innerWidth, innerHeight);
          void p;
        }
        return;
      }
      if (this.screen !== 'level' || this.paused || !this.ctrl) return;
      if (this.whistleArmed) {
        // the finger picks a cushion on screen; the rules know it by its rules slot
        const slot = this.stage.pickSlot(e.clientX, e.clientY, innerWidth, innerHeight);
        if (slot >= 0) this.whistleSlot(this.dir ? this.dir.rulesSlot(slot) : slot);
        else {
          this.whistleArmed = false;
          this.updateHud();
        }
        return;
      }
      // watching the cuddle pile form: a tap opens the win card at once
      if (this.result === 'win' && this.winOpen && this.time - this.winAt > 2.6) {
        this.winOpen();
        return;
      }
      if (this.result !== 'none') return;
      const hit = this.stage.pickLane(e.clientX, e.clientY, innerWidth, innerHeight);
      if (!hit) {
        // a finger on Mama: she slow-blinks back and purrs (or wakes)
        if (this.stage.pickMama(e.clientX, e.clientY, innerWidth, innerHeight) && this.stage.petMama()) {
          this.audio.play('vox.mama.purr');
          this.haptics.pulse([5, 33, 5, 33, 5, 33, 5]);
        }
        return;
      }
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic events have no pointer to capture */
      }
      // the hold for peek is timed in real seconds, not game time
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, t0: performance.now() / 1000, lane: hit.lane, row: hit.row, peeking: false, moved: false };
      if (hit.row === 0) this.stage.pressLane(hit.lane);
      this.haptics.pulse(8);
    });
    c.addEventListener('pointermove', (e) => {
      if (this.screen === 'room') {
        this.roomMove(e);
        return;
      }
      const p = this.pointer;
      if (!p || p.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > TUNING.slop) p.moved = true;
    });
    const up = (e: PointerEvent) => {
      if (this.screen === 'room') {
        this.roomUp(e);
        return;
      }
      const p = this.pointer;
      if (!p || p.id !== e.pointerId) return;
      this.pointer = null;
      // a long press is a peek, never a tap (GDD 4: release does nothing)
      if (p.peeking || performance.now() / 1000 - p.t0 >= TUNING.peekHold) {
        this.clearPeek();
        return;
      }
      if (!p.moved && e.type === 'pointerup') this.tapLane(p.lane, p.row);
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.screen === 'level') this.pauseCard();
      if (this.screen === 'level' && /^[1-4]$/.test(e.key)) this.tapLane(Number(e.key) - 1, 0);
    });
  }

  updatePeek(): void {
    const p = this.pointer;
    if (!p || p.peeking || p.moved || p.row !== 0 || !this.ctrl) return;
    if (performance.now() / 1000 - p.t0 < TUNING.peekHold) return;
    const pk = this.ctrl.peek(p.lane);
    if (!pk) return;
    p.peeking = true;
    const cells: number[] = [];
    for (const b of pk.bites) cells.push(b.x, b.y);
    this.stage.setPeek(p.lane, cells, pk.wouldWait);
    this.audio.play('sfx.peek');
  }

  clearPeek(): void {
    this.stage.clearPeek();
  }

  updateIdle(): void {
    if (!this.ctrl || this.result !== 'none' || this.dir?.busy) {
      this.idleAt = Math.max(this.idleAt, this.time - 1);
      return;
    }
    if (this.time - this.idleAt < TUNING.idleHint) return;
    this.idleAt = this.time;
    const r = solve(this.ctrl.def, { from: this.ctrl.state, nodeBudget: 3000 });
    const lane = r.solvable && r.solution.length ? r.solution[0] : this.ctrl.state.head.findIndex((_, i) => this.ctrl!.canTap(i));
    if (lane >= 0) this.stage.hint(lane);
    this.audio.play('vox.yawn');
  }

  // ---- tutorial (GDD section 8) ------------------------------------------------------------------------

  updateTutorial(): void {
    const paw = $('paw');
    let at: { x: number; y: number } | null = null;
    let hold = false;
    if (this.tut.on && this.level && this.ctrl && this.result === 'none' && !this.paused) {
      const lane = this.level.solution[this.ctrl.taps];
      if (lane !== undefined) {
        at = this.stage.laneScreen(lane, innerWidth, innerHeight);
        // level 3: once, the paw holds a basket and its blocks twinkle (peek)
        if (this.level.n === 3 && !this.tut.peekShown && this.ctrl.taps === 1 && !this.dir?.busy) {
          this.tut.peekShown = true;
          const pk = this.ctrl.peek(lane);
          if (pk) {
            const cells: number[] = [];
            for (const b of pk.bites) cells.push(b.x, b.y);
            this.stage.setPeek(lane, cells, pk.wouldWait);
            setTimeout(() => this.stage.clearPeek(), 1600);
          }
        }
        hold = this.level.n === 3 && this.ctrl.taps === 1 && this.time - this.idleAt < 1.6;
      }
    } else if (this.hintShown.lane >= 0 && this.ctrl && this.hintShown.taps === this.ctrl.taps && this.screen === 'level' && this.result === 'none' && !this.paused) {
      // Mama's hint
      at = this.stage.laneScreen(this.hintShown.lane, innerWidth, innerHeight);
    } else if (this.tut.booster && this.screen === 'level' && this.result === 'none') {
      const btn = document.querySelector<HTMLElement>(`#bar [data-b="${this.tut.booster}"]`);
      const show = this.tut.booster !== 'whistle' || (this.ctrl?.waitingSlots().length ?? 0) > 0;
      if (btn && show) {
        const r = btn.getBoundingClientRect();
        at = { x: r.left + r.width / 2, y: r.top + r.height * 0.3 };
      }
    }
    paw.classList.toggle('on', !!at && !hold);
    paw.classList.toggle('hold', hold);
    if (at) {
      paw.style.left = `${at.x}px`;
      paw.style.top = `${at.y}px`;
      if (!paw.innerHTML) paw.innerHTML = icon('paw', 64);
    } else paw.classList.remove('on', 'hold');
  }

  // ---- auto-solve (debug, stress, screenshots) ---------------------------------------------------------

  startAuto(): void {
    if (!this.ctrl) return;
    const r = solve(this.ctrl.def, { from: this.ctrl.state });
    this.autoSolve = r.solvable ? { path: r.solution, next: this.time } : null;
    if (!r.solvable) this.toast('hourglass', '');
  }

  updateAuto(): void {
    const a = this.autoSolve;
    if (!a || !this.ctrl || this.result !== 'none' || this.time < a.next) return;
    const lane = a.path[0];
    if (lane === undefined) {
      this.autoSolve = null;
      return;
    }
    a.next = this.time + 0.35 / (this.speed2x ? 2 : 1);
    // a refused tap (no cushion free on screen yet) is tried again, not skipped
    const before = this.ctrl.taps;
    this.tapLane(lane, 0);
    if (this.ctrl.taps > before) a.path.shift();
  }

  // ---- HUD -------------------------------------------------------------------------------------------

  buildHud(): void {
    const lv = this.level!;
    const hard = lv.difficulty.score >= 70;
    html($('top'), `<button class="ck-btn round cream small hit" data-a="pause" aria-label="Pause">${icon('pause')}</button><span class="ck-pill ${hard ? 'hard' : ''}">${isDaily(lv.n) ? icon('gift', 18) : lv.n}${hard ? ` ${icon('star', 16)}` : ''}</span><span class="ck-pill" id="cush">${icon('cushion', 18)}<b>0/${this.ctrl!.slots}</b></span>`);
    const bar = $('bar');
    const b = (id: BoosterId, ic: IconName, col: string) =>
      boosterKnown(this.save, id) ? `<button class="ck-btn round ${col} hit${this.tut.booster === id ? ' is-breathing' : ''}" data-b="${id}" aria-label="${id}">${icon(ic)}<span class="ck-count">${this.save.boosters[id]}</span></button>` : '';
    html(bar, `${b('rewind', 'yarn', 'grape')}${b('cushion', 'cushion', 'mint')}${b('whistle', 'whistle', 'butter')}<span class="spacer"></span><button class="ck-btn round pink hit" data-a="hint" aria-label="Mama's hint">${icon('hint')}<span class="ck-count">${this.hintsLeft()}</span></button><button class="ck-btn round cream small hit${this.speed2x ? ' is-on' : ''}" data-a="speed" aria-label="Speed">${icon('speed')}</button>`);
    $('top').onclick = bar.onclick = (e) => {
      const t = (e.target as HTMLElement).closest('button');
      if (!t) return;
      this.audio.unlock();
      this.audio.play('ui.tap');
      this.haptics.pulse(8);
      if (t.dataset.a === 'pause') this.pauseCard();
      else if (t.dataset.a === 'hint') this.useHint();
      else if (t.dataset.a === 'speed') {
        this.speed2x = !this.speed2x;
        if (this.dir) this.dir.speed = this.speed2x ? 2 : 1;
        this.save.speed2x = this.speed2x;
        if (this.settings.keep2x) this.persist();
        t.classList.toggle('is-on', this.speed2x);
      } else if (t.dataset.b) this.useBooster(t.dataset.b as BoosterId);
    };
    this.showHud();
    this.updateHud();
  }

  cushUsed = 0;

  /** Mama's hint shown: the lane, and the taps there were then (it goes at the next tap) */
  hintShown = { lane: -1, taps: -1 };

  /** Mama's hints left: three a try in the campaign, two a day in the daily treat. */
  hintsLeft(): number {
    if (!this.level || !this.ctrl) return 0;
    if (!isDaily(this.level.n)) return Math.max(0, 3 - this.ctrl.hintsUsed);
    const d = this.save.dailyHints as { day?: number; used?: number } | undefined;
    return Math.max(0, 2 - (d?.day === dayOf(new Date()) ? d.used ?? 0 : 0));
  }

  /**
   * Mama's hint (owner, 2026-11-28: "Let's add hints from Mama, maybe limit to 1 or 2 for the daily"): she looks at the
   * bowl to tap and nods, it hops, the paw points at it until the next tap. When nothing can be won from here she
   * frets and the rewind breathes. A win with a hint is worth two stars at most.
   */
  useHint(): void {
    const ctrl = this.ctrl;
    if (!ctrl || !this.level || this.result !== 'none' || this.paused) return;
    if (this.hintShown.lane >= 0 && this.hintShown.taps === ctrl.taps) return; // showing one already
    if (this.hintsLeft() <= 0) {
      this.audio.play('ui.locked');
      this.toast('hint', isDaily(this.level.n) ? 'No more today' : 'No more this try');
      return;
    }
    const lane = ctrl.hint(40000);
    this.stage.mamaHint(lane);
    if (lane < 0) {
      // nothing to win from here: a rewind, or a fresh start without one (no hint spent)
      this.audio.play('vox.mama.trill');
      const rw = document.querySelector('#bar [data-b="rewind"]');
      if (rw && ctrl.canRewind && this.save.boosters.rewind > 0) {
        this.toast('yarn', 'Mama says: rewind');
        rw.classList.add('is-breathing');
      } else this.toast('retry', 'Mama says: start again');
      return;
    }
    ctrl.hintsUsed++;
    if (isDaily(this.level.n)) {
      const day = dayOf(new Date());
      const d = this.save.dailyHints as { day?: number; used?: number } | undefined;
      this.save.dailyHints = { day, used: (d?.day === day ? d.used ?? 0 : 0) + 1 };
      this.persist();
    }
    this.hintShown = { lane, taps: ctrl.taps };
    this.audio.play('vox.mama.trill', { delay: 0.3 });
    this.haptics.pulse(10);
    this.updateHud();
  }

  updateHud(): void {
    if (!this.ctrl) return;
    const c = $('cush');
    // cushions in use as the player sees them (a basket still eating holds its cushion)
    this.cushUsed = this.dir ? this.ctrl.slots - this.dir.freeCushions() : this.ctrl.waiting;
    if (c) c.querySelector('b')!.textContent = `${this.cushUsed}/${this.ctrl.slots}`;
    for (const id of ['rewind', 'cushion', 'whistle'] as BoosterId[]) {
      const btn = document.querySelector<HTMLElement>(`#bar [data-b="${id}"]`);
      if (!btn) continue;
      btn.querySelector('.ck-count')!.textContent = String(this.save.boosters[id]);
      btn.classList.toggle('is-armed', id === 'whistle' && this.whistleArmed);
      btn.classList.toggle('is-breathing', this.tut.booster === id);
    }
    const hb = document.querySelector<HTMLElement>('#bar [data-a="hint"]');
    if (hb) {
      const left = this.hintsLeft();
      hb.querySelector('.ck-count')!.textContent = String(left);
      hb.classList.toggle('is-spent', left <= 0);
    }
  }

  hideHud(): void {
    $('top').classList.add('is-hidden');
    $('bar').classList.add('is-hidden');
  }
  showHud(): void {
    $('top').classList.remove('is-hidden');
    $('bar').classList.remove('is-hidden');
  }
  clearHud(): void {
    html($('top'), '');
    html($('bar'), '');
    $('paw').classList.remove('on', 'hold');
  }

  toastTimer = 0;
  toast(ic: IconName, text: string): void {
    const t = $('toast');
    html(t, `<span class="ck-pill">${icon(ic)}${text ? ` ${text}` : ''}</span>`);
    t.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.remove('on'), 1400);
  }

  // ---- cards -----------------------------------------------------------------------------------------

  openCard(inner: string, onClick: (action: string, el: HTMLElement) => void, sheet = false): HTMLElement {
    const cards = $('cards');
    html(cards, `<div class="ck-scrim"></div><div class="card-wrap"><div class="${sheet ? 'ck-sheet' : 'ck-card'}">${inner}</div></div>`);
    const wrap = cards.querySelector<HTMLElement>('.card-wrap')!;
    requestAnimationFrame(() => {
      wrap.classList.add('is-open');
      wrap.firstElementChild?.classList.add('is-open');
      cards.querySelector('.ck-scrim')?.classList.add('is-open'); // gone if another card replaced it meanwhile
    });
    this.audio.play('ui.open');
    cards.onclick = (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (!t) return;
      this.audio.unlock();
      this.audio.play(t.dataset.a === 'close' || t.dataset.a === 'resume' ? 'ui.back' : 'ui.tap');
      this.haptics.pulse(8);
      onClick(t.dataset.a!, t);
    };
    return wrap;
  }

  closeCard(): void {
    const cards = $('cards');
    if (!cards.innerHTML) return;
    this.audio.play('ui.close');
    html(cards, '');
  }

  pauseCard(): void {
    if (this.screen !== 'level' || this.result !== 'none') return;
    this.paused = true;
    this.openCard(
      `<div class="row"><button class="ck-btn big mint" data-a="resume">${icon('play')}</button></div>
       <div class="row"><button class="ck-btn round coral" data-a="retry" aria-label="Retry">${icon('retry')}</button><button class="ck-btn round sky" data-a="settings" aria-label="Settings">${icon('settings')}</button><button class="ck-btn round cream" data-a="home" aria-label="Home">${icon('home')}</button></div>`,
      (a) => {
        if (a === 'resume') {
          this.paused = false;
          this.closeCard();
        } else if (a === 'retry') this.retry();
        else if (a === 'settings') this.settingsSheet(() => this.pauseCard());
        else if (a === 'home') this.showShelf();
      },
    );
  }

  winCard(stars: number, treats: number[], payouts: BoosterId[], extra: string[] = []): void {
    const lv = this.level!;
    const next = !isDaily(lv.n) && lv.n < LEVEL_COUNT;
    const jarDots = (fill: number) => Array.from({ length: TUNING.jarSize }, (_, i) => `<i class="${i < fill ? 'on' : ''}"></i>`).join('');
    const startJar = treats.length ? (treats[0] - 1) % TUNING.jarSize : this.save.jar;
    // a star missing: why, in a line under the stars
    const why = stars < 3 ? (this.ctrl?.starsWhy() ?? '') : '';
    const WHY: Record<string, [IconName, string]> = {
      lent: ['cushion', "Mama's spare cushion: 1 star"],
      booster: ['wand', 'A booster helped: 1 star'],
      cushions: ['cushion', 'Keep more cushions free for 3 stars'],
      hint: ['hint', "Mama's hint: 2 stars"],
    };
    const wrap = this.openCard(
      `<div class="big-stars">${icon('star')}${icon('star')}${icon('star')}</div>
       ${why ? `<div class="star-why">${icon(WHY[why][0], 18)}<span>${WHY[why][1]}</span></div>` : ''}
       <div class="row"><span class="ck-pill jar">${icon('jar', 20)}<span class="dots">${jarDots(startJar)}</span></span></div>
       ${extra.map((x) => `<div class="reward">${x}</div>`).join('')}
       <div class="row">${next ? `<button class="ck-btn big mint" data-a="next" aria-label="Next">${icon('next')}</button>` : isDaily(lv.n) ? `<button class="ck-btn big mint" data-a="home" aria-label="Home">${icon('home')}</button>` : `<button class="ck-btn big pink" data-a="album" aria-label="Album">${icon('album')}</button>`}</div>
       <div class="row"><button class="ck-btn round coral" data-a="retry" aria-label="Retry">${icon('retry')}</button><button class="ck-btn round cream" data-a="home" aria-label="Home">${icon('home')}</button></div>`,
      (a) => {
        if (a === 'next') this.startLevel(lv.n + 1);
        else if (a === 'retry') this.startLevel(lv.n, { retry: true });
        else if (a === 'home') (isDaily(lv.n) ? this.showTitle() : this.showShelf());
        else if (a === 'album') (isDaily(lv.n) ? this.showTitle() : this.showAlbum());
      },
    );
    const svgs = wrap.querySelectorAll('.big-stars svg');
    for (let i = 0; i < stars; i++) {
      setTimeout(() => {
        svgs[i]?.classList.add('on');
        this.audio.play(`ui.star.${i + 1}`);
        this.haptics.pulse(12);
        const r = svgs[i]?.getBoundingClientRect();
        void r;
      }, 450 + i * 380);
    }
    // treats fly into the jar, one per new star (juice 36, 37)
    const jar = wrap.querySelector<HTMLElement>('.jar');
    // a treat flies from each new star into the jar (juice 36)
    const newStarFrom = stars - treats.length;
    treats.forEach((fill, i) => {
      const at = 450 + stars * 380 + i * 300;
      setTimeout(() => {
        const from = svgs[newStarFrom + i]?.getBoundingClientRect();
        const to = jar?.getBoundingClientRect();
        if (from && to && !this.reducedMotion) {
          const t = document.createElement('i');
          t.className = 'treat';
          t.style.left = `${from.left + from.width / 2}px`;
          t.style.top = `${from.top + from.height / 2}px`;
          document.body.append(t);
          requestAnimationFrame(() => {
            t.style.left = `${to.left + 28}px`;
            t.style.top = `${to.top + to.height / 2}px`;
            t.style.transform = 'scale(0.6)';
          });
          setTimeout(() => t.remove(), 600);
        }
      }, at - 550);
      setTimeout(() => {
        const f = ((fill - 1) % TUNING.jarSize) + 1;
        if (jar) {
          jar.querySelector('.dots')!.innerHTML = jarDots(f === TUNING.jarSize ? TUNING.jarSize : f);
          jar.classList.remove('wobble');
          void jar.offsetWidth;
          jar.classList.add('wobble');
        }
        this.audio.play('sfx.treat', { step: i });
      }, at);
    });
    // a full jar: the booster jumps out of it (juice 37)
    payouts.forEach((b, i) => {
      setTimeout(() => {
        this.audio.play('ui.gift');
        this.haptics.pulse(20);
        const r = jar?.getBoundingClientRect();
        if (r) {
          const g = document.createElement('div');
          g.className = 'gift';
          g.innerHTML = icon(b === 'rewind' ? 'yarn' : b === 'cushion' ? 'cushion' : 'whistle', 44);
          g.style.left = `${r.left + 18}px`;
          g.style.top = `${r.top + r.height / 2}px`;
          document.body.append(g);
          setTimeout(() => g.remove(), 1200);
        }
        this.toast(b === 'rewind' ? 'yarn' : b === 'cushion' ? 'cushion' : 'whistle', '+1');
        if (jar) jar.querySelector('.dots')!.innerHTML = jarDots(this.save.jar);
      }, 700 + stars * 380 + treats.length * 300 + i * 900);
    });
  }

  failCard(): void {
    const owned = (b: BoosterId) => this.save.boosters[b] > 0 && boosterKnown(this.save, b);
    const ctrl = this.ctrl!;
    const opts = [
      owned('rewind') && ctrl.canRewind ? `<button class="ck-btn round grape" data-a="b-rewind" aria-label="Rewind">${icon('yarn')}<span class="ck-count">${this.save.boosters.rewind}</span></button>` : '',
      owned('cushion') && !ctrl.spareUsed ? `<button class="ck-btn round mint" data-a="b-cushion" aria-label="Cushion">${icon('cushion')}<span class="ck-count">${this.save.boosters.cushion}</span></button>` : '',
      owned('whistle') && ctrl.waitingSlots().length ? `<button class="ck-btn round butter" data-a="b-whistle" aria-label="Whistle">${icon('whistle')}<span class="ck-count">${this.save.boosters.whistle}</span></button>` : '',
    ].join('');
    this.openCard(
      `<div class="row"><button class="ck-btn big coral is-breathing" data-a="retry" aria-label="Retry">${icon('retry')}</button></div>
       ${opts ? `<div class="row">${opts}</div>` : ''}
       <div class="row"><button class="ck-btn round cream small" data-a="home" aria-label="Home">${icon('home')}</button></div>`,
      (a) => {
        if (a === 'retry') this.retry();
        else if (a === 'home') this.showShelf();
        else if (a.startsWith('b-')) {
          const b = a.slice(2) as BoosterId;
          this.useBooster(b);
        }
      },
    );
  }

  settingsSheet(back?: () => void): void {
    const s = this.settings;
    const tog = (k: keyof Settings, on: boolean) => `<button class="ck-toggle" role="switch" aria-checked="${on}" data-a="t-${k}"></button>`;
    const sl = (k: 'music' | 'sfx') => `<input class="ck-slider" type="range" min="0" max="100" step="5" value="${Math.round(s[k] * 100)}" style="--v:${Math.round(s[k] * 100)}%" data-k="${k}" />`;
    const rm = s.reducedMotion === null ? this.reducedMotion : s.reducedMotion;
    const tiers: [Settings['tier'], string][] = [['auto', 'Auto'], ['low', 'Low'], ['mid', 'Med'], ['high', 'High']];
    const wrap = this.openCard(
      `<h3 class="card-title">${icon('settings')}</h3>
       <div class="set-row">${icon('music')}<span>Music</span>${sl('music')}</div>
       <div class="set-row">${icon('sound')}<span>Effects</span>${sl('sfx')}</div>
       <div class="set-row">${icon('haptics')}<span>Vibration</span>${tog('haptics', s.haptics)}</div>
       <div class="set-row">${icon('eye')}<span>Colour symbols</span>${tog('symbols', s.symbols)}</div>
       <div class="set-row">${icon('eye')}<span>High-contrast colours</span>${tog('cvdPalette', s.cvdPalette)}</div>
       <div class="set-row">${icon('heart')}<span>Reduced motion</span>${tog('reducedMotion', rm)}</div>
       <div class="set-row">${icon('paw')}<span>Mama warns early</span>${tog('hints', s.hints)}</div>
       <div class="set-row">${icon('speed')}<span>Keep 2x</span>${tog('keep2x', s.keep2x)}</div>
       <div class="set-row">${icon('star')}<span>Graphics</span><span class="seg">${tiers.map(([k, n]) => `<button data-a="tier-${k}" class="${s.tier === k ? 'on' : ''}">${n}</button>`).join('')}</span></div>
       <div class="row"><button class="ck-btn mint" data-a="close" aria-label="Close">${icon('check')}</button></div>`,
      (a, el) => {
        if (a === 'close') {
          this.closeCard();
          back?.();
          return;
        }
        if (a.startsWith('t-')) {
          const k = a.slice(2) as keyof Settings;
          const on = el.getAttribute('aria-checked') !== 'true';
          el.setAttribute('aria-checked', String(on));
          (s as unknown as Record<string, unknown>)[k] = on;
          this.audio.play(on ? 'ui.toggle.on' : 'ui.toggle.off');
        } else if (a.startsWith('tier-')) {
          s.tier = a.slice(5) as Settings['tier'];
          el.parentElement!.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el));
          this.governor.enabled = s.tier === 'auto';
          this.setTier(s.tier === 'auto' ? tierFor(gpuName(this.renderer)) : s.tier);
          this.governor.tier = this.stage.tier;
          this.governor.scale = 1;
          this.resize();
        }
        this.applySettings();
        this.persist();
      },
      true,
    );
    wrap.querySelectorAll<HTMLInputElement>('.ck-slider').forEach((inp) => {
      inp.oninput = () => {
        const k = inp.dataset.k as 'music' | 'sfx';
        s[k] = Number(inp.value) / 100;
        inp.style.setProperty('--v', `${inp.value}%`);
        this.applySettings();
        this.audio.play('ui.slider');
      };
      inp.onchange = () => this.persist();
    });
  }

  // ---- screens ---------------------------------------------------------------------------------------

  leaveLevel(): void {
    if (this.screen === 'room') this.leaveRoom();
    this.screen = 'title';
    this.ctrl = null;
    this.dir = null;
    this.paused = false;
    this.result = 'none';
    this.closeCard();
    this.clearHud();
    $('ui').classList.remove('dim');
    this.audio.setJam(false);
  }

  showTitle(): void {
    this.leaveLevel();
    this.screen = 'title';
    const upto = unlockedUpTo(this.save, LEVEL_COUNT);
    const lastDone = Math.max(1, Math.min(LEVEL_COUNT, upto - 1));
    this.stage.showPicture(null, 'title');
    this.stage.applyWorld(levelByNumber(lastDone).world);
    html($('screen'), `<div class="title"><h1 class="logo">Kitten<br>Snacks<small>kittens love snacks</small></h1><div class="title-go"><button class="ck-btn big hit" data-a="play" aria-label="Play">${icon('play')}</button><button class="ck-btn mint hit room-go" data-a="room" aria-label="Playroom">${icon('paw', 22)}<span>Playroom</span></button>${this.dailyButton()}<div id="upd">${this.updateButton()}</div>${this.homeScreenHint()}</div></div>`);
    this.checkForUpdate();
    $('screen').onclick = (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (!t) return;
      this.audio.unlock();
      this.audio.play('ui.tap');
      this.haptics.pulse(8);
      this.fullScreen();
      if (t.dataset.a === 'hint') {
        this.save.flags.homeHint = true;
        this.persist();
        t.remove();
        return;
      }
      if (t.dataset.a === 'room') {
        this.showRoom();
        return;
      }
      if (t.dataset.a === 'daily') {
        this.startLevel(dailyFor(dayOf(new Date())));
        return;
      }
      if (t.dataset.a === 'update') {
        // the download's progress comes back as events (checkForUpdate); a second tap while it runs does nothing
        if (this.upd.progress < 0) {
          this.upd.progress = 0;
          this.showUpdate();
          void this.updater()?.install();
        }
        return;
      }
      this.showShelf();
    };
    this.audio.startMusic(levelByNumber(lastDone).world);
    this.audio.setStems({ bed: 1, lead: 1, counter: 0, sparkle: 0 });
  }

  /** The title's daily treat: today's picture, a tick once won today, the streak. */
  dailyButton(): string {
    if (!DAILY.length) return '';
    const day = dayOf(new Date());
    const lv = DAILY[dailyFor(day) - DAILY_BASE - 1];
    const done = (this.save.daily as { last?: number } | undefined)?.last === day;
    const streak = streakToday(this.save, day);
    return `<button class="ck-btn butter hit room-go daily-go" data-a="daily" aria-label="Daily treat">${icon('gift', 22)}<span>Daily treat</span><img alt="" src="${thumb(lv, false)}">${done ? icon('check', 18) : ''}${streak > 1 ? `<small>${streak}</small>` : ''}</button>`;
  }

  showShelf(chapter?: number): void {
    this.leaveLevel();
    this.screen = 'shelf';
    const upto = unlockedUpTo(this.save, LEVEL_COUNT);
    this.shelfChapter = Math.max(1, Math.min(CHAPTERS, chapter ?? Math.ceil(upto / PER_CHAPTER)));
    const ch = this.shelfChapter;
    const world = worldOfChapter(ch);
    this.stage.showPicture(null, 'title');
    this.stage.applyWorld(world);
    const first = (ch - 1) * PER_CHAPTER + 1;
    const medals = LEVELS.slice(first - 1, first - 1 + PER_CHAPTER).map((lv) => {
      const rec = this.save.levels[lv.id];
      const locked = lv.n > upto;
      const stars = rec?.stars ?? 0;
      const st = locked ? '' : `<span class="st">${[0, 1, 2].map((i) => icon('star', 12).replace('<svg', `<svg class="${i < stars ? 'on' : ''}"`)).join('')}</span>`;
      // juice 50: a level unlocked since the shelf was last seen drops its padlock and fills with colour
      const fresh = lv.n === upto && lv.n > 1 && !this.save.flags[`seen.${lv.id}`];
      const lock = locked || fresh ? icon('lock').replace('<svg', '<svg class="lock"') : '';
      return `<button class="medal hit ${locked ? 'locked' : ''} ${fresh ? 'fresh' : ''} ${lv.n === upto ? 'next' : ''} ${lv.difficulty.score >= 70 ? 'hard' : ''}" data-n="${lv.n}"><img alt="" src="${thumb(lv, locked)}" />${lock}<span class="n">${lv.n}</span>${st}</button>`;
    });
    const freshId = `seen.L${String(upto).padStart(3, '0')}`;
    if (upto > 1 && !this.save.flags[freshId] && Math.ceil(upto / PER_CHAPTER) === ch) {
      this.save.flags[freshId] = true;
      this.persist();
      setTimeout(() => {
        this.audio.play('sfx.treat', { step: 4 });
        this.haptics.pulse(8);
      }, 450);
    }
    html(
      $('screen'),
      `<div class="shelf">
        <div class="shelf-head"><button class="ck-btn round small cream" data-a="prev" aria-label="Previous" ${ch <= 1 ? 'disabled' : ''}>${icon('back')}</button>
          <h2>${RIGS[world - 1].name}<small>${ch} / ${CHAPTERS}</small></h2>
          <button class="ck-btn round small cream" data-a="next" aria-label="Next" ${ch >= CHAPTERS ? 'disabled' : ''}>${icon('next')}</button></div>
        <div class="goals">${goalsOf(ch).map((g, k) => {
          const p = goalProgress(g, ch, this.save.levels);
          const done = !!this.save.flags[`goal.${ch}.${k}`] || p >= g.need;
          return `<button class="goal hit ${done ? 'on' : ''}" data-goal="${k}" aria-label="${esc(g.text)}">${icon((['star', 'paw', 'crown'] as const)[k], 16)}<b>${done ? icon('check', 14) : `${p}/${g.need}`}</b></button>`;
        }).join('')}</div>
        <div class="grid">${medals.join('')}</div>
        <div class="shelf-foot"><button class="ck-btn round small cream" data-a="home" aria-label="Home">${icon('home')}</button>
          <span class="ck-pill">${icon('star', 18)} ${totalStars(this.save)}</span>
          <span class="ck-pill jar">${icon('jar', 18)} ${this.save.jar}/${TUNING.jarSize}</span>
          <button class="ck-btn round small pink" data-a="album" aria-label="Album">${icon('album')}</button>
          <button class="ck-btn round small sky" data-a="settings" aria-label="Settings">${icon('settings')}</button></div>
        <div class="shelf-build">${BUILD}</div>
      </div>`,
    );
    $('screen').onclick = (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-n],[data-goal]');
      if (!t) return;
      this.audio.unlock();
      this.haptics.pulse(8);
      if (t.dataset.goal) {
        // one of Mama's goals: what it asks
        this.audio.play('ui.tap');
        this.toast('heart', goalsOf(ch)[Number(t.dataset.goal)].text);
        return;
      }
      if (t.dataset.n) {
        const n = Number(t.dataset.n);
        if (n > upto) {
          this.audio.play('ui.locked');
          t.classList.remove('rattle');
          void t.offsetWidth;
          t.classList.add('rattle');
          return;
        }
        this.audio.play('ui.tap');
        this.startLevel(n);
        return;
      }
      this.audio.play('ui.tap');
      const a = t.dataset.a;
      if (a === 'prev') this.showShelf(ch - 1);
      else if (a === 'next') this.showShelf(ch + 1);
      else if (a === 'home') this.showTitle();
      else if (a === 'album') this.showAlbum();
      else if (a === 'settings') this.settingsSheet();
    };
    this.audio.startMusic(world);
    this.audio.setStems({ bed: 1, lead: 1, counter: 0, sparkle: 0 });
  }

  /**
   * The album (docs/13 phase 5): a world's 28 pictures, each a silhouette until a level that shows it is cleared; a
   * world's tab ticks when its set is complete (its reward: three stickers, its basket and bowl in the Playroom). A
   * collected picture opens the turning sculpture of a cleared level that shows it.
   */
  showAlbum(page = 0): void {
    this.leaveLevel();
    this.screen = 'shelf';
    const world = Math.max(1, Math.min(5, page || 1));
    const got = collected(LEVELS, this.save.levels);
    const subs = SUBJECTS.filter((s) => s.world === world);
    const tabs = [1, 2, 3, 4, 5].map((w) => {
      const n = worldCount(got, w);
      return `<button class="ck-btn small ${w === world ? 'pink' : 'cream'} hit album-tab" data-w="${w}" aria-label="${RIGS[w - 1].name}">${n >= PER_WORLD ? icon('check', 14) : `${n}`}</button>`;
    }).join('');
    const cells = subs.map((s, i) => {
      const have = got.has(s.name);
      return `<button class="medal hit ${have ? '' : 'locked'}" data-s="${i}" aria-label="${have ? esc(s.name) : 'Not found yet'}"><img alt="" src="${this.pixelImg(have ? s.name : `?${s.name}`, have ? s.rows : s.rows.map((r) => r.replace(/[^.]/g, 'K')))}" /></button>`;
    }).join('');
    const n = worldCount(got, world);
    html(
      $('screen'),
      `<div class="shelf">
        <div class="shelf-head"><span></span><h2>${RIGS[world - 1].name}<small>${n} / ${PER_WORLD}${n >= PER_WORLD ? ` ${icon('check', 14)}` : ''}</small></h2><span></span></div>
        <div class="album-tabs">${tabs}</div>
        <div class="grid album-grid">${cells}</div>
        <div class="shelf-foot"><button class="ck-btn round small cream" data-a="back" aria-label="Back">${icon('back')}</button></div>
      </div>`,
    );
    $('screen').onclick = (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-s],[data-w]');
      if (!t) return;
      if (t.dataset.w) {
        this.audio.play('ui.tap');
        this.showAlbum(Number(t.dataset.w));
        return;
      }
      if (t.dataset.s) {
        const s = subs[Number(t.dataset.s)];
        const lv = got.has(s.name) ? LEVELS.find((l) => this.save.levels[l.id] && l.world === world && subjectsOf(l.name, l.world).includes(s.name)) : undefined;
        if (!lv) {
          this.audio.play('ui.locked');
          return;
        }
        this.audio.play('ui.tap');
        this.sculpture(lv.n, world);
        return;
      }
      this.audio.play('ui.back');
      this.showShelf();
    };
  }

  /** The album's photo view: the picture as a slowly turning sculpture with kittens asleep around it. */
  sculpture(n: number, page: number): void {
    this.screen = 'album';
    const lv = levelByNumber(n);
    this.stage.showPicture(lv, 'album');
    html($('screen'), `<div class="title" style="justify-content:flex-end"><button class="ck-btn round cream hit" data-a="back" aria-label="Back">${icon('back')}</button></div>`);
    $('screen').onclick = (e) => {
      if (!(e.target as HTMLElement).closest('[data-a]')) return;
      this.audio.play('ui.back');
      this.showAlbum(page);
    };
    this.audio.startMusic(lv.world);
    this.audio.setStems({ bed: 1, lead: 1, counter: 0, sparkle: 0 });
  }

  // ---- debug panel (?debug=1) -------------------------------------------------------------------------

  buildDebug(): void {
    const d = $('debug');
    d.classList.add('on');
    d.innerHTML = `<div id="dbg-stats"></div>
      <input id="dbg-n" type="number" min="1" max="${LEVEL_COUNT}" value="1" /><button data-d="go">go</button><button data-d="auto">auto-solve</button><button data-d="skip">skip</button>
      <button data-d="boost">+boosters</button><button data-d="win">win</button><button data-d="reset">reset save</button><br/>
      <button data-d="low">low</button><button data-d="mid">mid</button><button data-d="high">high</button>
      <button data-d="bloom">bloom</button><button data-d="tilt">tilt</button><button data-d="shadows">shadows</button>
      <select id="dbg-speed"><option>1</option><option>0.25</option><option>0.5</option><option>2</option><option>4</option></select>`;
    d.onclick = (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-d]');
      if (!t) return;
      const a = t.dataset.d!;
      if (a === 'go') this.startLevel(Number(($('dbg-n') as HTMLInputElement).value));
      else if (a === 'auto') this.startAuto();
      else if (a === 'skip') this.dir?.drain(this.events);
      else if (a === 'boost') {
        for (const b of ['rewind', 'cushion', 'whistle'] as BoosterId[]) {
          this.save.boosters[b] = 9;
          this.save.flags[`intro.${b}`] = true;
        }
        this.persist();
        if (this.screen === 'level') this.buildHud();
      } else if (a === 'win' && this.level) {
        recordWin(this.save, this.level.n, 3, 0, LEVEL_COUNT);
        this.persist();
        this.showShelf();
      } else if (a === 'reset') {
        this.save = freshSave();
        this.persist();
        this.showTitle();
      } else if (a === 'low' || a === 'mid' || a === 'high') {
        this.governor.enabled = false;
        this.setTier(a);
      } else if (a === 'bloom') this.stage.look.fx.bloom = this.stage.look.fx.bloom ? 0 : 0.3;
      else if (a === 'tilt') this.stage.look.fx.tilt = this.stage.look.fx.tilt ? 0 : 1;
      else if (a === 'shadows') this.stage.look.fx.shadows = !this.stage.look.fx.shadows;
    };
    ($('dbg-speed') as HTMLSelectElement).onchange = (e) => {
      if (this.dir) this.dir.speed = Number((e.target as HTMLSelectElement).value);
    };
  }

  dbgAt = 0;
  updateDebug(): void {
    if (this.time - this.dbgAt < 0.5) return;
    this.dbgAt = this.time;
    const a = [...this.frameMs].sort((x, y) => x - y);
    const q = (p: number) => (a[Math.floor(a.length * p)] ?? 0).toFixed(1);
    const info = this.stage.info();
    const hash = this.ctrl ? hashState(this.ctrl.state).toString(36) : '-';
    $('dbg-stats').textContent = `${this.stage.tier} x${this.governor.scale.toFixed(2)} | ms p50 ${q(0.5)} p90 ${q(0.9)} p99 ${q(0.99)} | draws ${info.draws} tris ${(info.tris / 1000).toFixed(0)}k | L${this.level?.n ?? '-'} ${this.ctrl?.status ?? ''} hash ${hash} | eat ${this.audio.stats.maxEat} gr ${this.audio.stats.maxReduction.toFixed(1)}dB`;
  }

  // ---- scripted screenshots (?shot=name) ---------------------------------------------------------------

  async shot(name: string): Promise<void> {
    const done = () => ((window as unknown as { __shotReady: boolean }).__shotReady = true);
    const n = Number(params.get('n') ?? 8);
    const step = (sec: number) => {
      for (let t = 0; t < sec; t += 1 / 60) {
        this.time += 1 / 60;
        this.events.length = 0;
        this.dir?.update(1 / 60, this.events);
        for (const e of this.events) {
          if (this.level && this.ctrl && this.dir) juice(e, { stage: this.stage, audio: this.audio, haptics: this.haptics, level: this.level, ctrl: this.ctrl, dir: this.dir, reducedMotion: this.reducedMotion, total: this.totalBlocks });
          if (e.type === 'clear') this.onWin();
          if (e.type === 'jam') this.onJam();
        }
        this.stage.frame(this.time, 1 / 60);
      }
    };
    const playTaps = (k: number, gap = 2.5) => {
      for (let i = 0; i < k && this.ctrl && this.level; i++) {
        this.tapLane(this.level.solution[this.ctrl.taps], 0);
        step(gap);
      }
    };
    await new Promise((r) => setTimeout(r, 300));
    if (name === 'playthrough') {
      const r = await this.playthrough();
      (window as unknown as { __playthrough: unknown }).__playthrough = r;
      console.log(`PLAYTHROUGH ${JSON.stringify(r)}`);
      done();
      return;
    }
    if (name === 'stress') {
      // milestone 2, acceptance 4: auto-solve at 2x with sound on (the PC's Chrome is muted), read the mix stats
      this.audio.muted = false;
      this.audio.unlock();
      this.applySettings();
      this.startLevel(n);
      this.tut.on = false;
      this.speed2x = true;
      this.dir!.speed = 2;
      await new Promise((r) => setTimeout(r, 1500));
      this.startAuto();
      const t0 = performance.now();
      // kittens are never sped up, so a big level takes minutes even at 2x
      while (this.result !== 'win' && performance.now() - t0 < 600000) await new Promise((r) => setTimeout(r, 250));
      const a = [...this.frameMs].sort((x, y) => x - y);
      const r = { level: n, won: this.result === 'win', seconds: Math.round((performance.now() - t0) / 100) / 10, ...this.audio.stats, context: this.audio.ctx?.state, p50: a[a.length >> 1], p90: a[Math.floor(a.length * 0.9)] };
      (window as unknown as { __stress: unknown }).__stress = r;
      done();
      return;
    }
    if (name === 'crowd') {
      // owner, 2026-11-27: kittens never go through one another. Auto-solve at 2x (fast taps, a crowded board) and
      // count the frames where two kittens on the ground still overlap with neither hopping
      this.startLevel(n);
      this.tut.on = false;
      this.speed2x = true;
      this.dir!.speed = 2;
      this.stage.crowdStats = { frames: 0, overlaps: 0 };
      // and (owner: kittens "just clip through" the basket) frames where one passes a basket's wall below its rim
      this.stage.rimStats = { over: 0, low: 0, deepest: 0 };
      await new Promise((r) => setTimeout(r, 800));
      this.startAuto();
      const t0 = performance.now();
      while (this.result !== 'win' && performance.now() - t0 < 600000) await new Promise((r) => setTimeout(r, 250));
      const r = { level: n, won: this.result === 'win', seconds: Math.round((performance.now() - t0) / 100) / 10, ...this.stage.crowdStats, rim: this.stage.rimStats };
      (window as unknown as { __stress: unknown }).__stress = r;
      done();
      return;
    }
    if (name === 'title') this.showTitle();
    else if (name === 'shelf') this.showShelf(Number(params.get('chapter') ?? 1));
    else if (name === 'settings') {
      this.showShelf(1);
      this.settingsSheet();
    } else if (name === 'album') {
      this.sculpture(n, 0);
      step(3);
    } else {
      this.startLevel(n);
      this.tut.on = false;
      if (name === 'start') step(1.6);
      else if (name === 'swarm') {
        playTaps(Number(params.get('taps') ?? 2));
        this.tapLane(this.level!.solution[this.ctrl!.taps], 0);
        step(Number(params.get('at') ?? 1.0));
        // hop=1: play on until a kitten is high in a leapfrog hop (the picture of it)
        if (params.has('hop')) for (let i = 0; i < 1800 && this.stage.maxLift < 0.85; i++) step(1 / 60);
      } else if (name === 'warn' || name === 'fail' || name === 'wait') {
        // random taps (seeded) until the tray is one short of full, or jammed
        const rng = mulberry32(Number(params.get('seed') ?? 1));
        for (let tries = 0; tries < 400 && this.ctrl; tries++) {
          this.startLevel(n);
          this.tut.on = false;
          while (this.ctrl.status === 'playing') {
            const lanes = this.level!.lanes.map((_, i) => i).filter((i) => this.ctrl!.canTap(i));
            const lane = lanes[Math.floor(rng() * lanes.length)];
            this.tapLane(lane, 0);
            this.dir!.drain(this.events);
            this.events.length = 0;
            if (name === 'wait' && this.ctrl.waiting >= 1) break;
            if (name === 'warn' && this.ctrl.free === 1) break;
          }
          if ((name === 'fail' && this.ctrl.status === 'jammed') || (name === 'warn' && this.ctrl.free === 1) || (name === 'wait' && this.ctrl.waiting >= 1 && this.ctrl.status === 'playing')) break;
        }
        this.stage.syncPictureFromRules(false);
        if (this.ctrl?.status === 'jammed') this.onJam();
        step(name === 'fail' ? 2.2 : 1.2);
        if (name === 'fail') await new Promise((r) => setTimeout(r, 1700));
      } else if (name === 'win' || name === 'wincard') {
        playTaps(this.level!.solution.length - 1, 1.2);
        this.tapLane(this.level!.solution[this.ctrl!.taps], 0);
        // nothing is sped up: play on until the picture is cleared, then into the win sequence
        for (let i = 0; i < 900 && this.result !== 'win'; i++) step(1);
        step(name === 'win' ? 5 : 5.3);
        if (name === 'wincard') await new Promise((r) => setTimeout(r, 5900)); // the card opens at 5.3 s
      }
    }
    this.frozen = this.time;
    await new Promise((r) => setTimeout(r, 600));
    done();
  }
}

// ---- level thumbnails (the shelf and the album) ----------------------------------------------------------

const thumbs = new Map<string, string>();
function thumb(lv: LevelData, locked: boolean): string {
  const key = `${lv.id}${locked ? 'L' : ''}`;
  const have = thumbs.get(key);
  if (have) return have;
  const s = Math.max(1, Math.floor(64 / Math.max(lv.w, lv.h)));
  const c = document.createElement('canvas');
  c.width = lv.w * s;
  c.height = lv.h * s;
  const g = c.getContext('2d')!;
  lv.rows.forEach((row, y) => {
    for (let x = 0; x < lv.w; x++) {
      const id = '.ROYGTBVPNWKC'.indexOf(row[x]);
      if (id <= 0) continue;
      const col = locked ? 0xb8a890 : FLAVOURS[id].block;
      g.fillStyle = `#${col.toString(16).padStart(6, '0')}`;
      g.fillRect(x * s, y * s, s, s);
    }
  });
  const url = c.toDataURL();
  thumbs.set(key, url);
  return url;
}

new App();
void levelNumber;
