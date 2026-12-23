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
| 30 | Mama, always | breathing with weight, blinks, ear and tail-tip flicks, glances and a doze (all in `loaf`); her head, not her body, follows the action; small idles between; every change of clip is a cross-fade. Spec: "Mama" below | rare `vox.mama.mrow` at level start | - | [x] |

## Win

| # | Moment | See | Hear | Feel | Done |
|---|---|---|---|---|---|
| 31 | Last block eaten | half a second of stillness, then `fx.shimmer` sweeps the board | `sfx.shimmer`, music ducks | - | [x] |
| 32 | Zoomies | every kitten of the level races around the board (`zoomies`, `fx.pawtrail`) for 1.5 s (RM: a slow parade) | scatter of four: `vox.chirp`, `vox.mew.short`, `vox.chirp`, `vox.mew.short`, 0.35 s apart; `sfx.win` | win pattern | [x] |
| 33 | Cuddle pile | the zoomies wind inward and slow to a walk; kittens reach the middle one by one, knead, yawn and curl up touching (`snuggle`, then `curl_sleep`; 1 in 5 stays awake in `cuddle`); the camera pushes in while the pile forms (RM: cross-fade to the finished pile); Mama `purr`. Kittens still in a bowl jump out and join ("Bowl kittens join the pile"). Beat: "Cuddle pile" below | `vox.purr`, `vox.mama.purr`, one `vox.yawn` | - | [x] |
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
| 42 | Yarn Rewind | the last basket's bites un-pop in reverse order under a lilac sparkle trail; kittens out on the board vanish in a puff where they stood and pop back up on their seats (beat: "Yarn Rewind" below); the basket hops back | `sfx.booster.rewind`, sometimes `vox.squeak` | light | [x] blocks return in reverse bite order while a lilac ball of yarn rolls across the board (`toys.ts`, 2026-11-28) with its sparkle trail; the kittens puff away (beat: "Yarn Rewind") |
| 43 | Spare Cushion | a cushion drops in with `fx.poof`; the row slides to make room | `sfx.booster.cushion` | medium | [x] |
| 44 | Treat Whistle | `fx.whistle` rings; the chosen kittens perk up and dive in; buried blocks they eat pop with sparkles. Since 2026-11-28 they never wait for other food: with food in the way they leap over it (arc about a quarter of the leap's length, stretched into the pounce pose, easing into their squeezed size as they land); a snack with food all round they leap onto, and it bursts as they land. Icon: a kitten leaping over a snack | `sfx.booster.whistle`, `vox.trill` | medium | [x] |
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
| 56b | Mama's hint (2026-11-28, docs/02 section 9) | Mama turns her head to the bowl and nods (0.45); the bowl hops three times (0.35, 0.26, 0.18 kitten-cell units, 0.5 s each); the tutorial paw points at it until the next tap. Nothing to win: clip `worry`, a toast, the rewind button breathes | `vox.mama.trill` at 0.3 s | 10 ms | [x] |
| 57 | Two kittens bonk heads (head-on meetings 4 in 5 since 2026-11-28, owner: "Lots of bonking may happen and that's fine"; spec below) | clip `bonk` on both, 0.3 kitten heights back, dazed, shake, then they pass on each other's right; `fx.bonk` over each head; `fx.heart` between them half the time | `sfx.bonk`, `vox.squeak` 0.08 s later | light, 8 ms | [x] built (kittens walking home or off only; not yet seen) |

## Added 2026-12-22 (the fresh-eyes review; all [x] built and seen on the Motorola, the sounds unheard)

| # | Moment | See | Hear | Feel |
|---|---|---|---|---|
| 58 | From one screen to another | a cream circle with a pink paw grows from the finger (0.23 s), the screen changes behind it, it fades (0.3 s). Reduced motion: at once | `ui.tap` | light |
| 59 | A page of the map or the album | the pictures come in from the side it was turned to, 0.24 s | `ui.tap` | light |
| 60 | A level opens | a sign with the picture's name over the board, 2.8 s | `sfx.level.start` | - |
| 61 | The win card | the picture's name; what is new in the album, with its picture; the bar to the next friend fills as the treats land; treats of goals and the daily treat fly too | `sfx.treat` | - |
| 62 | Sleepy basket (docs/02 section 2.10) | its kittens lie curled up; a lilac plate at its right shoulder, the number under a Z; each basket sent out: the number pops down | - | - |
| 63 | A tap on a sleeper | it rocks, heads come up a little and sink again, a Z floats up, "7 more baskets, then it wakes" | `vox.yawn` at 0.7 | light |
| 64 | It wakes | one after another (0.07 s apart, the top ones first) the kittens get up, a lilac sparkle | `vox.yawn`, `vox.chirp` at 0.7 s | 10 ms |
| 65 | Someone at the door (docs/12) | a parcel lands and rocks, two ears look out | `sfx.basket.land`, two knocks (`sfx.bonk`), `vox.squeak` | knock pattern |
| 66 | The parcel is tapped | it squashes, a starburst; 0.32 s later the friend leaps out, hops for joy, confetti, the camera comes closer; its card at 1.5 s | `sfx.shimmer`, `sfx.pounce`, `sfx.unlock`, `vox.trill`, `ui.gift`, `vox.purr` | rising pattern |
| 67 | A friend's treat bar is full at a win | a pink button "Someone's at the door!" shakes on the win card; a dot on the Playroom's button | two knocks | two ticks |
| 68 | The very last level | the win card opens with a crown: "The very last crumb!", what was done, who is waiting; the title's logo wears the crown from then on | `sfx.unlock`, `sfx.confetti` | - |
| 69 | Kittens in a level | a full one turns round and curls up as it gets home; out of a run into a wait it skids; it winds up before the next run; on a long wait it washes; 20 s idle: the kitten on top of the basket to tap yawns (row 55 had the sound only) | `vox.yawn` | - |
| 70 | Title and album | kittens get up, do something, sit a while and lie down again, every change joined; they are the finely modelled ones; friends who moved in sleep there too | as before | - |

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

### Head bonk, made hard to miss (2026-11-27, evening)

Owner, after three levels on the phone: "didn't see any bonks. with lots of bowls active, the kittens start moving so
fast so maybe I miss all of them". The beat above stays; these replace its numbers where they differ.

| What | Was | Now |
|---|---|---|
| Clip `bonk` and the hold | 1.0 s | 1.5 s (dazed until 1.25 s, shake, walk on at 1.5 s). The slide back is unchanged: 0.3 kh in 0.08 to 0.38 s |
| Hit-stop | none | the pair freezes on the touch frame for 0.07 s before the clip starts (only those two) |
| The pair's size | 1 | 1.3 from the touch (up in 0.08 s with an overshoot to 1.4), held while dazed, back to 1 over 1.25 to 1.5 s. Draw the pair after the other kittens |
| A little bounce | none | during the slide back each one hops 0.3 kh high (one arc, 0.08 to 0.38 s) |
| `fx.bonk` | scale kh | scale max(kh, 0.85), still at the top of each (enlarged) head. The preset itself is bolder: flash, impact ring, three thrown stars, three dizzy stars at 0.25, 0.5, 0.75 s |
| Halo while dazed | none | one more `fx.sparkle` (colour 0xffe07a, scale max(kh, 0.85)) over each head at 0.95 s |
| `sfx.bonk` | -20 dB knock | -16 dB "bo-ink" (rebaked, same id) |
| Voices | one `vox.squeak` at 0.08 s | the squeak at 0.08 s and `vox.mew.short` at 0.75 s (the other kitten) |
| Music | untouched | `audio.duck(-5, 0.03, 0.4, 0.5)` at the touch |
| Haptic | 8 ms | [22, 40, 12] |
| Heart at 0.9 s | half the time | always, at 1.3 s |
| Bystanders | nothing | kittens standing within 2.5 kh turn `EYES.wide` for 0.6 s (eyes only) |

**In a basket** (a kitten that jumped home bonks a basket-mate): the two rise 0.5 kh above the pile for the whole
beat (up in 0.1 s, down over the last 0.25 s), so nobody hides them, and everything in the table applies (no slide
back: they hop 0.3 kh in place).

**When.** A bonk in a storm of forty kittens is lost whatever it looks like. So: the first bonk of a level happens
in its first 20 s; of the quota, prefer moments with at most 14 kittens out on the board, and pairs in the nearer
half of the board; two bonks are at least 4 s apart (was 2.5). Extra bonks from the 1-in-3 rule stay as they are.

Nothing here moves a kitten faster: the pair stands still for 1.5 s and walks on at its own pace.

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

### Bowl kittens join the pile

Owner, 2026-11-27: "on level complete, any cat still in a bowl can jump out and join the circle and cuddle pile".
t = seconds since the win; kh = kitten height; run pace 6.5 kh a second, never more.

**Who.** A cap on everyone in the celebration: T = 40 (LOW tier: 24). Real kittens come first:
out = the kittens out on the board (all of them, as now); joiners = min(bowl kittens shown, T - out), taken evenly from
the bowls, from the top of each pile down (eaters before dozers); side-entrants = max(0, min(today's n, T - out -
joiners)). So on a big level the generic ones disappear and the pile is the level's own kittens. Bowl kittens over the
cap stay asleep in their bowl (`curl_sleep`), as today.

**Leaving the bowl.** From t = 0.15 s. Bowl b (left to right), kitten j of its m joiners (top first) starts at
0.15 + 0.08 * b + j * min(0.12, 1.0 / m): everyone is out by about 1.6 s.

| Step | Time | What |
|---|---|---|
| wake | 0.15 s | where it sits: blend to `idle` (a dozer from `curl_sleep`), eyes `EYES.wide`, turning toward the ring |
| jump | as in play | the wall jump of the game (`wallJump`), over the wall on the side nearest the ring, landing `WALL_FOOT` outside; `sfx.pounce` (its own limits apply). The bowl dips 6% and springs back (0.18 s) at each jump |
| run | dist / (6.5 * kh) | `scamper` to the nearest point of the ring, then `zoomies` with the others |

One `vox.chirp` at the first jump of all, and `vox.mew.short` half the time at 0.6 s.

**Late ones.** A kitten that cannot be on the ring by 2.0 s does not join the circle: it runs (same pace) straight to
0.7 kh outside its pile spot and goes on as every pile kitten does (`waddle` 0.35 s, `snuggle`, `curl_sleep`). Give
the latest arrivals the outermost spots, so the heap still fills from the middle. The win card rule stands: 0.25 s
after the last kitten has curled up, at 6.0 s at the latest; whoever is still on the way keeps coming behind the card.

**The bowls.** At a win no cushion bowl slides off any more. An emptied bowl stays as an empty bed; a bowl that keeps
sleepers (over the cap) stays with them. The happy hop of the bowl that was filled last is kept.

**Pile size.** `planPile` packs out + joiners + side-entrants: 40 kittens make a heap 4.7 kh across (24: 3.6).

**Reduced motion.** No jumps and no running: the joiners are simply part of the finished pile and their bowls are
empty, in the same cross-fade as the rest.

**Built (2026-11-28).** `Stage.startCelebration` / `hopOut` / `staysAtWin`, `planPile` (late ones), `main.ts`
`onWinJump` (sounds). Late ones take spots of the outer band (the outer 30%, or as many as there are late ones), each
the one nearest where it comes from, so its straight run stays off the heap; it waits at the edge, `idle` with sleepy
eyes, until its walk in. One change to the table above ("0 to 2.2 s: as now: run in"): the side-entrants now run in
at the run pace (on the ring by 2.0 s at the latest); they used to take 0.5 to 0.9 s whatever the way, up to 33 units
a second (owner: "Kittens should never move too fast for a kitten").

**The pile scales with the picture (2026-11-28).** Owner: "Does the kitten snuggle pile scale like the pixel art
resolution too? 40 kittens at max seems low". The cap T = 40 (24) above is replaced: the celebration holds every kitten
of the level (as many as its baskets showed in the lanes: about 85 on a typical early level, about 300 on the big
pictures), as long as they fit one heap 6.5 units across (inside the win camera's 9.5): (3.25 / (0.372 kh))^2 kittens,
so about 75 at the largest kittens (kh 1) and 300 at the smallest (kh 0.5). At most 300 (120 on LOW; play already draws
up to about 280 kittens at once); at least four of each colour up to 30 (18 on LOW), as before. The side-entrants take
the level's own colours in its proportions (well mixed round the ring) and come in from the nearer side. A crowd over
180 races on more rings, added outside the three (5.4 + 0.6 k, k < ceil(n / 60), at most 5). Measured (MID): level 1
24 kittens, 10: 66, 20: 116, 100: 213, 200 and up: 274 to 300.

### The win planned clear (2026-11-29, build 39)

Owner, after a daily treat: "I still had problems with no clipping collisions at the end finishing the level getting
in position to do the zoomies". This replaces the run-in, the start of the zoomies and the winding in above
(`src/game/gather.ts`, `pile.ts`, `Stage.startCelebration`):

- **Places.** Every kitten of the win has its own place on the rings: each ring a share by its length, evenly spaced,
  the rings at least 0.75 kh apart (the outer one where it was).
- **The run-in.** Each kitten's way to its place is planned clear of every other kitten all along (0.65 kh, less only
  where their two places are closer), waiting where it must: the kittens out on the board from where they stand
  (eager, `hop_joy` or `wiggle`, while they wait), the places paired as the shortest moves overall; the bowl kittens
  straight from their seat over the wall (the places nearest each bowl kept for it, the farthest up the table first,
  all bowls together); the rest from the sides, off screen at the depth of their places and straight across, the
  places nearest the middle first (nobody passes one already standing). No way goes through a bowl. A place nobody can
  reach clear by 2.2 s stays empty (about one in ten in the biggest crowds).
- **Off together.** On its place a kitten turns to the way its ring will race and waits, eager. When the last one is in
  (1.2 to 2.4 s) all the rings race off together, up to speed over 0.35 s, for 1 s (`ZOOM_DUR`).
- **The wind in.** The rings slow to a stop as one while every kitten slides, all at once, straight across (as the rings
  see it) to 0.7 kh outside its heap spot; who takes which spot is the shortest moves overall, so no two ways cross,
  and the inside of the rings goes to the middle of the heap (1.0 to 1.3 s). Then they walk in, the middle first (0.5 s
  from the middle to the rim), and curl up as before.
- **No late bowl kittens** any more: everyone has a place. Reduced motion: as before (the cut at 2.8 s).

## Mama (row 30): what the game does with her

Owner, 2026-11-27: "the "mama" cat needs a lot more polish. it looks really stiff and unrealistic". The clips are
described in the art bible, section 5. She has two clip slots (`clip` and `clipB` with `blend`); the rules below share
them out. Looping clips all take the stage clock (`time`) for both slots, so they breathe in step; one-shots take the
time since they began.

1. **No cuts.** Every change of her base clip is a cross-fade: `clipB` = the new clip, `blend` 0 to 1 (smoothstep)
   over 0.35 s, then it becomes `clip`. Into `perk`: 0.12 s. Back to `loaf` after a one-shot: begin the fade 0.3 s
   before the one-shot ends and take 0.5 s (in place of today's wait of 0.4 s after the end).
2. **The head follows, the body hardly.** Body yaw: -0.32 + clamp((actionX - 4.4) * 0.025, -0.15, 0.1), eased at
   0.8 a second (2026-11-28: she lies at (4.4, -10.5), moved right and nearer so the jar counter no longer covers her
   face; turned a little toward the camera). Head: h = clamp((actionX - 4.4) * 0.12, -1, 1); `clipB` = `look_left` for
   h < 0, `look_right` for h > 0, `blend` = 0.85 * |h|.
   - She looks in steps, not like a camera: take a new target only when it differs from the held one by more than
     0.25 or the held one is 1.2 s old, and at most every 0.6 s. Ease `blend` toward the target at 3 a second.
   - Changing sides: ease the blend to 0, swap the clip, ease up again.
   - 4 s without a tap or a bite: the target is 0 (she rests, and `loaf`'s own glances show).
   - Only while her base clip is `loaf`. Before any other clip, ease the look to 0 at 5 a second (0.2 s at most),
     then cross-fade as in rule 1; resume when she is back in `loaf`.
3. **Idles** (reworked 2026-11-28, owner: "Mama needs a ton more polish and stuff still looks really stiff and
   lifeless"), while the base is `loaf`, she has rested 1.2 s and the level is in play: every 2.5 to 5 s (4.5 to 8 s
   while her head follows the play: it comes back for the idle first), weighted, never the same twice running, none
   sooner than its gap (`MAMA_IDLES` in stage.ts). A look is a glance over `loaf` (blend to 0.8 over 0.5 s, hold 1.2
   to 2.5 s, back over 0.6 s), and only with her head at rest (no pop).

   | Weight | What | Gap |
   |---|---|---|
   | 3 | `ear_flick` | - |
   | 3 | `tail_swish` | - |
   | 2.5 | a look down at the kittens | - |
   | 1 | a look up | - |
   | 2 | `groom`: a front paw up, three licks, two wipes over ear and face (3.6 s) | 25 s |
   | 1.2 | `slow_blink`: she looks round at you, lids sink shut, open again (2.4 s) | 20 s |
   | 1.2 + 1.2 | `head_tilt`, `head_tilt2`: a curious tilt, ears forward, eyes wide (1.6 s) | 8 s |
   | 1.5 | `tail_thump`: lifts and thumps twice (1.4 s) | 10 s |
   | 1.5 | `sniff`: head forward and down, the nose twitching (1.8 s) | 12 s |
   | 1 | `yawn` | 40 s |
   | 0.6 | `stretch`: both front paws reach out, chin up, a wide yawn (2.8 s) | 60 s |

   Nobody plays for 15 s (no tap, no bite): she nods off into `doze` (a loop, faded in over 1.2 s), a Z rising every
   2.6 s; the next tap wakes her with `perk` (faded over 0.3 s).

4. **Moments.**

   | Moment | Mama |
   |---|---|
   | level opens | `perk`, or 40% of the time a `stretch`, then `loaf` |
   | a head bonk | `head_tilt` or `head_tilt2` 0.3 s later, 65% of the time, if she is in `loaf` |
   | a third full basket within 12 s of the last | `purr` for 4.5 s, a heart over her, `vox.mama.purr` (in place of the nod) |
   | a finger on her (in play) | `slow_blink` and a heart, `vox.mama.purr`, a purring buzz; asleep: she wakes; at most every 2.5 s |
   | win, at once | `slow_blink` 1 s in, before the purr |
   | streak of 5 and 10 (row 17) | `perk` (as now) |
   | a basket is full (row 22) | `nod`, 0.2 s after the trill starts |
   | a kitten sneezes (row 18) | `ear_flick` 40% of the time, 0.15 s later, if she is in `loaf` |
   | one cushion left (row 27) | `worry` for as long as it lasts (as now) |
   | jam and fail card (rows 38, 39) | `comfort` (as now) |
   | win, 2.6 s (row 33) | `purr` (as now) |
   | a new chapter, camera on her (row 51) | `clipB` `look_up` at blend 0.8 while the camera is on her, easing to 0 as it glides down to the board; then `look_down` at 0.6 for 1 s. No one-shot here: she is seen big |

5. **The butterfly** (2026-11-28; removed 2026-11-29, owner: "get rid of the bug that flies around randomly", with
   its visits to Mama's nose and her sneeze; the rest is kept as a record). One, in the world's own colour (sky blue, pink, butter,
   mint, lilac: each stands out from its room), wings 0.75 units across, unlit with a deeper root and rim. It flies
   from spot to spot on a weaving, bobbing path (higher between spots, coming down to land) and rests 2 to 5.5 s with
   its wings spread, lifting them slowly: on a block toward the back (a kitten coming for that block sends it off), on
   a front basket's rim (a tap on that lane sends it off), or on through the air. Every 40 to 65 s, while she rests,
   it goes to Mama: her head look gives way, she looks up at it, eyes wide; it lands on the tip of her nose, facing
   out (her pose is worked out on the CPU, `posedPoint` in critters.ts, so it sits on her nose whatever she does),
   sits 0.8 s, her head comes down, she sneezes (`sneeze`): it is off as the sneeze builds, the puff and a low
   `vox.sneeze` at the jolt. While it comes she lets the small answers go (nod, perk, ear flick, head tilts). Bowl
   kittens that are awake look up as it passes (`look_up` blended by distance, within 3.2 units); a dozer in five
   stretches once in its nine seconds. Not in reduced motion.

Looked at on the emulator (2026-11-28): her model reworked the same day (a bread-loaf body with shoulders and a bib,
a bigger head raised on a neck, bigger ears, a round muzzle, cheek tufts, oval paws, one smooth tapering tail), each
new clip up close, the five worlds at the play camera (her face clear of the jar counter), the butterfly's visit as a
video (it sits on her nose, she sneezes it away), the heart for a finger, the doze. `tests/mama.test.ts` plays level 3
headless: she does six or more things, never pops, sneezes the butterfly off, dozes when nobody plays and wakes at the
next tap.

## Yarn Rewind (row 42): the kittens

The rules go back a move at once, so a kitten that was out on the board is in its basket the next frame. That is
yarn magic, and it must look like it: nobody runs (kittens never move faster than a kitten), they puff away and pop
back. Yarn colour: 0xb79cf2. t = seconds since the rewind; kh = kitten height.

Before the director is reset, keep where every kitten on the board stood (position, heading, colour, clip and clip
time): at most 32 of them, those nearest the camera first. Kitten k of those n starts at t_k = k * min(0.03, 0.3 / n).

| Time | Where it stood | On its seat |
|---|---|---|
| 0 to t_k | drawn as it was, frozen on its clip frame, eyes `EYES.wide` | not drawn |
| t_k to t_k + 0.14 s | a small hop and gone: lift 0.25 kh (ease out), scale 1 to 0 (ease in) | not drawn |
| t_k + 0.10 s | `fx.sugar` at its feet (scale kh) and `fx.sparkle` (colour 0xb79cf2, scale 0.8 kh). LOW tier: the sparkle only | |
| t_k + 0.22 to t_k + 0.44 s | | pops up: scale 0 to 1 with an overshoot (out-back, 1.12 at most), eyes `EYES.wide` |
| until t_k + 0.85 s | | eyes stay wide, then its usual seat clip and eyes |

- The last kitten is home by 0.74 s; the blocks finish un-popping by 0.8 s.
- One `fx.sparkle` (yarn colour, scale 1) over each basket that gets kittens back, at its first arrival.
- If the undone basket itself jumps from the tray back to its lane: `fx.poof` once where it stood on the tray, and
  the usual landing hop in the lane.
- Sound: `sfx.booster.rewind` as now; if at least one kitten was out, `vox.squeak` at 0.3 s, 60% of the time. Haptic
  as now.
- Taps are not held up: the pop-in is only drawn; the rules are already back.
- Reduced motion: no hop, no shrink, no overshoot: the kittens are simply on their seats, with the one sparkle over
  each basket.
- Kittens that were already in a basket are not touched.

The yarn ball is not made: with no browser allowed a new prop could not be looked at, and the lilac trail already
says "yarn". It stays on the list for a day when it can be seen.
