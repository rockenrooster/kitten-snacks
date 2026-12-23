/**
 * Save data (tech spec 4.3) and the small economy around it: stars, the Treat Jar, boosters, unlocking.
 * One JSON document under `crumbkins.save.v1`; the previous good copy under `.bak`. Unknown fields are kept, missing
 * fields get defaults, a broken document falls back to `.bak`, then to a fresh save. Pure functions + a storage
 * adapter, so the tests run without a browser.
 */
import { BOOSTERS, type BoosterId, TUNING } from './tuning.ts';
import { treatsEver } from './friends.ts';
import { idOf } from './levels.ts';

export type TierSetting = 'auto' | 'low' | 'mid' | 'high';

export interface Settings {
  music: number;
  sfx: number;
  haptics: boolean;
  symbols: boolean;
  cvdPalette: boolean;
  /** null = follow the system setting */
  reducedMotion: boolean | null;
  hints: boolean;
  keep2x: boolean;
  tier: TierSetting;
}

export interface LevelRecord {
  stars: number;
  peak: number;
  clears: number;
  /** won at least once without a booster (Mama's goals, docs/13 phase 5) */
  clean?: boolean;
}

export interface Save {
  v: 1;
  levels: Record<string, LevelRecord>;
  /** the first level not yet cleared */
  next: string;
  boosters: Record<BoosterId, number>;
  jar: number;
  /** jar payouts so far (the cycle Rewind, Cushion, Whistle) */
  paid: number;
  fails: Record<string, number>;
  flags: Record<string, boolean>;
  settings: Settings;
  /** the graphics tier found out and what the governor has learned (tier.ts PerfSave; checked there) */
  perf: { tier: string; scale: number; learn?: unknown };
  /** the 2x toggle, when "speed 2x remembered" is on */
  speed2x: boolean;
  [extra: string]: unknown;
}

export const SAVE_KEY = 'crumbkins.save.v1';
export const BAK_KEY = 'crumbkins.save.v1.bak';

export function freshSave(): Save {
  return {
    v: 1,
    levels: {},
    next: idOf(1),
    boosters: { rewind: 0, cushion: 0, whistle: 0 },
    jar: 0,
    paid: 0,
    fails: {},
    flags: {},
    settings: { music: 0.7, sfx: 0.8, haptics: true, symbols: false, cvdPalette: false, reducedMotion: null, hints: false, keep2x: false, tier: 'auto' },
    perf: { tier: '', scale: 1 },
    speed2x: false,
  };
}

const isObj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object' && !Array.isArray(o);
const num = (v: unknown, d: number, lo = -Infinity, hi = Infinity) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

/** Reads a save document. Returns null when it cannot be used at all. */
export function parseSave(text: string | null | undefined): Save | null {
  if (!text) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(raw) || raw.v !== 1) return null;
  const d = freshSave();
  const s: Save = { ...raw, ...d } as Save; // unknown fields kept; known ones rebuilt below
  for (const k of Object.keys(raw)) if (!(k in d)) s[k] = raw[k];
  if (isObj(raw.levels)) {
    for (const [id, r] of Object.entries(raw.levels)) {
      if (!isObj(r) || !/^L\d{3}$/.test(id)) continue;
      s.levels[id] = { stars: num(r.stars, 0, 0, 3), peak: num(r.peak, 0, 0), clears: num(r.clears, 0, 0), ...(r.clean === true ? { clean: true } : {}) };
    }
  }
  s.next = typeof raw.next === 'string' && /^L\d{3}$/.test(raw.next) ? raw.next : d.next;
  if (isObj(raw.boosters)) for (const b of BOOSTERS) s.boosters[b] = num(raw.boosters[b], 0, 0, TUNING.boosterMax);
  s.jar = num(raw.jar, 0, 0, TUNING.jarSize - 1);
  s.paid = num(raw.paid, 0, 0);
  if (isObj(raw.fails)) for (const [k, v] of Object.entries(raw.fails)) s.fails[k] = num(v, 0, 0);
  if (isObj(raw.flags)) for (const [k, v] of Object.entries(raw.flags)) s.flags[k] = !!v;
  if (isObj(raw.settings)) {
    const r = raw.settings;
    const st = s.settings;
    st.music = num(r.music, st.music, 0, 1);
    st.sfx = num(r.sfx, st.sfx, 0, 1);
    st.haptics = bool(r.haptics, st.haptics);
    st.symbols = bool(r.symbols, st.symbols);
    st.cvdPalette = bool(r.cvdPalette, st.cvdPalette);
    st.reducedMotion = r.reducedMotion === null ? null : bool(r.reducedMotion, false);
    st.hints = bool(r.hints, st.hints);
    st.keep2x = bool(r.keep2x, st.keep2x);
    st.tier = (['auto', 'low', 'mid', 'high'] as const).includes(r.tier as TierSetting) ? (r.tier as TierSetting) : 'auto';
  }
  if (isObj(raw.perf)) s.perf = { tier: typeof raw.perf.tier === 'string' ? raw.perf.tier : '', scale: num(raw.perf.scale, 1, 0.3, 1), ...(isObj(raw.perf.learn) ? { learn: raw.perf.learn } : {}) };
  s.speed2x = bool(raw.speed2x, false);
  return s;
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem?(k: string): void;
}

/** The save, from the main copy, else the backup, else fresh. Never throws. */
export function loadSave(store: KV | null): Save {
  try {
    return parseSave(store?.getItem(SAVE_KEY)) ?? parseSave(store?.getItem(BAK_KEY)) ?? freshSave();
  } catch {
    return freshSave();
  }
}

