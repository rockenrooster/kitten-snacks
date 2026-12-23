# KITTEN SNACKS: a fresh-eyes review (2026-12-22, Opus 5.6)

Owner: "need fresh eyes on this project ... I need your opinion on this project. What's missing? Bug fixes. content.
optimization. Gaps, like missing animations, etc."

Nothing in the game was changed for this review. Measured with the debug build of 2026-12-06 on the Motorola One 5G Ace
(the 60 fps yardstick of `01_VISION.md`; Android 11, Adreno 619, 60 Hz screen), and with the game's own code on the PC.

**Built the same day** (owner: "do all of this", but for two points). Sections 1 to 7 below say how it was before; how it is
now: `PROGRESS.md`, "The review's list, built".

| Point | Now |
|---|---|
| 1 The table | painted once: 60 frames a second on low (`05_TECH_SPEC.md` 6.5, 7) |
| 1 The picture gets and stays blurry; the first guess | a governor that recovers, a finer list of chips |
| 1 Memory | the last world's music is let go |
| 2 Bugs 1 to 11 | all fixed, each seen fixed on the phone |
| 3 The four missing animations | made, with a test that every clip exists |
| 3 Faces, the finer kitten, grooming, yawn, lapping, Mama everywhere | made |
| "Transition animations are missing" (added by the owner) | made: between a kitten's poses, and between screens |
| 4 Rewards run out | 30 friends, up to level 500 |
| 4 Later levels are mostly waiting | **not built** (the owner left it out) |
| 4 No new idea after level 11 | sleepy baskets, on trial in levels 41 to 60 |
| 4 Music | four parts a world (nobody has heard the new ones yet) |
| 4 Small payoffs | names, an ending for level 500, settings from the title and the Playroom; saving photos **not built** (left out) |
| 5 The slow tests | 94 tests in 75 s |
| 7 Not checked | the 30-minute run is done (59 to 60 frames a second and 34 °C throughout); the rest still stands |

**In one line:** the simulation, the kittens and the levels are in very good shape; what holds the game back is speed on
a mid-range phone, rewards that run out at level 199, and long stretches of later levels with nothing to do.

## 1. Speed on a mid-range phone

Frames a second, graphics governor off:

| Graphics level | Resolution | Title | Level 8 | Level 380 |
|---|---|---|---|---|
| Low | 648x1440 | 57 | 43 | 34 |
| Mid (what this phone starts with) | 864x1920 | 25 | 18 | 12 |
| High | 1080x2400 | 9 | 7 | 6 |

- **The table is the cost.** The graphics chip is the limit, not the code (at half resolution level 380 runs at 60). The
  table is one plane whose wood, board and doily are worked out for every pixel in every frame (`ground.ts`).
- **Tried on the phone:** the table painted once into a picture and copied each frame, low tier, the rest unchanged:

| Level | Resolution | Now | Table painted once |
|---|---|---|---|
| 8 | 648x1440 | 44 | 60 |
| 8 | 1080x2400 | 19 | 60 |
| 380 | 648x1440 | 34 | 56 |
| 380 | 864x1920 | 24 | 44 |
| 380 | 1080x2400 | 18 | 34 |

  To mind when building it: the shade under the food changes as blocks go (its own small pass, or a repaint), world 2's
  leaf shadows and world 5's firelight move on the table, and the Playroom and the win move the camera.
- **The picture gets blurry and stays blurry.** The governor lowers the resolution when frames are late, but raises it
  only when they take under 13 ms (`tier.ts:83`). A 60 Hz screen never goes under 16.7 ms, so it never recovers, and
  the low value is saved for the next start (`main.ts:1495`). The graphics level never goes up again on any phone. During
  these tests this phone ended at 324x720 on its 1080x2400 screen, and every start after that began there (the tests were
  heavier than normal play; how low normal play takes it was not measured). A 120 Hz screen can recover the resolution, so
  the 12R would hide this.
- **The first guess is too high** for this phone (`tier.ts:22`: Adreno 610 and up is mid), so a new player's first nine
  seconds are four visible steps down. From the code only: every PowerVR phone gets low, also new fast ones (`tier.ts:34`).
- **Memory:** each world's music stays decoded for good (`audio.ts:37`): 35 MB with one world, 184 MB after five (the
  game then holds about 510 MB). Letting the last world's music go fixes it.

## 2. Bugs

Reproduced on the phone, except: 10 (the game's own reward code, run on the PC), levels 8 and 11 in 2 (the same code as
level 5) and the 16:9 part of 6 (worked out, not seen).

