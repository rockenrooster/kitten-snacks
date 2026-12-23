# KITTEN SNACKS — Game Design Document

Normative code for section 2: `src/sim/rules.ts` (already written and tested, `npm test`). If this text and that file ever
disagree, the file wins and this text gets fixed.

## 1. The loop

1. A level opens on a food picture made of coloured blocks, lying on a serving board in a small diorama.
2. Below it: a tray of holding cushions (usually 5) and 2 to 4 lanes of baskets. Each basket holds baby kittens of one
   colour and a number: how many blocks they will eat.
3. The player taps the front basket of a lane. It hops onto a cushion, the kittens tumble out, run to the picture and eat
   blocks of their colour that they can reach.
4. Full kittens waddle back, curl up, and the basket leaves: the cushion is free again. Hungry kittens with nothing in
   reach wait on their cushion.
5. Picture gone = win. Every cushion holding a waiting basket = the tray is jammed = a gentle fail, instant retry.

No timer, lives, energy, ads or purchases. A level takes 1 to 3 minutes.

## 2. Rules (exact)

### 2.1 Terms

- **Grid**: `w` columns by `h` rows. `x` grows to the right, `y` grows toward the player. Row `h-1` is the **near row**
  (next to the tray). A cell is empty (0) or holds one block of colour 1..12.
- **Basket**: `(colour, cap)`. `cap` = blocks it will eat, the number printed on it.
- **Lane**: a queue of baskets. Only its first basket (the **front**) can be tapped.
- **Slot**: one cushion. Holds one basket or nothing. A level has `slots` of them (5 unless the level says otherwise).
- **Outside**: everything beyond the grid's edge, on all four sides.

### 2.2 Level validity

For every colour, the caps of all its baskets add up to exactly the number of blocks of that colour. The tools refuse a
level that breaks this (`validateLevel`).

### 2.3 Reachable

- An empty cell is **open** if it is connected to the outside through empty cells, moving up, down, left or right (never
  diagonally). An empty hole enclosed by blocks is not open until a block of its wall is eaten.
- A block is **reachable** if at least one of its four neighbours is the outside or an open cell.

Kittens cannot squeeze between two blocks that touch only at a corner.

### 2.4 Eating order

Among the reachable blocks of its colour a basket always eats the one with the smallest key:

1. the row nearest the tray first (largest `y`);
2. inside a row, the cell nearest the middle column first (smallest `|2x - (w-1)|`);
3. of a mirrored pair, the left one first (smallest `x`).

In words: kittens eat the nearest row first, from the middle outwards. A block that only just became reachable is taken
next if it is nearer than the others.

### 2.5 Settling

After every tap the picture **settles** in single bites:

```
repeat
    among the baskets on cushions that still have room and have a reachable block of their colour,
    take the one that was tapped earliest
    it eats one block (2.4); the cell becomes empty; open cells and reachable blocks are updated
    if it has now eaten cap blocks it leaves its cushion at once
until no basket on a cushion can eat
```

One bite at a time and "earliest tapped first" make the result independent of animation, frame rate and speed setting.

### 2.6 Tap

Legal if the lane has a basket left and a cushion is free. The front basket moves to the free cushion with the lowest
index and the picture settles. The game then is:

- **won** if no block is left;
- **jammed** if no cushion is free (every cushion holds a hungry basket with nothing in reach);
- **playing** otherwise.

### 2.7 Two facts the design relies on (both hold for every valid level)

- *A settled picture always offers a finisher.* If any block is left, the block in the nearest occupied row is
  reachable. No waiting basket has its colour (it would have eaten it), so every block of that colour still belongs to
  baskets in the lanes.
- *The only way to lose is a full tray.* If every basket has been tapped, the picture settles to empty. So a jam is
  always the consequence of the order chosen, never of chance and never of a dead end hidden in the level.

### 2.8 Determinism

The rules use integers only, no clock and no random numbers. The same level and the same list of taps give the same
bites in the same order on every device. `hashState` is the fingerprint used by the tests and the golden files.

### 2.9 Worked example

```
RRR      lanes: [B1] [R8]      slots: 2
RBR
RRR
```

Tap the blue basket: blue is buried, nothing is eaten, it waits (1 of 2 cushions). Tap the red basket: red eats (1,2);
that uncovers blue (1,1), and the blue basket was tapped earlier so it eats now and leaves; red goes on with (0,2), (2,2),
(0,1), (2,1), (1,0), (0,0), (2,0) and leaves. Won. With `slots: 1` the first tap would have jammed the tray.
This is the first test in `tests/sim.test.ts`.