/**
 * Writes the save; the copy it replaces becomes the backup (only if that copy was readable). A full storage never
 * keeps the save itself from being written: no room for the backup, the save still goes; no room for the save, the
 * backup makes way for it.
 */
export function writeSave(store: KV | null, s: Save): void {
  if (!store) return;
  const json = JSON.stringify(s);
  try {
    const prev = store.getItem(SAVE_KEY);
    if (prev && prev !== json && parseSave(prev)) store.setItem(BAK_KEY, prev);
  } catch {
    /* no room for the backup */
  }
  try {
    store.setItem(SAVE_KEY, json);
  } catch {
    try {
      store.removeItem?.(BAK_KEY);
      store.setItem(SAVE_KEY, json);
    } catch {
      /* storage full or blocked: the game goes on */
    }
  }
}

// ---- economy ---------------------------------------------------------------------------------------

export const levelNumber = (id: string): number => Number(id.slice(1));

/** The highest level number that may be played. */
export function unlockedUpTo(s: Save, total: number): number {
  return Math.min(total, levelNumber(s.next));
}

export interface WinResult {
  stars: number;
  newStars: number;
  /** jar fill after each new treat */
  treats: number[];
  /** boosters the jar paid out */
  payouts: BoosterId[];
  /** full jars with every booster at its most: this many more treats toward the next friend */
  extra: number;
  unlocked: number;
  best: boolean;
}

/**
 * n treats into the jar: its fill after each, and what it paid. A full jar pays a booster, in turn; one that is at its
 * most already lets the next have its turn (review, 2026-12-22: 279 of 300 used to be thrown away), and with all three at
 * their most it gives a few more treats toward the next friend instead. Every treat counts toward the friends as well
 * (friends.ts).
 */
export function addTreats(s: Save, n: number): { treats: number[]; payouts: BoosterId[]; extra: number } {
  const ever = treatsEver(s);
  const treats: number[] = [];
  const payouts: BoosterId[] = [];
  let extra = 0;
  for (let i = 0; i < n; i++) {
    s.jar++;
    treats.push(s.jar);
    if (s.jar < TUNING.jarSize) continue;
    s.jar = 0;
    let turn = 0;
    while (turn < BOOSTERS.length && s.boosters[BOOSTERS[(s.paid + turn) % BOOSTERS.length]] >= TUNING.boosterMax) turn++;
    if (turn < BOOSTERS.length) {
      const b = BOOSTERS[(s.paid + turn) % BOOSTERS.length];
      s.paid += turn + 1;
      s.boosters[b]++;
      payouts.push(b);
    } else extra += TUNING.jarExtra;
  }
  s.treats = ever + n + extra;
  return { treats, payouts, extra };
}

/** A level won with `stars`; `clean`: without a booster. */
export function recordWin(s: Save, n: number, stars: number, peak: number, total: number, clean = false): WinResult {
  const id = idOf(n);
  const old = s.levels[id];
  const newStars = Math.max(0, stars - (old?.stars ?? 0));
  // (counted before this level's stars are in the save: an old save counts its treats from them)
  const { treats, payouts, extra } = addTreats(s, newStars);
  s.levels[id] = { stars: Math.max(stars, old?.stars ?? 0), peak: old ? Math.min(old.peak, peak) : peak, clears: (old?.clears ?? 0) + 1, ...(clean || old?.clean ? { clean: true } : {}) };
  s.fails[id] = 0;
  delete s.fails[id];
  let unlocked = 0;
  if (n >= levelNumber(s.next)) {
    s.next = idOf(n + 1);
    if (n < total) unlocked = n + 1;
  }
  return { stars, newStars, treats, payouts, extra, unlocked, best: !old || stars > old.stars };
}

/** A jam: counts fails in a row on this level. Returns the count. */
export function recordFail(s: Save, n: number): number {
  const id = idOf(n);
  s.fails[id] = (s.fails[id] ?? 0) + 1;
  return s.fails[id];
}

/** Mama lends a cushion after three fails in a row (kindness rule). */
export function kindness(s: Save, n: number): boolean {
  return (s.fails[idOf(n)] ?? 0) >= TUNING.kindnessFails;
}

/** Levels 5, 8 and 11 each introduce a booster with two free charges (once). Returns the booster introduced, if any. */
export function introduce(s: Save, n: number): BoosterId | null {
  for (const b of BOOSTERS) {
    if (TUNING.boosterIntro[b] === n && !s.flags[`intro.${b}`]) {
      s.flags[`intro.${b}`] = true;
      s.boosters[b] = Math.min(TUNING.boosterMax, s.boosters[b] + TUNING.boosterIntroCharges);
      return b;
    }
  }
  return null;
}

/**
 * The booster level n teaches, for as long as the level has not been won: the first use of it there is the lesson, and
 * costs no star (it used to make the win worth one: the game punished what its own paw had asked for).
 */
export function lessonOf(s: Save, n: number): BoosterId | null {
  if (s.levels[idOf(n)]) return null;
  return BOOSTERS.find((b) => TUNING.boosterIntro[b] === n) ?? null;
}

/** May this booster be used yet (introduced or owned)? */
export function boosterKnown(s: Save, b: BoosterId): boolean {
  return !!s.flags[`intro.${b}`] || s.boosters[b] > 0;
}

/** Spend one charge. */
export function spend(s: Save, b: BoosterId): boolean {
  if (s.boosters[b] <= 0) return false;
  s.boosters[b]--;
  return true;
}

export function totalStars(s: Save): number {
  let n = 0;
  for (const r of Object.values(s.levels)) n += r.stars;
  return n;
}
