/**
 * When the friends come (docs/02_GAME_DESIGN.md section 16): every treat ever earned brings the next one nearer. The
 * first few come quickly, then about one a chapter to the end of the campaign; the very last comes for level 500 alone.
 * Pure rules on the save, tested without a browser; the friends themselves are data (src/assets/friends.ts).
 */
import { FRIENDS } from '../assets/friends.ts';
import type { Save } from './save.ts';

/** The friend that comes for the last level (the last in the list), not for treats. */
export const LAST_FRIEND = FRIENDS.length - 1;
const LAST_LEVEL = 'L500';

/** Treats friend k takes after the one before it: a quick start, then level (about a chapter's worth). */
const needOf = (k: number): number => Math.min(99, 10 + 14 * k);

/** Treats, all told, at which friend k is at the door. */
export const FRIEND_AT: number[] = [];
for (let k = 0, sum = 0; k < LAST_FRIEND; k++) FRIEND_AT.push((sum += needOf(k)));

/** Every treat ever earned. A save from before the friends: its stars and its goals met. */
export function treatsEver(s: Save): number {
  const v = s.treats;
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return Math.floor(v);
  let n = 0;
  for (const r of Object.values(s.levels)) n += r.stars;
  for (const k of Object.keys(s.flags)) if (k.startsWith('goal.') && s.flags[k]) n += 2;
  return n;
}

/** Friends who have moved in (places in FRIENDS, in the order they came). */
export function friendsIn(s: Save): number[] {
  const v = s.friends;
  return Array.isArray(v) ? [...new Set(v.filter((k): k is number => Number.isInteger(k) && k >= 0 && k < FRIENDS.length))] : [];
}

/** Friends waiting at the door, the next one first: earned, not let in yet. */
export function atTheDoor(s: Save): number[] {
  const had = new Set(friendsIn(s));
  const t = treatsEver(s);
  const out: number[] = [];
  for (let k = 0; k < LAST_FRIEND; k++) if (t >= FRIEND_AT[k] && !had.has(k)) out.push(k);
  if (s.levels[LAST_LEVEL] && !had.has(LAST_FRIEND)) out.push(LAST_FRIEND);
  return out;
}

/** Friend k comes in. False when it lives here already. */
export function letIn(s: Save, k: number): boolean {
  const had = friendsIn(s);
  if (had.includes(k)) return false;
  s.friends = [...had, k];
  return true;
}

/** The way to the next friend that treats bring: which one, treats so far on its stretch, how many it takes; null: all here. */
export function nextFriend(s: Save): { k: number; have: number; need: number } | null {
  const t = treatsEver(s);
  const k = FRIEND_AT.findIndex((n) => t < n);
  if (k < 0) return null;
  const from = k ? FRIEND_AT[k - 1] : 0;
  return { k, have: t - from, need: FRIEND_AT[k] - from };
}
