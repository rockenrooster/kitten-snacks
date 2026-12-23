# KITTEN SNACKS — Level Pipeline

A picture grid goes in, basket lanes come out, and a solver proves the level can be won and scores how hard it is.
**No level ships without passing the gates in section 6.** The built result is `docs/LEVEL_REPORT.md` (500 levels).

| File | Role |
|---|---|
| `src/sim/rules.ts` | the rules (GDD section 2) |
| `src/sim/generator.ts` | `generate` (picture -> lanes), `tune` (reach a difficulty), `tuneUnique` (exactly one winning order) |
| `src/sim/solver.ts` | `solve`, `minSlots`, `countWins`, the two bots, `measure` (difficulty score) |
| `src/assets/levels/pictures.ts` | the 100 hand-drawn subjects |
| `src/assets/levels/pictures_more.ts` | 40 more (eight a world, 2026-11-28): every chapter from 6 on shows its world's eight with twelve of the first twenty, a different twelve each tier (`subjects()` in campaign.ts) |
| `src/assets/levels/campaign.ts` | builds the 500 levels' pictures and numbers from the subjects (section 2.2) |
| `tools/levelgen.ts` | the command that turns pictures into `levels.json`, the report and the contact sheet |
| `tests/sim.test.ts`, `tests/levels.test.ts` | rules, generator, solver, and the gates on the stored file |

## 1. Why this design (what the prototype showed)

1. **Building a level by playing it makes it winnable by construction.** The generator plays the picture forwards,
   inventing each basket at the moment it sends it and never letting the tray jam. The order of invention is a winning
   order; dealing the baskets into lanes without changing their relative order keeps it playable.
2. **Difficulty lives in the lane arrangement.** Rearranging the same baskets moves a level anywhere from "cannot
   lose" to "one winning path". So difficulty is a dial the tool turns per level.
3. **A picture needs buried colours.** The first 100-level run failed: 60 levels came out near score 0 whatever the
   target. Cause: in most food pictures every colour touches the outside, so there are never five baskets waiting at
   once and the tray cannot jam. Fix: a one-cell **outline shell** in a dark (or icing) colour around the subject,
   which also makes the pictures look like stickers. With the shell the same pictures tune to any score up to 100, and
   the second run hit every target (0 off target, 53 s for all 100 levels on 4 workers).
4. **"Exactly one winning order" can be proven and found.** `countWins` counts winning tap orders with a table of
   visited states; `tuneUnique` drives that count to 1. It works with 3 cushions and 3 lanes on deeply nested pictures
   (found in 1 to 87 s per level); with 4 lanes it did not converge.
5. **Scale comes from the pictures, not from new rules.** The reference for scale is *Food Hunt: Pixel Puzzle*
   (owner's instruction, 2026-11-27; facts read from its store page and from player guides): several hundred levels;
   pictures of about 30 x 30 cells and more, with full backgrounds and shading in a dozen colours; five holding
   places; four columns of stacks; numbers on a stack up into the eighties; difficulty that rises in waves. A full
   background buries almost every colour of the subject, which is exactly what item 3 asks for, so large pictures
   tune to a target as readily as small ones. Its later mechanics (stacks marked "?", locks with keys) were not
   taken: the first is guessing, which the fourth pillar forbids. Only the scale is borrowed; every picture, name and
   rule here is our own.

## 2. Authoring format

### 2.1 The hand-drawn subjects

`src/assets/levels/pictures.ts` exports `PICTURES: PictureDef[]`, 20 subjects per world. The numbers stored with a
subject (`slots`, `lanes`, `baskets`, `target`) are those of the first 100-level build; the campaign (2.2) computes
its own.

```ts
interface PictureDef {
  id: string;                      // a subject: 'w3-07' (world 3, number 7); a campaign level: 'L137'
  name: string;
  world: 1 | 2 | 3 | 4 | 5;
  rows: string[];                  // far row first; one letter per cell; '.' = empty
  materials: Record<string, FoodMaterial>;  // letter -> frosting | jelly | sponge | glaze | crust | chocolate | cream | candy
  slots: number;                   // cushions
  lanes: number;
  baskets: number;                 // how many baskets to aim for
  target: number;                  // difficulty score to aim for, 0..100
  unique?: boolean;                // true: exactly one winning tap order (the last five levels)
  hold?: number;                   // generator: share of baskets sized blind, default 0.5
  seed?: number;                   // default: from the id
}
```

Letters (fixed, art bible section 2): `R` strawberry, `O` tangerine, `Y` lemon, `G` lime, `T` mint, `B` blueberry,
`V` grape, `P` bubblegum, `N` cocoa, `W` cream, `K` liquorice, `C` caramel.

**Picture rules**

- a level's picture: at most 40 columns and 40 rows, at most 12 colours, at least 3 blocks per colour (the tool checks
  these); a hand-drawn subject: at most 26 x 30 and 8 colours, so that the campaign has room to enlarge and shade it;
