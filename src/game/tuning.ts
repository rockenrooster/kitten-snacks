/**
 * Every tunable number of the game (tech spec section 11). Times are seconds at 1x; distances are world units.
 * Look numbers live in the asset kit, sound levels in the baked files.
 */
export const TUNING = {
  // ---- the bite beat (GDD section 3) ----
  /** basket arc from its lane to a cushion */
  hop: 0.22,
  /** kittens spill out of a basket that just landed */
  tumble: 0.3,
  /**
   * A kitten's top pace, in kitten heights per second (owner, 2026-11-27: "Kittens should never move too fast for a
   * kitten, them queuing up is fine"). Nothing speeds a kitten past it: no frenzy, no catch-up, far blocks just take
   * longer. Only the player's own 2x toggle runs the whole clock faster. Was 9 (the pace the largest kittens always
   * had); 6.5 since the owner's "the kittens start moving so fast" (2026-11-27; levels about 21% longer: "21% longer is
   * fine").
   */
  runPace: 6.5,
  /** the shortest run */
  runMin: 0.14,
  /** a kitten's first bite of an outing starts with a butt-wiggle */
  wiggle: 0.18,
  pounce: 0.1,
  nibble: 0.18,
  /** a waiting basket's kittens react before they spill out again */
  react: 0.12,
  /** walking home (kitten heights per second, the shortest walk) and hopping in */
  waddlePace: 4.5,
  waddleMin: 0.25,
  /** the jump over the basket's wall onto its seat: the length of the hop_in clip, so it plays at its own pace */
  hopIn: 0.4,
  /** a full kitten sits back, round-bellied, before it waddles home */
  fullSit: 0.35,
  /** scamper stride: world units covered per scamper cycle, per unit of kitten height (feet do not slide) */
  stride: 0.95,
  /** basket: happy hop when full, then it slides off */
  happyHop: 0.32,
  /** a full basket slides off the table this long, easing in and out (kittens inside: never a whoosh) */
  leave: 1.1,
  /** a basket whose leaving time is not known yet hops away within this when a new one needs its cushion */
  forcedLeave: 0.3,
  /** after the last block: stillness before the shimmer and the win sequence */
  clearPause: 0.5,
  /** after the last basket of a jam has settled */
  jamPause: 0.35,

  // ---- input ----
  peekHold: 0.35,
  /** movement (CSS px) that turns a press into nothing */
  slop: 18,

  // ---- progression (GDD sections 5 and 6) ----
  jarSize: 6,
  boosterMax: 9,
  /** a full jar when every booster is at its most: this many more treats toward the next friend (friends.ts) */
  jarExtra: 3,
  boosterIntro: { rewind: 5, cushion: 8, whistle: 11 } as Record<'rewind' | 'cushion' | 'whistle', number>,
  boosterIntroCharges: 2,
  kindnessFails: 3,
  hintNodes: 5000,

  // ---- idle hint (juice 55) ----
  idleHint: 20,
} as const;

export type BoosterId = 'rewind' | 'cushion' | 'whistle';
export const BOOSTERS: BoosterId[] = ['rewind', 'cushion', 'whistle'];
