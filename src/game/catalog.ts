/** The level list, from the asset registry. */
import { ASSETS } from '../assets/registry.ts';
import type { LevelData } from './levels.ts';

export const LEVELS = ASSETS['level.data'] as unknown as LevelData[];
export const LEVEL_COUNT = LEVELS.length;
export const CHAPTERS = Math.ceil(LEVEL_COUNT / 20);
/** The daily treats (collection.ts DAILY_BASE + 1 ..). */
export const DAILY = ASSETS['level.daily'] as unknown as LevelData[];
/** Level by number, 1-based, clamped. */
export const levelByNumber = (n: number): LevelData => LEVELS[Math.max(1, Math.min(LEVEL_COUNT, Math.round(n))) - 1];