| # | What the player sees | Where |
|---|---|---|
| 1 | Level 5's lesson points at Rewind before there is anything to undo: a tap there only clunks, and the paw stays | `main.ts:1923` |
| 2 | Doing what a booster lesson says (levels 5, 8, 11) makes the win worth 1 star instead of 3 | `controller.ts:186` |
| 3 | After a jam: the whistle on the fail card, then a tap beside the cushions: no card comes back and no basket can be tapped (only pause, retry gets out) | `main.ts:1713`, `1800` |
| 4 | The daily treat still shows yesterday's picture and tick the next morning when the app was only put away | `main.ts:1433` |
| 5 | A daily treat finished after midnight counts for nothing, and the streak is lost | `main.ts:1648` |
| 6 | The bottom buttons cover numbers of the fourth row of baskets (497 of 500 levels have one); on 16:9 screens of the third row too | layout of `#bar` |
| 7 | A jam turns the screen dark purple instead of the warm tint: the Playroom's nap dusk took over the same style rule | `game.css:111`, `214` |
| 8 | Next tapped quickly on the win card: star sounds and stray treats over the next level | `main.ts:2164` on |
| 9 | The phone's back button leaves the album for the title (its own arrow goes to the map), and from a picture it always lands on world 1 | `main.ts:1387` |
| 10 | With 9 of a booster the win card still says +1, but it is thrown away; boosters paid by goals and the daily treat are never shown | `save.ts:190`, `main.ts:1639`, `1651` |
| 11 | A phone whose web view has no WebGL2 gets an empty screen, no message | `main.ts` constructor |

## 3. Animations

- **Four kitten animations are asked for but do not exist**, so the kitten stands in plain `idle` (a silent fallback,
  `critters.ts:590`; only Mama has these clips):

| Clip | When | Where |
|---|---|---|
| `look_down` | the whole time a kitten is picked up, carried and dropped: it should dangle | `playroom.ts:1437`, `1465` |
| `purr` | from 0.65 s into every pet | `playroom.ts:1961` |
| `loaf` | sitting about, and between helpings | `playroom.ts:2042`, `2150` |
| `ear_flick` | sitting about | `playroom.ts:2151` |

  Left alone, Playroom kittens spend 10% of their time in one of them. A test that every clip asked for exists would have
  caught it.
- **Faces up close:** the shader already draws a nose, a smile and whiskers, but they are off for the kittens the game
  uses (`uDetail`, `critters.ts:513`). Turned on for the test: `img/kittens_face_details.jpg`. On for the Playroom up
  close, the title and photos would do. The finer "hero" kitten model is finished and used nowhere in the game.
- **Worth making next:** kittens grooming themselves (only Mama does), a real yawn (now a stretch), lapping milk (now the
  eating clip). Mama does not react to a finger in the Playroom or on the title.

## 4. Content

- **The rewards run out.** A player with three stars on every level and ten levels a day has:

| | At level |
|---|---|
| All three boosters full (9 each) | 36 |
| All 15 stickers | 60 |
| All 140 pictures | 199 |

  So levels 200 to 500 give nothing new, and 279 of the 300 boosters the jar pays are thrown away. Meanwhile the
  Playroom gives away every toy and outfit on the first day. Treats that unlock Playroom things, or rare kittens to
  find, would join the two halves.
- **Later levels are mostly waiting.** A player who knows what to tap, two seconds a tap:

| Levels | Length | Waiting for a free cushion | After the last tap | Hands off |
|---|---|---|---|---|
| 1 to 20 | 41 s | 1 s | 4 s | 24% |
| 101 to 200 | 88 s | 29 s | 8 s | 46% |
| 201 to 300 | 153 s | 81 s | 12 s | 64% |
| 401 to 500 | 187 s | 113 s | 14 s | 70% |

  (Medians. Longest: level 319, 7 minutes; level 418, 81 s after the last tap.) Without making a kitten faster: let the
  player choose the next basket ahead (it hops over when a cushion frees), and offer a skip to the win after the last tap.
- **No new idea after level 11** (the third booster). 489 levels use the same rules. A twist every few chapters would do
  more than more pictures. The solver keeps any of these fair: a wrapped block that takes two bites, two baskets tied
  with a ribbon, a sleepy basket that wakes after three taps.
- **Music:** one loop of 42 to 53 seconds a world, for 100 levels each.
- **Small payoffs missing:** the picture's name is never shown, not even on the win card; level 500 ends like any other;
  a photo cannot be saved or shared from the Android app; settings and the sound cannot be reached from the title or the
  Playroom.

## 5. In good shape

- 69 of 69 tests, the type check, and all 500 levels pass their gates. The headless probes: nobody vanishes, jumps or
  walks through another, in play and in five wins.
- No leak: after 44 levels, wins and Playroom visits the memory and the graphics objects were the same as at the start.
- Cold start 1.4 to 1.5 s (the target was 2.5 s).
- The graphics context lost and given back (simulated): the picture returns by itself, on low and mid.
- `npm test` now takes over six minutes; two tests in `director.test.ts` are most of it. Split into their own files they
  would run side by side.

## 6. The order I would take

1. The bugs of section 2 and the four animations and faces of section 3: small changes, all visible.
2. The table painted once, and a governor that recovers.
3. Choosing ahead, and the skip after the last tap.
4. Something to earn after level 60.
5. One new twist, tried on one chapter first.

## 7. Not checked

- Sound was not heard, only counted. The Playroom's lullaby is still unheard by anyone but the owner.
- One phone. Not the 12R, a tablet or a 120 Hz screen; other screen shapes were only worked out, not seen.
- No 30-minute run for heat (32.8 degrees after about 25 minutes of tests, on the charger).
- Nobody new was watched playing. That would say more about levels 1 to 20 than anything here.
