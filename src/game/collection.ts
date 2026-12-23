/**
 * Collections, Mama's goals and the daily treat (docs/13_PLAN_ALIVE_AND_EXTRAS.md, phase 5), the rules without the
 * screens: which picture subjects a cleared level shows, a world's set complete, each chapter's three goals, the
 * extra stickers they unlock, today's daily treat and its streak.
 */
import { PICTURES } from '../assets/levels/pictures.ts';
import { MORE_PICTURES } from '../assets/levels/pictures_more.ts';
import type { LevelRecord, Save } from './save.ts';

export interface Subject {
  name: string;
  world: number;
  rows: string[];
}

/** The 140 hand-drawn subjects, 28 a world (the first twenty, then the eight newer ones). */
export const SUBJECTS: Subject[] = [...PICTURES, ...MORE_PICTURES].map((p) => ({ name: p.name, world: p.world, rows: p.rows }));
export const PER_WORLD = 28;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** each world's subjects, longest name first (so "Lemon jelly" is matched before "Lemon"), with their patterns */
const BY_WORLD = [1, 2, 3, 4, 5].map((w) =>
  SUBJECTS.filter((s) => s.world === w)
    .sort((a, b) => b.name.length - a.name.length)
    .map((s) => ({ s, re: new RegExp(`\\b${esc(s.name)}\\b`, 'i') })),
);

/** The subjects a level of world `world` called `name` shows ("Giant baguette", "Churros and Bagel", "Bagel feast"). */
export function subjectsOf(name: string, world: number): string[] {
  const out: string[] = [];
  let rest = name;
  for (const { s, re } of BY_WORLD[world - 1] ?? []) {
    if (!re.test(rest)) continue;
    out.push(s.name);
    rest = rest.replace(re, ' ');
  }
  return out;
}

/** Every subject shown by a cleared level. */
export function collected(levels: Iterable<{ id: string; name: string; world: number }>, records: Record<string, LevelRecord>): Set<string> {
  const got = new Set<string>();
  for (const l of levels) if (records[l.id]) for (const n of subjectsOf(l.name, l.world)) got.add(n);
  return got;
}

/** How many of world w's subjects are collected. */
export const worldCount = (got: Set<string>, w: number): number => SUBJECTS.filter((s) => s.world === w && got.has(s.name)).length;

// ---- the extra stickers ---------------------------------------------------------------------------------------------

/**
 * Fifteen stickers to earn (three a world, drawn in decorate.ts after the eight everyone has): a world's set complete
 * gives its three; a goal met or a daily treat gives the next one not yet had.
 */
export const EXTRA_STICKERS = 15;

/** The extra stickers had (indices 0..14), from the save. */
export function stickersHad(s: Save): number[] {
  const v = s.stickers;
  return Array.isArray(v) ? [...new Set(v.filter((k): k is number => Number.isInteger(k) && k >= 0 && k < EXTRA_STICKERS))].sort((a, b) => a - b) : [];
}

/** Gives sticker k (or, k < 0, the first not yet had); returns the one given, or -1 when there is none to give. */
export function giveSticker(s: Save, k = -1): number {
  const had = stickersHad(s);
  if (k < 0) for (let i = 0; i < EXTRA_STICKERS && k < 0; i++) if (!had.includes(i)) k = i;
  if (k < 0 || had.includes(k)) return -1;
  s.stickers = [...had, k].sort((a, b) => a - b);
  return k;
}

/** The world sets already rewarded (their stickers given, their basket and bowl in the Playroom). */
export function worldsDone(s: Save): number[] {
  return [1, 2, 3, 4, 5].filter((w) => s.flags[`set.w${w}`]);
}

