/**
 * How a kitten goes from one clip to the next (owner, 2026-12-22: "transition animations are missing"). Every change
 * cross-fades; from one way to be into another (asleep, sitting, standing, running: kittenClips.ts stanceOf) a short
 * clip plays in between, that ends where the next one begins. Used by the Playroom's kittens and by those on the title
 * and in the album. Pure: the caller brings its own clock (seconds).
 */
import { KITTEN_CLIPS, transitionClip } from '../assets/art/kittenClips.ts';

/** Looping clips keep their phase when asked for again (starting one over would jump). */
export const LOOPS: ReadonlySet<string> = new Set(KITTEN_CLIPS.filter((c) => c.loop).map((c) => c.id));
const LENGTH = new Map(KITTEN_CLIPS.map((c) => [c.id as string, c.duration]));
/** How long a clip plays, seconds (one round of a loop). */
export const clipLength = (id: string): number => LENGTH.get(id) ?? 0;

/** how long a change of clip cross-fades, by the new clip: sudden moves quickly, settling down slowly */
const FADE: Record<string, number> = {
  pounce: 0.07, hop_joy: 0.08, hop_in: 0.08, tumble: 0.06, bonk: 0.1, sneeze: 0.08, wiggle: 0.1, scamper: 0.14, zoomies: 0.1,
  nibble: 0.12, curl_sleep: 0.5, doze: 0.45, snuggle: 0.2, stretch: 0.3, look_up: 0.25, idle: 0.25, full_sit: 0.3, cuddle: 0.3,
  cuddle_l: 0.3, dangle: 0.12, groom: 0.15, yawn: 0.15, lap: 0.15, loaf: 0.25, startle: 0.05,
  get_up: 0.1, sit_down: 0.08, rise: 0.08, skid: 0.06, dash: 0.06,
};
const FADE_DEFAULT = 0.2;
/** out of a clip between two poses into the one it leads to: they meet, a short fade does */
const FADE_ON = 0.16;

export interface Posed {
  /** the clip and when it begins or began (its time is now - clipAt) */
  clip: string;
  clipAt: number;
  /** the clip between two poses that plays now, before `clip` begins at `clipAt` ('' none), and when it began */
  via: string;
  viaAt: number;
  /** the clip it is leaving (cross-fading from), when that began, and when and how long the fade */
  fromClip: string;
  fromAt: number;
  fadeAt: number;
  fade: number;
}

/** A kitten in `clip` since `at`, with nothing before it. */
export const posed = (clip: string, at: number): Posed => ({ clip, clipAt: at, via: '', viaAt: 0, fromClip: '', fromAt: 0, fadeAt: -10, fade: 0 });

/**
 * p goes over into `clip` at time t. Returns how long the clip in between takes: `clip` begins after it (0: at once).
 * `fast`: out of a run, or into one. `atOnce`: no time for anything in between. A loop asked for again goes on, a clip
 * that plays once starts over.
 */
export function poseTo(p: Posed, clip: string, t: number, fast = false, atOnce = false): number {
  const via = p.via;
  if (clip === p.clip && LOOPS.has(clip) && !(via && atOnce)) return via ? p.clipAt - t : 0;
  // on its way already: past the middle it is as good as there, before that still where it was
  const half = via !== '' && t - p.viaAt < 0.5 * (p.clipAt - p.viaAt);
  const was = half && p.fromClip ? p.fromClip : p.clip;
  let next: string = atOnce ? '' : transitionClip(was, clip, fast);
  if (via && !atOnce && !half && !next) {
    // the same way to be as the one it is on its way to: it finishes, then the new clip
    p.clip = clip;
    return p.clipAt - t;
  }
  if (next === via) next = '';
  p.fromClip = via || p.clip;
  p.fromAt = via ? p.viaAt : p.clipAt;
  p.fadeAt = t;
  p.fade = FADE[next || clip] ?? FADE_DEFAULT;
  p.clip = clip;
  p.via = next;
  p.viaAt = t;
  const wait = next ? clipLength(next) : 0;
  p.clipAt = t + wait;
  return wait;
}

/** Every step: the clip in between has played, the one it leads to begins. True in the step it does. */
export function poseStep(p: Posed, t: number): boolean {
  if (!p.via || t < p.clipAt) return false;
  p.fromClip = p.via;
  p.fromAt = p.viaAt;
  p.fadeAt = t;
  p.fade = Math.min(FADE[p.clip] ?? FADE_DEFAULT, FADE_ON);
  p.via = '';
  return true;
}

/** What to draw: a clip and when it began, and the one it fades into (`blend` 0: none). One object, used again. */
export const pose = { clip: '', at: 0, clipB: '', atB: 0, blend: 0 };
export function poseAt(p: Posed, t: number): typeof pose {
  const clip = p.via || p.clip;
  const at = p.via ? p.viaAt : p.clipAt;
  const u = p.fade > 0 && p.fromClip ? (t - p.fadeAt) / p.fade : 1;
  if (u < 1) {
    pose.clip = p.fromClip;
    pose.at = p.fromAt;
    pose.clipB = clip;
    pose.atB = at;
    pose.blend = u <= 0 ? 0 : u * u * (3 - 2 * u);
  } else {
    pose.clip = clip;
    pose.at = at;
    pose.blend = 0;
  }
  return pose;
}