- **an outline shell around the subject** unless the level is meant to be unlosable: world 1 uses cocoa, worlds 2 and 4
  liquorice, world 3 cocoa, world 5 cream icing (or the next free colour of that world's list). The first eight
  subjects have none;
- small accents (seeds, sprinkles, highlights) inside fills: they become the baskets that have to wait;
- one clear silhouette at thumbnail size; generic foods only, no brands, no characters;
- for a `unique` level: deep nesting (rings inside rings, sealed pockets), 3 cushions, 3 lanes, at most about 24 baskets.

### 2.2 The campaign (`src/assets/levels/campaign.ts`)

`CAMPAIGN: PictureDef[]` is a pure function of `PICTURES`: 25 chapters (`CHAPTERS`) of 20 levels (`PER_CHAPTER`), ids
`L001` to `L500`. Chapter c plays in world ((c - 1) mod 5) + 1 and uses that world's 20 subjects; every five chapters
the same subjects return in a new form:

| Chapters | Levels | How the pictures are made | Grid | Colours | Blocks | Baskets | Score, lowest to highest |
|---|---|---|---|---|---|---|---|
| 1-5 | 1-100 | as drawn | 7x7 to 26x30 | 2 to 8 | 45 to 520 | 6 to 24 | 0 to 45 |
| 6-10 | 101-200 | larger, shaded, on a patterned background | 20x16 to 34x34 | 6 to 11 | 316 to 1152 | 20 to 31 | 11 to 62 |
| 11-15 | 201-300 | two subjects on one board, the second often in another flavour | 25x16 to 32x36 | 5 to 11 | 396 to 1148 | 22 to 32 | 24 to 68 |
| 16-20 | 301-400 | giant close-ups: as large as fits, shaded, mirrored | 18x18 to 40x40 | 5 to 12 | 320 to 1596 | 20 to 32 | 32 to 76 |
| 21-25 | 401-500 | feasts of four subjects, or one grand picture | 20x20 to 40x40 | 6 to 12 | 396 to 1596 | 21 to 36 | 40 to 80 (finales 97 to 100) |

The operators, all in that file:

- `scale2x`: doubles a picture and smooths its stair-steps (the EPX rule), so an enlarged subject keeps round edges;
- `shade`: in every large area of one colour, a darker band along the lower right inside edge and a lighter glint at
  the upper left. Every new colour is a new kind of kitten, so shading stops at a colour budget (7 to 12, rising with
  the chapter and inside it);
- `compose`: places one to four subjects on a full rectangular board (corners clipped) filled with one of nine
  two-colour patterns (plain, lattice, checks, dots, stripes, gingham, sunburst, frame, wide stripes) in a pair of
  colours the subjects do not lead with;
- recolouring: a flavour swap (bubblegum to mint, strawberry to blueberry and so on) for the second subject of a pair;
- a colour left with fewer than 3 blocks is folded into its neighbours.

Inside a chapter the levels are ordered from the smallest picture to the largest. The five finales (the last five of
chapter 25) are the five nested subjects of world 5, doubled where the result fits in 40 x 40 (three of them) and
otherwise as drawn, so that their rings and sealed pockets survive.

**Numbers per level** (`numbers` and `targetOf`):

- baskets = blocks / (6 + blocks / 28), between 4 and 40 (24 for a finale): large pictures get larger baskets, not
  endlessly more of them, so a late level is long but not a chore (the largest basket eats 107 blocks);
- lanes: 2 up to 6 baskets, 3 up to 14, otherwise 4; finales 3;
- cushions: 5; 4 on levels 13 and 18 of a chapter from level 61 on, and on level 9 from chapter 16 on; finales 3;
- target: base = 4 + 62 x (position in the campaign)^0.6, plus half a point per level inside the chapter, then the
  saw-tooth: the first level of a chapter 10 lower, the last 14 higher, every fifth 8 higher, the one after it 6 lower;
  never above 85. Levels 1 to 3 are 0, 2 and 4. Finales: 100.
- `OVERRIDES` (empty at present) changes the numbers of single levels after a playtest (section 9).

## 3. Generator

**Sleepy baskets** (2026-12-22, `02_GAME_DESIGN.md` 2.10): levels 41 to 60 are made as before, then `addNaps` puts one
to three naps on baskets the stored order reaches in time, and `napsMatter` keeps the try only when the plain level has
an easier order; the score, the band and the stars are measured with them. In `levels.json` a basket is
`["C", 12, 6]`: colour, blocks, and (only on sleepers) how many must go before it wakes.

### 3.1 `generate(picture, { lanes, slots, baskets, hold, seed })`

```
state = the picture, an empty tray, no lanes
avg = blocks / baskets;  draw() = round(avg * uniform(0.5, 1.5)), at least 1
while some colour still has blocks not promised to a basket:
    for each such colour c: avail[c] = how many blocks a new basket of c would eat right now (tried on a copy)
    if fewer than slots-1 baskets are waiting and random < hold:
        FREE basket: colour picked by remaining blocks, cap = draw()        (may have to wait)
    else:
        FINISHER:    colour picked by avail, cap = min(avail, draw())       (eats its fill at once)
    a remainder of at most avg/4 blocks is merged into the basket
    put the basket on a cushion and settle (the real rules)
deal the baskets, in this order, into lanes of equal length
```

A finisher always exists (GDD 2.7), so the loop never jams and always clears the picture.

### 3.2 `tune(level, { target, seed, accept?, laneSlack? })`

Hill climbing on the lane arrangement, up to 500 changes:

- a change: swap two neighbours in a lane (40%), move one basket anywhere (40%), reverse a run of 2 to 4 (20%);
- rejected if a lane leaves the range average +- 2, if the solver cannot win it (30 000 nodes), or if `accept` says no;
- kept if its score is closer to the target. **At equal distance the tray pressure breaks the tie** (higher when the
  level must get harder, lower when easier). Without this the search has no slope while random play still never jams.

### 3.3 `tuneUnique(level, { seed, minLane })`

Drives the number of winning orders to exactly 1:

1. random changes while the count is too large to count (the score is pushed up instead), then while it shrinks;
2. once the count is 400 or less: **every** single move of one basket is tried and the best taken, repeatedly;
3. counting stops early at the best count so far, so a candidate that is no better costs almost nothing.

Lanes may become uneven (a forced ending needs it) but never shorter than `minLane` (4). The tool tries up to 16 seeds
and keeps the unique arrangement with the most even lanes.

## 4. Solver

- `solve(level, { slots?, nodeBudget?, from? })`: depth-first over tap orders; children ordered by "fewest extra
  waiting baskets, then most blocks eaten"; states proven dead are remembered by `hashState` (53 bits). Returns
  `{ solvable, solution, nodes, proven }`. `from` starts the search at any state (hints, "solve from here").
- `minSlots(level)`: the smallest tray with which the level can still be won.
- `countWins(level, cap, nodeBudget)`: the number of different winning tap orders, counted up to `cap`.
  `count === 1 && proven` is the proof of a unique level.

Measured: generated levels solve in about as many nodes as they have baskets; all 500 stored levels pass every gate,
including the five uniqueness proofs, in 1.0 s (`npm test`).

## 5. Difficulty score

| Number | Meaning | How |
|---|---|---|
| `pRandom` | how forgiving | share of wins of a bot that taps a random legal basket (300 games) |
| `pGreedy` | does it need a plan | share of wins of the "careful beginner": looks one tap ahead, takes a basket that leaves no extra basket waiting if there is one (most blocks eaten wins ties), otherwise a random one; 10% careless taps (120 games) |
| `minSlots` | room a perfect player has | section 4 |
| `pressure` | how full the tray gets | mean over the random games of (most baskets waiting / cushions); used only as the tuner's tie-break |

```
tight = (minSlots - 1) / (slots - 1)
score = round(100 * (0.45 * (1 - pGreedy) + 0.35 * (1 - sqrt(pRandom)) + 0.20 * tight))
```

| Score | Band | Feels like | Levels built |
|---|---|---|---|
| 0-11 | breezy | cannot really be lost | 22 |
| 12-29 | easy | a careless player sometimes jams | 91 |
| 30-49 | medium | looking one tap ahead is usually enough | 181 |
| 50-69 | tricky | needs a plan for which baskets to hold | 183 |
| 70-100 | hard | few winning orders | 23 (five of them exactly one) |

Built curve (lowest to highest score): levels 1 to 100: 0 to 45; levels 101 to 200: 14 to 62; levels 201 to 300: 24 to 68; levels 301 to 400: 32 to 76; levels 401 to 500: 40 to 80, then levels 496 to 500 at 97 to 100. The target of a
level comes from `targetOf` (section 2.2).

**Every level measures in the band of its target** (milestone 5; `tests/levels.test.ts`). The tool aims 2 points inside
the band (`aimInBand` in `tools/levelgen.ts`) and counts a band miss as 15 points off; `npm run levels -- --band`
rebuilds any level that misses. Level 5 could not be tuned above 10, so its target is 10 (`OVERRIDES` in
`campaign.ts`).

The score is a model, not a playtest. A level that feels wrong gets a new `target` and one run of the tool.
**Stars** use `par = minSlots - 1` (GDD section 6).

## 6. The gates

`npm run levels` writes a level only if these hold; `npm run levels -- --check` and `npm test` re-prove them on the
stored file:

1. The picture obeys the size, colour and block-count rules.
2. `validateLevel`: every colour's basket caps add up to its blocks.
3. `solve` finds a win with the level's own number of cushions.
4. The stored solution replays to a win and the state hash after every tap equals the stored `golden` list. This is the
   regression test for the rules: any change to `rules.ts` that alters behaviour breaks it.
5. Levels 1 to 20: every possible first tap still leaves the level winnable.
6. `unique` levels: `countWins` proves exactly one winning order. The last five levels are unique and score higher
   than every other level (`tests/levels.test.ts`).
7. The picture and its numbers are the ones the level was generated from (`src` fingerprint).

A level whose score misses its target by more than 10 is written with `"offTarget": true` and listed in the report
(none at present). A `unique` level for which no single-order arrangement is found fails the run.

## 7. Output

`src/assets/levels/levels.json`: an array of

```json
{ "id": "L004", "n": 4, "chapter": 1, "name": "Pink donut", "world": 1, "w": 10, "h": 10,
  "materials": { "C": "crust", "P": "frosting", "W": "cream", "N": "chocolate" },
  "slots": 5, "target": 7,
  "difficulty": { "baskets": 10, "minSlots": 1, "pRandom": 0.99, "pGreedy": 1, "pressure": 0.21, "score": 2, "band": "breezy" },
  "par": 0, "unique": false, "seed": 12345, "src": "9f3a1c2e",
  "rows": ["...CCCC...", "..."],
  "lanes": [[["C", 9], ["P", 12]], [["N", 4], ["C", 8]], [["P", 10], ["W", 3]]],
  "solution": [0, 2, 1, 0, 1, 2],
  "golden": [1234567890123, 2345678901234] }
```

Rows and basket colours are letters so that a diff can be read. Colour id = `'.ROYGTBVPNWKC'.indexOf(letter)`.
`toLevelDef` in `tools/levelgen.ts` shows the conversion to the rules' `LevelDef`.

Also written: `docs/LEVEL_REPORT.md` (one row per level) and `docs/img/level_sheet.png` (every picture).

## 8. Commands

| Command | What it does |
|---|---|
| `npm run levels` | regenerate the levels whose picture or numbers changed |
| `npm run levels -- --only L137` | one level (a prefix works: `--only L13` is levels 130 to 139) |
| `npm run levels -- --all` | everything (about 8 minutes on 4 workers; the largest pictures take the longest) |
| `npm run levels -- --check` | prove the stored file against the gates, change nothing |
| `npm run levels -- --jobs 4` | worker processes (default 4; the owner's PC rule is at most 4 cores) |

## 9. Retuning after a playtest

1. One level: add a line to `OVERRIDES` in `campaign.ts`, for example `137: { target: 45 }` (higher = harder; `slots`,
   `lanes`, `baskets` and `seed` can be set the same way).
2. `npm run levels -- --only L137`, read its row in the report, play it.

The whole curve: change `targetOf` in `campaign.ts`, then `npm run levels` (only levels whose numbers changed are
rebuilt). To change how a subject looks, edit its `rows` in `pictures.ts`: all five levels made from it are rebuilt.
More or fewer levels: `CHAPTERS`. Smaller largest pictures: `MAX_SIZE`. A new hand-drawn subject replaces one of the
20 of its world, or the world lists grow and `PER_CHAPTER` with them.
