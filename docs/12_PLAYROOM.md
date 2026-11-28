# KITTEN SNACKS — The Playroom (a second mode): design

Owner, 2026-11-28: "we should add another game mode where we can just play with as many kittens as we want and feed
them snacks and other cute and adorable things. We really need to play into the over the top cutesy stuff that people
crave." Written by the engineer (no Fable from 2026-11-28); the owner has the say. Status: **built** (first version, 2026-11-28; owner's goal: "finish the project and several layers of polish"). Bubbles were added the same day (the fifth tool); hats and bows are not in it yet.

## What it is

No goal, no fail, no timer: a sandbox. The table from the game, a crowd of kittens on it, and a toolbar of things to
do to them. Everything a kitten does is the most adorable version of it: it runs to you, it begs, it purrs, it bonks
heads, it naps in a pile. Opened from the title (a second button under Play: a paw, "Playroom"), always unlocked.

## The room

- The board as in a level, empty (the current world's table and dressing; the world changes with the chapter the
  player has reached). The play camera; a slow push in on a nap pile.
- Kittens at the game's smallest size (kh 0.5: the room is a 40 x 40 cell board), in the twelve colours.
- How many: as many as the player wants, 1 to 300 (120 on LOW: the same caps as the win's pile, which the game already
  draws). Starts with 12. The count is kept (save).

## The toolbar (bottom, big round buttons, high contrast pressed states)

| Button | What it does |
|---|---|
| **+ / −** with the count | adds or takes away one kitten; held down, five a second, then twenty. A new kitten tumbles in from the side with a little hop; one taken away waves (hop) and trots off the table |
| **Snack** (opens a tray of 8) | then a tap on the floor drops that snack there. The snacks are the game's own pixel foods (the hand-drawn pictures: jam heart cookie, pink donut, cupcake, cherries, cream puff, ...; plus "Giant cake": the birthday cake at twice the size, and "Surprise": any of the 100) |
| **Toy** (opens a tray) | yarn ball, sparkle wand, bubbles (below) |
| **Nap** | everyone curls up in one cuddle pile in the middle (the win's pile, `pile.ts`); a lullaby; a tap anywhere wakes them |
| **Back** | to the title |

## Snacks

- A dropped snack lands with a squash and a sparkle (`fx.land`, `fx.sparkle`), at most 6 on the table (the oldest
  crumbles away). The nearest kittens notice it (ears up, `look_up`, a chirp), then **the whole room stampedes**: every
  kitten within reach runs over at the run pace (6.5 kh a second), crowds round its edge and nibbles it down block by
  block, exactly as in the game (wiggle, pounce, nibble, the block pops, crumbs, the sneeze now and then). A snack that
  is gone leaves crumbs; the kittens sit back round-bellied (`full_sit`, `full` 1) and some lie down where they are.
- Many kittens, one snack: the ones that find no free side wait their turn bouncing (`wiggle`), or bonk heads.
- Hunger: each kitten's tummy fills with every block (8 blocks: full, round). A full kitten is sleepy and ignores the
  next snack for 20 s; it naps if left alone.

## Toys

- **Yarn ball**: dropped where tapped; a flick of the finger rolls it (friction, it bounces off the table's edges).
  Kittens chase it, bat it on (it rolls away from the one that touches it), and pounce on it when it stops.
- **Sparkle wand**: while the finger is down, a sparkly dot follows it; the kittens near it chase, crouch (`wiggle`)
  and pounce at it; let go and they look round, puzzled (`look_up`).
- **Bubbles** (built): a tap blows a few bubbles, a drag a trail of them; they float up, drift and sink; kittens run
  under them, look up and hop to pop them (`hop_joy`); a pop is `fx.popring`, a glint and `sfx.pop` at a random pitch.

## Kittens, left alone

They wander in little trots, sit and look about, knead (`peek_knead`), stretch, groom... Every so often: two run
into each other and bonk heads (the game's bonk beat, at most one every 4 s), one leapfrogs another, three play chase
(a short zoomies run), two curl up together (`cuddle`), one falls asleep (`curl_sleep`, a `fx.zzz`). A kitten never
walks through another (the game's crowd rules) or through a snack (it walks round, or hops over a small one).

## Touch

- **Tap a kitten**: it purrs (`pet`, `vox.purr`, a heart, blush eyes `EYES.happy`), and the kittens nearby come over
  for their turn (they all want pets).
- **Stroke** (drag over kittens): each one stroked purrs, hearts trail the finger, a soft buzz.
- **Double-tap a kitten**: a happy hop and a chirp; a third tap: zoomies round the table.
- **Hold on a kitten**: it is picked up (lifted, dangling, a squeak), carried with the finger and put down where it
  is let go (a little tumble and shake).

## Sound and buzz

The game's sounds only (no new ones without asking the owner): mews, purrs, chirps, trills, yawns, squeaks; pounce and
nom for snacks; the music's calm stems (bed only) and the lullaby is the bed at half volume during a nap. Buzz: a
gentle pulse on a pet, on a pickup, on a snack landing.

## Under the hood (engineer)

- `src/game/playroom.ts`: the room's simulation, pure (no three.js): kittens as agents (position, heading, state,
  timers, tummy), a spatial grid for neighbours, steering (wander, seek, separation, round the snack blocks), the
  snack grid (which cells hold blocks), the toys. Deterministic for tests (seeded random).
- The stage: a `playroom` mode drawing the agents with the kit's clips, the snacks with the block field (the room's
  picture is rebuilt when a snack is dropped; eaten blocks pop as in the game), the yarn ball as a small new prop.
- `main.ts`: the screen, the toolbar, touch; the save keeps the kitten count.
- Checks: `tests/playroom.test.ts` (no kitten inside another or a block for long, snacks get eaten, the count follows
  the buttons, 300 kittens step in under 4 ms on the PC) and a headless run like `bonk_probe`.
- Reduced motion: no stampede (they walk), no zoomies, no camera push.

## Not in the first version

Hats and bows (the kitten has no attachment points yet), naming kittens, photos, more toys. Asked for later.
