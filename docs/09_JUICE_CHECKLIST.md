# KITTEN SNACKS — Juice Checklist

Every small feedback effect, as one row: what the player sees, hears and feels. The engineer wires these in
`src/game/juice.ts` (one table from event to asset ids) and ticks the box when it is on screen and checked. Voice chances were raised on 2026-11-27 (owner: "Not hearing a lot of
mews"): the percentages in the Sound column are the plan; a ticked box on those rows means the row exists, the engineer sets the numbers. Ids refer
to the art and audio bibles. "RM" = what changes with reduced motion.

Status 2026-11-27 (engineer, from screenshots and code, not yet seen moving on a phone): [x] built, [~] built in
part (what is missing is named), [ ] not built. Second pass the same day finished all rows but one. The table is `src/game/juice.ts`; win and fail sequences are
`juiceWin` and `juiceJam` there, the visuals `src/game/stage.ts`.

## Level

| # | Moment | See | Hear | Feel | Done |
|---|---|---|---|---|---|
| 1 | Level opens | blocks drop in row by row (30 ms apart) with a small bounce; baskets hop into their lanes | `sfx.level.start`; `vox.mew.short` 40%, 0.6 s later | - | [x] |
| 2 | Idle basket in a lane | kittens peek and knead (`peek_knead`), blink, glance at the player | - | - | [x] |
| 3 | Finger down on a basket | basket squashes 8%, tap ripple `fx.tap` | - | light tick | [x] |
| 4 | Hold 350 ms (peek) | its blocks twinkle (`fx.sparkle`), tick or hourglass on the badge, the kittens look at the picture | `sfx.peek` | - | [x] |
| 5 | Tap accepted | basket jumps in an arc to its cushion (220 ms), lane baskets shuffle forward with an overshoot | `sfx.basket.pick` | light tick | [x] |
| 6 | Tap refused (tray full or not a front basket) | basket shakes left-right twice, cushions flash coral | `ui.locked` | - | [x] |
| 7 | Basket lands | cushion squashes and springs, dust ring `fx.land`, badge bounces | `sfx.basket.land` | medium | [x] |
| 8 | Kittens tumble out | `tumble` in a pile, then a shake | `sfx.tumble`; `vox.mew.short` 55%, otherwise `vox.squeak` 35% | - | [x] |
| 9 | Kitten runs | `scamper`, blob shadow follows, dust specks on turns | - | - | [x] |
| 10 | Block claimed | small wobble and a paw mark on the block | - | - | [x] |
| 11 | Before the first bite | `wiggle` then `pounce` | `sfx.pounce`; `vox.chirp` 20%, otherwise `vox.mew.short` 8% | - | [x] |
| 12 | Bite | `nibble`, cheeks puff | `sfx.eat.<material>`, `sfx.nom` under every second one | very light tick | [x] |
| 13 | Block eaten | squash, stretch, shrink (art bible 6.4), `fx.crumbs`, `fx.popring`, `fx.sugar`; frosting and cream also `fx.splat` | `sfx.pop` one scale step higher than the last | - | [x] |
| 14 | Neighbours of an eaten block | wobble for 350 ms, jelly longer (RM: off) | - | - | [x] |
| 15 | New blocks become reachable | one soft glint each | `sfx.reveal` | - | [x] |
| 16 | Basket number | counts down with a small pop per bite; turns into a tick at 0 | - | - | [x] |
| 17 | Streak of 5 and of 10 in one settle | `fx.note` in the basket's colour, Mama's ears perk | `vox.chirp` | light | [x] |
| 18 | One bite in six | `sneeze`, `fx.sneeze` | `vox.sneeze` | - | [x] |
| 19 | Kitten fills up | belly grows a step per bite (`full`), eyes get sleepy | - | - | [x] |
| 20 | Kitten is full | `fx.heart`, `full_sit` for a moment | `sfx.full`; `vox.mew.short` 12%, 0.15 s later | - | [x] |
| 21 | Kitten goes home | `waddle`, `hop_in`, `curl_sleep`, sparse `fx.zzz` | sometimes `vox.yawn` | - | [x] |
| 22 | Basket is full | happy hop, `fx.fullglow` | `sfx.basket.full`, `vox.trill` | medium | [x] |
| 23 | Basket leaves | slides off to the near side with a bounce; the cushion puffs back up and glows mint | `sfx.basket.leave` | - | [x] |
| 24 | Basket must wait | kittens return, `peek_knead`, thought bubble: colour symbol under a crossed-out block | `sfx.wait`; `vox.mew.long` 70% | - | [x] |
| 25 | Waiting basket gets food | bubble pops, kittens spill out again with a `hop_joy` | `vox.mew.short` 50%, otherwise `vox.chirp` | - | [x] |
| 26 | Cushions fill | rim tint mint, butter, coral with the number used | - | - | [x] |
| 27 | One cushion left | free cushion pulses (`fx.warn`), waiting kittens look at the lanes, Mama lifts her head (`worry`) | `sfx.warn`, music loses its sparkle stem | two light ticks | [x] |
| 28 | ~~Frenzy (a long settle)~~ removed 2026-11-27 (owner: kittens never faster than a kitten; they queue) | waiting kittens idle, knead, look up | the munch bed takes over | bite ticks stop above 20 per second | [-] |
| 29 | Music grows | - | stems enter at the first bite, 35% and 70% cleared | - | [x] |
| 30 | Mama, always | breathing, slow blinks, ear flicks, follows the action with her head | rare `vox.mama.mrow` at level start | - | [x] |

## Win

| # | Moment | See | Hear | Feel | Done |
|---|---|---|---|---|---|
| 31 | Last block eaten | half a second of stillness, then `fx.shimmer` sweeps the board | `sfx.shimmer`, music ducks | - | [x] |
| 32 | Zoomies | every kitten of the level races around the board (`zoomies`, `fx.pawtrail`) for 1.5 s (RM: a slow parade) | scatter of four: `vox.chirp`, `vox.mew.short`, `vox.chirp`, `vox.mew.short`, 0.35 s apart; `sfx.win` | win pattern | [x] |
| 33 | Cuddle pile | the zoomies wind inward and slow to a walk; kittens reach the middle one by one, knead, yawn and curl up touching (`snuggle`, then `curl_sleep`; 1 in 5 stays awake in `cuddle`); the camera pushes in while the pile forms (RM: cross-fade to the finished pile); Mama `purr`. Beat: "Cuddle pile" below | `vox.purr`, `vox.mama.purr`, one `vox.yawn` | - | [x] |
| 34 | Confetti | `fx.confetti` from both sides (RM: `fx.sparkle` rain) | `sfx.confetti` | - | [x] |
| 35 | Win card | slides up; stars pop one by one with `fx.starburst` | `ui.star.1` to `.3` | 12 ms each | [x] |
| 36 | Treats | fly from each new star into the Treat Jar; the jar wobbles | `sfx.treat`, rising | - | [x] |
| 37 | Jar pays out | lid pops, the booster icon jumps out and lands on its button | `ui.gift` | medium | [x] |

## Fail

| # | Moment | See | Hear | Feel | Done |
|---|---|---|---|---|---|
| 38 | Tray jams | all waiting kittens `droop`; one does `sad_mew`; the picture dims warm by 15% | `sfx.jam`, `vox.mrrp.sad`, music low-passed | two soft pulses | [x] |
| 39 | Mama answers | `comfort`: she leans toward them | `vox.mama.trill` 600 ms later | - | [x] |
| 40 | Fail card | slides up, retry button breathing gently | `ui.open` | - | [x] |
| 41 | Retry | blocks pop back in a wave from the far row, baskets hop back to their lanes, kittens perk up | `sfx.booster.rewind` (short) | light | [x] |

## Boosters

| # | Moment | See | Hear | Feel | Done |
|---|---|---|---|---|---|
| 42 | Yarn Rewind | a yarn ball rolls across; the last basket's bites un-pop in reverse order; the basket hops back | `sfx.booster.rewind` | light | [~] blocks return in reverse bite order with a sparkle trail; there is no yarn-ball prop (listed for Fable) |
| 43 | Spare Cushion | a cushion drops in with `fx.poof`; the row slides to make room | `sfx.booster.cushion` | medium | [x] |
| 44 | Treat Whistle | `fx.whistle` rings; the chosen kittens perk up and dive in; buried blocks they eat pop with sparkles | `sfx.booster.whistle`, `vox.trill` | medium | [x] |
| 45 | Booster button with none left | shakes, shows the Treat Jar's fill | `ui.locked` | - | [x] |

## Menus

| # | Moment | See | Hear | Feel | Done |
|---|---|---|---|---|---|
| 46 | Any button | press: sinks 4 px, 5% darker; release: springs back with overshoot | `ui.tap` | light tick | [x] |
| 47 | Card or sheet | slides up 260 ms with overshoot; backdrop blurs and dims | `ui.open`, `ui.close` | - | [x] |
| 48 | Toggle, slider | knob slides with squash; slider knob shows a kitten paw | `ui.toggle.on/off`, `ui.slider` | light | [x] |
| 49 | Locked level tapped | padlock rattles | `ui.locked` | - | [x] |
| 50 | Level medallion unlocks | padlock pops off, the thumbnail fills with colour block by block | `sfx.treat` | light | [x] |
| 51 | World opens | camera glides through the new diorama; Mama looks up; kittens wave from baskets | `sfx.unlock` | medium | [x] |
| 52 | Title | kittens asleep in a basket; tap anywhere: one wakes, stretches, mews | `vox.mew.short` | - | [x] |
| 53 | Album: touch a kitten | `pet`, `fx.heart` | `vox.purr` while touching | purr ticks | [x] |
| 54 | Album: the sculpture | slow turntable, tilt-shift follows | `bed` + `lead` | - | [x] |
| 55 | Idle for 20 s in a level | one basket's kittens yawn; a front basket does a tiny hop as a hint of what can be tapped | `vox.yawn` | - | [x] |
| 56 | Tutorial paw | ghost paw glides, taps with a ripple, waits, repeats every 3 s until the player acts | - | - | [x] |
| 57 | Two kittens bonk heads (head-on meetings, 1 in 3; spec below) | clip `bonk` on both, 0.3 kitten heights back, dazed, shake, then they pass on each other's right; `fx.bonk` over each head; `fx.heart` between them half the time | `sfx.bonk`, `vox.squeak` 0.08 s later | light, 8 ms | [x] built (kittens walking home or off only; not yet seen) |

## Head bonk (row 57): the beat

Owner, 2026-11-27: "I'm not seeing them bonk heads at all. They should do it sometimes."

**Which meetings.** Two kittens both on the move and on the ground, heading at each other (their headings differ by
more than 120 degrees), when their bodies touch (centres one kitten spacing apart). 1 in 3 of those bonk; the rest
leapfrog as before. A kitten walking into a waiting (not eating) kitten that faces it: 1 in 6. Never a kitten that is
eating or in the air. At most one bonk every 2.5 s on the board and one per kitten every 4 s. If 20 s of play pass
without one, the next meeting that qualifies bonks for certain. Reduced motion: no bonk (leapfrog stays). On the title
screen two kittens chasing the same treat may bonk by the same rule.

| Time from the touch | What |
|---|---|
| -0.15 to 0 s | both keep walking; eyes go wide (`EYES.wide`) when they are within 1.6 spacings |
| 0 s | both stop. Clip `bonk` from its start on both (blend in over 0.05 s). `sfx.bonk`. `fx.bonk` over each head (`at` = top of the head, `scale` = kitten height, colour 0xffe07a). Haptic 8 ms |
| 0.08 s | `vox.squeak` (one, not two) |
| 0.08 to 0.38 s | each slides straight back 0.3 kitten heights, easing out: 1 kitten height a second on average, 2 at most (a waddle is 4.5). A waiting kitten that was bumped does not slide |
| 0.38 to 0.8 s | dazed: sitting back, head rolling, wide eyes (all in the clip); the stars pop at 0.1, 0.26 and 0.42 s |
| 0.8 to 1.0 s | the shake (in the clip). At 0.9 s, half the time, `fx.heart` between the two (as the boop heart: colour 0xff9ec8) |
| 1.0 s on | both walk on at their usual pace, each stepping half a spacing to its own right while they pass, eased in and out over 0.2 s; where there is no room for that, the usual leapfrog. This pair does not bonk again on this walk |

The bonk holds each kitten for 1.0 s and nobody runs faster afterwards to make it up ("kittens should never move too
fast for a kitten"). If a kitten on its way to food cannot be held that long, bonk only kittens on their way home, to
the queue or off the board.

## Cuddle pile (row 33): the beat

Owner, 2026-11-27: "they should also be more of a kitten cuddle pile, where they are all touching to stay warm and
cozy, instead of just instantly changing from running to sleep in 0.1secs. allow 1-2 secs transition from running in
circles for them to make the sleepy pile of kittens in the middle". Times are seconds since the win; kh is the kitten
height; N the number of kittens in the pile.

**The pile.** A round, tight heap centred where it is now, (0, pictureZ + 0.8).

- Spot i (0 = the middle): angle i * 2.39996, radius 0.372 * kh * sqrt(i + 0.35). Neighbours' centres are then 0.58 to 0.64 kh (0.62 on average)
  apart all over the pile; a kitten is 0.68 kh wide and 14% wider when curled, so every kitten presses into its
  neighbours. No random radius any more; a random +-0.04 kh on x and z is the most. The kittens' own separation is
  off inside the pile. 30 kittens make a heap 4.0 kh across, 50 make 5.2.
- A heap, not a rug: lift each kitten by 0.2 * kh * (1 - r / R)^2 (R = the radius of the last spot), and draw order
  aside, that is all the "on top of each other" it needs.
- Facing: along the ring (heading = the direction to the centre turned 90 degrees, alternating left and right from
  one spot to the next, +-0.4 radians at random), so backs and noses touch instead of every kitten staring inward.
  The middle three face any way.
- Rank: a kitten's rank q is its spot's radius divided by R (0 the middle, 1 the rim). Kittens take the spot nearest
  to where the spiral brings them, the middle ones first; any fair assignment will do as long as inner spots fill
  before outer ones.

| Time | What |
|---|---|
| 0 to 2.2 s | as now: run in, zoomies on the ellipse |
| 2.2 s | zoomies end. Each kitten keeps circling the same way but winds inward: over its spiral time D = 0.9 + 0.6 * q s its radius eases (smoothstep) from the ellipse to 0.7 kh outside its spot and its angular speed eases to nothing. Clip `zoomies` for the first 0.3 s, then `scamper` (0.2 s blend), played by distance run as on the board. Speed falls steadily to a trot of 4 kh a second at the end and is never above the run pace (9 kh a second): where the way is too long for that, that kitten's D grows |
| 2.2 + D (3.1 to 3.7 s) | the last 0.7 kh at a sleepy walk: `waddle`, 0.35 s (2 kh a second), turning to its facing, eyes `EYES.sleepy` |
| 2.55 + D (3.45 to 4.05 s) | on its spot: `snuggle` from its start (1.0 s: kneads, yawns, sinks, curls). The lift of the heap eases in over the same second |
| 3.55 + D (4.45 to 5.05 s) | `curl_sleep` from time 0 (the same pose as the end of `snuggle`: no blend needed), each with its own clip speed 0.85 to 1.15 so the heap breathes out of step. One kitten in five (not the middle three) skips `snuggle`: it blends `waddle` into `cuddle` over 0.4 s and stays awake, happy eyes, leaning on its neighbour |
| 3.0 to 4.4 s | the camera pushes in (was 2.6 to 3.8 s), same amount, on the pile's centre |
| 3.6 s | one `vox.yawn` |
| 4.3 s | `vox.purr` starts (Mama's purr and the confetti stay at 2.6 s) |
| 4.7 s | one `fx.heart` over the middle (colour 0xff9ec8, scale kh * 0.8); from 5.0 s an `fx.zzz` over a random sleeper every 1.2 s |
| 5.3 s | the win card opens (was 3.9 s): 0.25 s after the last kitten has curled up. A tap anywhere after 2.6 s opens it at once |

So the change from running to sleeping takes 2.2 to 2.9 s for each kitten instead of 0.7, and the heap is seen
filling from the middle outward. Reduced motion: unchanged timing (card at 1.5 s); the kittens are shown already in
the finished pile, in `curl_sleep` and `cuddle`, with the new packing.

Small kittens and the run pace: at kh 0.5 a kitten may cover 4.5 units a second, and the ellipse is up to 6.6 units
from the middle. Scaling the ellipse by min(1, kh / 0.8) keeps every spiral inside its time; otherwise the rule in the
table (D grows) holds and the card waits for the last kitten, at most until 6.0 s.