### 2.10 Sleepy baskets (2026-12-22; levels 41 to 60)

A basket may have a `nap`: it cannot be tapped until that many baskets have been sent out, from any lane. The number on
its lilac plate (a Z beside it) is how many still have to go; it counts down with every tap and at 0 the kittens wake,
stretch and yawn, and it is a basket like any other.

- **There is always something to tap.** When every front basket sleeps, those with the least left to sleep wake early.
- A whistle, a spare cushion and a hint work as always. A rewind puts it back to sleep. A peek works on a sleeper too.
- The facts of 2.7 hold: a sleeper only delays a choice. The solver, the difficulty score and the stars play by the
  rule, so every level is proven winnable and 3 stars are always possible.
- In the levels: chapter 3 (41 to 60), one sleeper in the first three, two up to 50, three after. The level tool only
  keeps a nap where it matters (`napsMatter`: without the naps the level has an easier order). It is a trial, as the
  review asked: if it is liked, `SLEEPY_CHAPTER` in `campaign.ts` can become a list.
- The first one a player meets says what it is (a small card, once; the level waits).

## 3. How the rules are shown (contract between simulation and view)

- **The simulation runs ahead.** A tap is applied to the rules at once and returns the list of bites. The view plays the
  list back. The player may tap again at any moment: the next tap is judged against the settled rules state, never
  against what is still animating.
- **Bite list.** Each bite: `slot, colour, x, y, cause, last`. `cause` is the index of the bite that uncovered this
  block (or -1): the view may not start a bite before its cause has finished. `last` = the basket is full.
- **Kittens per basket** `n = min(fit, ceil(cap / 3))`, where `fit` is 3, 5 or 8 by kitten size (art bible 3.2). Bites
  are dealt to the basket's kittens in turn.
- **Bite beat at 1x**: run at a kitten's pace (at most 9 kitten heights a second, at least 140 ms; far blocks take
  longer), pounce 100 ms, nibble 180 ms. A kitten's first bite adds a 180 ms butt-wiggle. The block pops at the end of
  the nibble. Kittens walk round the food, never through it (a hole the food still walls in: they leap over).
