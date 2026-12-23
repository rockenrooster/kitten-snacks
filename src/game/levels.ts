/**
 * A level as the game sees it, and its conversion to the rules' LevelDef. No data import here, so Node tests can use
 * it; the game gets the list from the registry (`level.data`, see catalog.ts).
 */
import type { FoodMaterial } from '../assets/palette.ts';
import { LETTERS } from '../assets/palette.ts';
import type { Basket, LevelDef } from '../sim/rules.ts';

export interface LevelData {
  id: string;
  n: number;
  chapter: number;
  name: string;
  world: number;
  w: number;
  h: number;
  rows: string[];
  materials: Record<string, FoodMaterial>;
  slots: number;
  /** [letter, blocks it eats, and for a sleepy basket how many baskets must be sent before it wakes] */
  lanes: [string, number, number?][][];
  target: number;
  difficulty: { baskets: number; minSlots: number; pRandom: number; pGreedy: number; score: number; band: string };
  par: number;
  unique: boolean;
  solution: number[];
}

export const PER_CHAPTER = 20;
export const idOf = (n: number): string => `L${String(n).padStart(3, '0')}`;
export const worldOfChapter = (chapter: number): number => ((chapter - 1) % 5) + 1;

export function toLevelDef(l: LevelData, extraSlots = 0): LevelDef {
  const cells = new Uint8Array(l.w * l.h);
  l.rows.forEach((r, y) => {
    for (let x = 0; x < l.w; x++) cells[y * l.w + x] = Math.max(0, LETTERS.indexOf(r[x]));
  });
  return {
    id: l.id,
    w: l.w,
    h: l.h,
    cells,
    lanes: l.lanes.map((lane) => lane.map(([letter, cap, nap]): Basket => ({ color: LETTERS.indexOf(letter), cap, ...(nap ? { nap } : {}) }))),
    slots: l.slots + extraSlots,
  };
}

/** Food material of a colour in this level. */
export function materialOf(l: LevelData, color: number): FoodMaterial {
  return l.materials[LETTERS[color]] ?? 'frosting';
}