/** Worlds whose 28 subjects are all collected and not yet rewarded: rewards them (flags, the three stickers). */
export function newWorldSets(s: Save, got: Set<string>): number[] {
  const out: number[] = [];
  for (let w = 1; w <= 5; w++) {
    if (s.flags[`set.w${w}`] || worldCount(got, w) < PER_WORLD) continue;
    s.flags[`set.w${w}`] = true;
    for (let k = 0; k < 3; k++) giveSticker(s, (w - 1) * 3 + k);
    out.push(w);
  }
  return out;
}

// ---- Mama's goals ---------------------------------------------------------------------------------------------------

export interface Goal {
  kind: 'stars3' | 'clean' | 'last';
  /** how many it takes */
  need: number;
  text: string;
}

/** A chapter's three goals (chapter 1..25, twenty levels each). */
export function goalsOf(ch: number): Goal[] {
  const n3 = 6 + (ch % 3) * 2;
  const nc = 8 + (ch % 2) * 4;
  return [
    { kind: 'stars3', need: n3, text: `Three stars on ${n3} levels` },
    { kind: 'clean', need: nc, text: `Win ${nc} levels without boosters` },
    { kind: 'last', need: 1, text: `Three stars on level ${ch * 20}` },
  ];
}

const idOf = (n: number): string => `L${String(n).padStart(3, '0')}`;

/** How far a goal of chapter ch is (0..need). */
export function goalProgress(g: Goal, ch: number, levels: Record<string, LevelRecord>): number {
  if (g.kind === 'last') return (levels[idOf(ch * 20)]?.stars ?? 0) >= 3 ? 1 : 0;
  let n = 0;
  for (let i = (ch - 1) * 20 + 1; i <= ch * 20; i++) {
    const r = levels[idOf(i)];
    if (r && (g.kind === 'stars3' ? r.stars >= 3 : r.clean)) n++;
  }
  return Math.min(g.need, n);
}

/** Goals of chapter ch met now and not before: marks them (flags) and returns their indices (0..2). */
export function newGoals(s: Save, ch: number): number[] {
  const out: number[] = [];
  goalsOf(ch).forEach((g, k) => {
    if (s.flags[`goal.${ch}.${k}`] || goalProgress(g, ch, s.levels) < g.need) return;
    s.flags[`goal.${ch}.${k}`] = true;
    out.push(k);
  });
  return out;
}

// ---- the daily treat ------------------------------------------------------------------------------------------------

/** How many daily treats there are (src/assets/levels/daily.json), and the level numbers they play under. */
export const DAILY_COUNT = 60;
export const DAILY_BASE = 10000;
export const isDaily = (n: number): boolean => n > DAILY_BASE && n <= DAILY_BASE + DAILY_COUNT;

/** The day (local calendar), as a whole number of days since 2026-01-01. */
export function dayOf(d: Date): number {
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 86400000);
}

/** Today's daily treat: its level number. */
export const dailyFor = (day: number): number => DAILY_BASE + 1 + (((day % DAILY_COUNT) + DAILY_COUNT) % DAILY_COUNT);

export interface DailyState {
  /** the last day a daily treat was won, and how many days in a row */
  last: number;
  streak: number;
}

export function dailyState(s: Save): DailyState {
  const d = s.daily as Partial<DailyState> | undefined;
  return { last: Number.isInteger(d?.last) ? d!.last! : -999, streak: Number.isInteger(d?.streak) && d!.streak! > 0 ? d!.streak! : 0 };
}

/** The streak as it stands today (0 when a day was missed). */
export function streakToday(s: Save, day: number): number {
  const d = dailyState(s);
  return d.last === day || d.last === day - 1 ? d.streak : 0;
}

/**
 * The treat of `day` won: true the first time (the streak goes on, or starts again). `day` is the day it was begun: one
 * finished after midnight still counts for its own day, and the new day's treat is there to win as well.
 */
export function winDaily(s: Save, day: number): boolean {
  const d = dailyState(s);
  if (d.last >= day) return false;
  s.daily = { last: day, streak: d.last === day - 1 ? d.streak + 1 : 1 };
  return true;
}