- **Nothing is sped up** (owner, 2026-11-27: "Kittens should never move too fast for a kitten, them queuing up is
  fine"). No frenzy, no catch-up: a long settle simply plays longer, and taps during playback queue. Kittens never
  go through one another: each holds the spot it eats from; another takes a free side or waits its turn (with idle
  animations: idle, knead, look up, stretch); standing kittens shuffle apart; a kitten on the move hops over another
  leapfrog style while that one ducks, eyes shut.
- **Cushions on screen.** The rules fill their first free slot; the view puts the new basket on a cushion that is empty
  on screen, nearest its lane. Only when none is empty does a full basket whose kittens are still out hop away early;
  its kittens finish and trot off the table after it.
- **2x toggle** doubles every view speed and nothing else.
- **Claimed blocks.** A block that a kitten is already running to gets a small wobble and a paw mark so the player can
  see it is taken.
- **Peek.** Holding a finger on a front basket for 350 ms shows what it would eat right now: those blocks twinkle, and a
  tick or an hourglass appears on the basket (would finish / would wait). Releasing cancels. Peek is free, always on, and
  is what makes the puzzle fair to read. It runs the real rules on a copy of the state.

## 4. Controls (one thumb)

| Input | Result |
|---|---|
| Tap a front basket | Send it to a cushion |
| Hold a front basket 350 ms | Peek (release: nothing happens) |
| Tap a booster, then (Whistle only) a waiting basket | Use the booster |
| 2x button | Toggle speed |
| Pause button | Pause card: resume, retry, settings, home |

Everything the player needs in a level sits in the lower 60% of the screen. Bottom bar, left to right: pause, Yarn
Rewind, Spare Cushion, Treat Whistle, 2x. Minimum touch target 12 mm.

## 5. Boosters (three, earned only by playing)

| Booster | Effect (rules) | Use |
|---|---|---|
| **Yarn Rewind** | Undo the last tap (restore the state before it). Can be chained, one charge per tap undone. | any time, also on the fail card |
| **Spare Cushion** | `addSlot`: one more cushion for the rest of this level. Once per level. | any time, also on the fail card |
| **Treat Whistle** | `whistle(slot)`: the chosen waiting basket eats its remaining blocks anywhere, buried or not, in eating order, then leaves; the rest settle. Its kittens leap over the food in their way (never wait for it); its icon is a kitten leaping over a snack (owner, 2026-11-28). | when a basket is waiting, also on the fail card |

All three keep the level winnable by the facts in 2.7.

**Earning.** Each new star puts one treat in the Treat Jar. A full jar (6 treats) pays one booster, in the cycle Rewind,
Cushion, Whistle. Each booster is introduced with two free charges (levels 5, 8, 11). Replaying a level only pays for
stars not earned before. A player can hold at most 9 of each. Since 2026-12-22 a booster at its most lets the next one
have its turn, and with all three at their most a full jar gives 3 more treats toward the next friend (section 16); before,
279 of the 300 the jar pays were thrown away. What a goal or the daily treat puts in the jar shows on the win card too.

**The lesson is free** (2026-12-22): the first use of a booster in the level that teaches it does not count against the
stars, for as long as that level has not been won.

**Kindness rule.** After three fails in a row on one level, Mama lends a cushion: the next try starts with one extra
slot at no cost (the win is then worth one star).

## 6. Stars

`peak` = the most baskets ever left waiting after a settle. `par` = the smallest peak a perfect player can reach, found
by the solver (`minSlots - 1`). With `S` cushions:

- 3 stars: no help (no booster, no spare cushion, no hint) and calm: `peak <= max(par+1, S-2)` (never fewer than
  2 cushions free, or within one basket of the calmest the level allows)
- 2 stars: any other win without a booster or Mama's spare cushion (a hint keeps it to 2)
- 1 star: a win with a booster or Mama's spare cushion
- The win card says why when a star is missing.

Since 2026-11-29 (owner: "sometimes a perfect quick run only results in one star"). Before, 3 stars needed
`peak <= max(par, S-3)`, 2 stars `peak <= max(par+1, S-2)`, and any other win was 1 star: a player who never made
a losing tap got 1 star on 30% of levels (every fifth level, each tap a winning one: 49% 3 stars, 21% 2, 30% 1). Now
70% 3 stars, 30% 2. Stars measure calm play and help taken, not speed.

## 7. Progression

- **500 levels: 25 chapters of 20**, played in order. The five worlds take turns, one chapter each (chapter 1 Sunny
  Bakery, 2 Orchard Picnic, 3 Rainy Tea Room, 4 Starlight Sweet Shop, 5 Snowy Cocoa Cabin, 6 Sunny Bakery again, and
  so on). Clearing a level unlocks the next; clearing a chapter opens the next with a short camera move through its
  diorama.
- **Album.** Every cleared picture is kept as a rotating sculpture with its kittens asleep around it. This is the
  "show it to someone" screen: UI hidden, slow orbit, tap to pet.
- Pictures grow from 7x7 to 40x40 cells; colours from 2 to 12; lanes from 2 to 4; baskets from 6 to 36 a level,
  with numbers up to 107 on a basket. This is the scale of the big games of the genre (level pipeline, section 1).
- Difficulty is a score from 0 to 100 measured by the tools (level pipeline, section 5). A slowly rising base
  carries a saw-tooth inside every chapter: a breather opens it, every fifth level is tricky with an easier one after
  it, and a hard level closes it.
- **The last five levels (496 to 500) are the hardest: each has exactly one winning order**, proven by the solver. They
  have three cushions and three lanes. Peek, the three boosters and the kindness rule all still work there.

## 8. Tutorial (no words)

A ghost paw (a soft white paw print with a tap ripple) points; pictograms answer. No text is ever needed.

| Level | Teaches | How |
|---|---|---|
| 1 | Tap a basket | Paw taps the only sensible basket. Kittens eat. Paw points at the next. |
| 2 | The number | The basket number counts down with each bite; a tick pops when it reaches 0. |
| 3 | Buried food, waiting | Both fronts are buried colours. The tapped one waits; its kittens peek and a thought bubble shows their symbol under a crossed-out block. The next tap frees them. |
| 3 | Peek | Paw holds a basket: its blocks twinkle. |
| 4 | The tray can fill | Cushions tint from mint to yellow to pink as they fill; at one free cushion they pulse and Mama looks up. |
| 5, 8, 11 | One booster each | The button pulses and the paw points at it, once there is a use for it: something to take back (two taps made), a crowded tray, a basket that waits (then at that basket). It lets go after the first use, or by itself. Two free charges; the lesson costs no star (section 5). |
| 41 | Sleepy baskets | A card, once: what the Z and its number mean (section 2.10). |

Tutorial beats can be skipped by acting; they never block input for more than one tap.

## 9. Fail and retry

On a jam: ears droop, one kitten lets out a tiny sad mew, Mama answers with a soft trill, the picture dims slightly warm.
A card slides up with one large button (retry, picture resets in 0.5 s with the blocks popping back in a wave) and, only
for boosters the player owns, three small buttons to continue. No "game over", no score loss, no penalty. With the
"Mama warns early" option on (called "Mama's hints" until 2026-11-28), Mama's ears droop a little as soon as the solver
says the current state cannot be won (checked after each tap, 5 000 search nodes at most), so the player can rewind
early instead of playing on blind.

**Mama's hint** (owner, 2026-11-28: "Let's add hints from Mama, maybe limit to 1 or 2 for the daily"). A pink cat-face
button in the level's bottom bar, with how many are left. A tap: Mama looks at the bowl to tap and nods with a trill,
that bowl hops three times, and the paw points at it until the next tap. The bowl is the first tap of a win from here
(the solver from the current state, 40 000 nodes at most, a few ms); if the search runs out, the tap that leaves the
fewest baskets waiting. When nothing can be won from here she frets ("Mama says: rewind" with the rewind breathing, or
"start again" without one) and no hint is spent. Three a try in the campaign, two a day in the daily treat (kept over
retries). A win with a hint is worth 2 stars at most (section 6); boosters still make it 1.

## 10. Worlds

| # | World | Food | Setting | Music |
|---|---|---|---|---|
| 1 | **Sunny Bakery** | pastries, bread, cake | honey-wood counter in morning sun, sunbeams and dust | music box, key of C, 84 bpm |
| 2 | **Orchard Picnic** | fruit, jelly, picnic food | gingham blanket on grass under a tree, dappled light | kalimba, key of G, 92 bpm |
| 3 | **Rainy Tea Room** | tea-time cakes and biscuits | linen tablecloth, teapot, lamp glow, rain outside | soft piano with rain, key of F, 76 bpm |
| 4 | **Starlight Sweet Shop** | candy, ice cream, chocolate | night counter with glowing jars and fairy lights | lo-fi electric piano, key of E flat, 72 bpm |
| 5 | **Snowy Cocoa Cabin** | winter biscuits and cakes | knitted runner on dark planks, firelight, a small lit tree | glockenspiel, key of D, 80 bpm |

## 11. The 500 levels

The full table is `docs/LEVEL_REPORT.md` (written by the level tool); every picture is on `docs/img/level_sheet.png`.
There are 100 hand-drawn subjects (`src/assets/levels/pictures.ts`); `src/assets/levels/campaign.ts` builds all 500
levels from them. Each world's 20 subjects come back once every five chapters in a new form:

| Chapters | Levels | How the pictures are made | Grid | Colours | Blocks | Baskets | Score, lowest to highest |
|---|---|---|---|---|---|---|---|
| 1-5 | 1-100 | as drawn | 7x7 to 26x30 | 2 to 8 | 45 to 520 | 6 to 24 | 0 to 45 |
| 6-10 | 101-200 | larger, shaded, on a patterned background | 20x16 to 34x34 | 6 to 11 | 316 to 1152 | 20 to 31 | 14 to 62 |
| 11-15 | 201-300 | two subjects on one board, the second often in another flavour | 25x16 to 32x36 | 5 to 11 | 396 to 1148 | 22 to 32 | 24 to 68 |
| 16-20 | 301-400 | giant close-ups: as large as fits, shaded, mirrored | 18x18 to 40x40 | 5 to 12 | 320 to 1596 | 20 to 32 | 32 to 76 |
| 21-25 | 401-500 | feasts of four subjects, or one grand picture | 20x20 to 40x40 | 6 to 12 | 396 to 1596 | 21 to 36 | 40 to 80 (finales 97 to 100) |

343,347 blocks in all. 442 levels with 5 cushions, 53 levels with 4 cushions, 5 levels with 3 cushions. By band: 22 breezy, 91 easy, 181 medium, 183 tricky, 23 hard; every level measures in the band of its target.

The five finales (three cushions, three lanes, exactly one winning order each):

| Level | Picture | Grid | Blocks | Baskets | Lane lengths | Score |
|---|---|---|---|---|---|---|
| 496 | Cocoa bomb | 36x36 | 1020 | 26 | 10/11/5 | 98 |
| 497 | Gift box cake | 40x40 | 1454 | 26 | 9/13/4 | 100 |
| 498 | Rainbow gobstopper | 40x40 | 1260 | 26 | 5/5/16 | 99 |
| 499 | Snow globe cake | 22x24 | 410 | 24 | 6/13/5 | 97 |
| 500 | Starlight grand cake | 24x28 | 470 | 21 | 7/8/6 | 99 |

## 12. Kittens in play

| Moment | Behaviour (clip ids in the art bible) |
|---|---|
| Basket in a lane | heads over the rim, kneading, looking up at the player |
| Tapped | basket hops to its cushion; kittens tumble out in a pile |
| Running | bouncy scamper, ears back |
| Before the first bite | butt-wiggle, then pounce |
| Eating | head-bob nibble; one bite in six ends in a crumb sneeze |
| Filling up | belly rounder with every bite (shader parameter `full`) |
| Full | sleepy blink, waddle back, hop in, curl up; the basket gives a happy hop and leaves |
| Nothing in reach | back to the basket: peek over the rim, knead, thought bubble with the colour symbol |
| One cushion left | the waiting kittens look at the lanes; Mama lifts her head |
| Win | zoomies around the board, then a cuddle pile in the middle with a camera push-in |
| Jam | droopy ears, one tiny sad mew, never a punishment |

**Mama.** A grown cat loafing on a perch at the back of every diorama (window sill, tree stump, shelf cushion). She is
the constant large character on screen (about 14 mm on the reference phone), watches the babies, slow-blinks, purrs on a
win, comforts on a fail, and carries the optional hint (section 9). She never blocks play.

## 13. Screens

Title (diorama with kittens asleep, one button) -> World shelf (10 level medallions per world, Treat Jar, album,
settings) -> Level -> Win card (stars, treats, next) or Fail card (retry, continue). Settings is a sheet over any
screen. No other screens.

As built since (2026-12-22): title (Play, Playroom, daily treat, settings), map (a chapter a page), level, Playroom
(`12_PLAYROOM.md`), album (five worlds and the friends), a picture of it as the turning sculpture. From one to the next a
cream circle grows from the finger and opens again (`main.ts go`; with reduced motion they change at once). The
phone's back button always goes one step back: settings to the pause card, a sculpture to its album page, the album to
the map. A level opens with its picture's name; the win card shows it again, with what is new in the album.

## 14. Comfort options

| Option | Default | Effect |
|---|---|---|
| Music volume, Effects volume | 70%, 80% | two sliders |
| Haptics | on | all vibration off when off |
| Colour-blind symbols | off | symbol embossed on every block, on kittens' collar tags, larger on baskets (baskets always show it) |
| Colour-blind palette | off | swaps to the high-contrast palette of the art bible |
| Reduced motion | follows the system setting | no camera moves, no confetti (sparkles instead), no block wobble, half the particles, slow zoomies |
| Mama warns early | off | section 9 (the drooping ears; Mama's hint button is always there) |
| Speed 2x remembered | off | keeps the 2x toggle between levels |

## 15. Save data

One JSON document in `localStorage` under `crumbkins.save.v1`, rewritten after every level end, booster use and settings
change; the previous good copy is kept under `crumbkins.save.v1.bak`. Format in the technical spec, section 4.3.
A missing or broken save starts a fresh game and never crashes.

## 16. Friends (2026-12-22)

Thirty special kittens come to live in the Playroom, one after another, from level 4 to level 500: something to earn after
the stickers, pictures and boosters are all had (review, 2026-12-22: nothing new came after level 199).

- **Who.** `src/assets/friends.ts`: each has a name, a few words, a coat of its own (patches, stripes, stars, a rainbow)
  and its ways in the Playroom: *sleepy*, *zoomy*, *cuddly*, *hungry* or *curious* (it does that more than others).
- **When.** Every treat ever earned counts (new stars, Mama's goals, daily treats, full jars): friend k comes after 10, 24,
  38 ... more treats than the one before, at most 99 (`src/game/friends.ts`). With three stars on every level that is at
  levels 4, 10, 20, 35, 48, 62, 80 and so on to 484; with two stars 24 friends come. The last, Twinkle, comes for
  level 500 alone. An older save has its treats counted from its stars and goals, so its friends are waiting.
- **How.** On the map and the win card a bar shows the way to the next one, with its shadow. Then someone is at the
  door: a dot on the Playroom's button, and in the Playroom a parcel lands on the table, rocks, and two ears look out.
  A tap: out it leaps, the camera goes to it, its card says hello. Several wait their turn, one at a time.
- **After.** It is one more kitten in the room (nobody has to leave), always among those there however few are asked for;
  it can be dressed and named like any other. Friends sleep on the title and round the album's sculptures, and up to
  six join the party at a win. The album's sixth page has them all; those not met yet are shadows.
- Nothing a player had is locked by this: every toy, snack and outfit of the Playroom stays free from the start.
- **Level 500** ends with a card of its own; the title's logo wears a crown from then on.
