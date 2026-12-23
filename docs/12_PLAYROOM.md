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
| **Snack** (a tray: a two-row strip that scrolls) | then a tap on the floor drops that snack there. 22 of the game's own pixel foods (jam heart cookie, pink donut, macaron, cake pop, ice cream cone, gummy bear, bubble tea, sundae, kitten teapot, birthday cake, ...), **treats** (a handful of single nibbles scattered round the tap; the last one gone is a twinkle and a chirp, not the confetti party) and "Surprise" (any of the 100) |
| **Toys** (a tray; the button shows the toy in the hand) | yarn ball, wind-up mouse, sparkle wand, bubbles, basket, milk bowl (below) |
| **Dress up** (a tray; the button shows the dress in the hand) | bow, flower crown, party hat, crown, bow tie, top hat, heart glasses, scarf, chef's hat, bell collar, bobble hat, strawberry cap: a tap on a kitten puts it on (the same again takes it off); a drag across the crowd dresses every kitten it passes. The **name tag**: a tap on a kitten opens a card to type a name (or roll one); names float over the kittens up close and for a moment after a pet. What they wear and their names are saved |
| **Camera** (bar) | a photo of the room (the scene, no buttons): a flash, the last 12 kept in the game; the newest shows as a thumbnail above the bar and opens the album (big view, delete; on the web a download) |
| **Zoom** (top) and **pinch** | the magnifier steps 1x, 2x, 3x (looking where the last touch was); two fingers zoom about their middle and pan. Up close the camera tilts down less, so faces and dress-up show; left alone for 3 s it drifts after the five kittens nearest its middle, so they stay in view. A tool waits 0.09 s after a finger goes down, so the second finger of a pinch calls it off |
| **Nap** (top) | everyone curls up in one cuddle pile in the middle (the win's pile, `pile.ts`); a lullaby; a tap anywhere wakes them |
| **Back** | to the title |

## Snacks

- A dropped snack lands with a squash and a sparkle (`fx.land`, `fx.sparkle`), at most 6 on the table (the oldest
  crumbles away). The nearest kittens notice it (ears up, `look_up`, a chirp), then **the whole room stampedes**: every
  kitten within reach runs over at the run pace (6.5 kh a second), crowds round its edge and nibbles it down block by
  block, exactly as in the game (wiggle, pounce, nibble, the block pops, crumbs, the sneeze now and then). A snack that
  is gone leaves crumbs; the kittens sit back round-bellied (`full_sit`, `full` 1) and some lie down where they are.
- Many kittens, one snack: the ones that find no free side wait their turn bouncing (`wiggle`), or bonk heads.
- Hunger: each kitten's tummy fills with every block (8 blocks: full, round). Built 2026-11-28 after the owner's
  report ("they get stuck eating a few pieces at the end I never finish"): after 8 blocks a kitten sits back with a
  heart, takes a short break (shorter when few kittens share the work) and goes back for more while food is on the
  table; the belly stays round and digests once the table is clear. A kitten eats from the open side nearest to it and
  finds a way round the food along free cells when the straight way is blocked; waiting kittens bounce, then sit and
  knead, then take a break; at most 1.5 kittens a block left (and six more) crowd a snack. `node tools/room_probe.ts
  [kittens] [seconds] [seeds]` times every tray snack (12 kittens: 6 to 27 s, the last pieces within 2.5 s).

## Toys

- **Yarn ball**: dropped where tapped; a flick of the finger rolls it (friction, it bounces off the table's edges).
  Kittens chase it, bat it on (it rolls away from the one that touches it), and pounce on it when it stops.
- **Wind-up mouse**: a felt toy mouse with a gold key. A tap puts it down wound up (or winds it again and points it at
  the tap): it scoots off in a zigzag, turns from the cloth's edge and from food, waddles, and slows as the spring runs
  down (9 s). Kittens notice it from further off than the yarn, chase it, and bat it: a squeak, a hop, and it runs off
  the way it was batted. It shares the yarn's place: one toy ball on the table at a time.
- **Sparkle wand**: while the finger is down, a sparkly dot follows it; the kittens near it chase, crouch (`wiggle`)
  and pounce at it; let go and they look round, puzzled (`look_up`).
- **Bubbles** (built): a tap blows a few bubbles, a drag a trail of them; they float up, drift and sink; kittens run
  under them, look up and hop to pop them (`hop_joy`); a pop is `fx.popring`, a glint and `sfx.pop` at a random pitch.
- **Basket** (built 2026-11-28): a tap puts one of the game's baskets on the table (at most three; a tap on one takes
  it away and everyone in it hops out). Idle kittens near by trot over and hop in (more often with a round belly):
  five seats, a snooze (`curl_sleep`), a knead or a peek over the rim, then a hop out. A kitten carried over a basket
  and let go drops in. Kittens in a basket stay through nap time and ignore new snacks; a pet there is a sleepy purr,
  a double tap hops it out. The basket is solid to the crowd (its cells are '#' in the room's grid, never drawn).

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
- The kittens come from one pool of 300 (`POOL`): kitten k always has the same colour, outfit and name; the count
  brings in the lowest ones not in the room and sends the highest off (`Pet.slot`).
- `main.ts`: the screen, the toolbar, touch; the save keeps the kitten count, what they wear, their names, and the
  baskets and bowls (`Room.things`/`thingsFrom`). A graphics tier change keeps the same room.
- Checks: `tests/playroom.test.ts` (no kitten inside another or a block for long, snacks get eaten, the count follows
  the buttons, 300 kittens step in under 4 ms on the PC) and a headless run like `bonk_probe`.
- Reduced motion: no stampede (they walk), no zoomies, no camera push.

## Dress-up (built 2026-11-28)

`src/assets/art/dress.ts`: each accessory is a small mesh on the kitten's head part, posed from the kitten's own pose
texture (critters.ts), so it nods, hops and sleeps with it; one draw per kind, of only the kittens wearing it. Cloth
(the bow, the hat) takes one of six tints in turn; the hat has stripes and a pom-pom, the crown is gold with gems.

## Also built (2026-11-28)

- **Milk bowl** (Toys): a glazed bowl of milk where tapped (three at most); up to five kittens lap round it (the
  hungry ones more often), the milk goes down, a drink rounds the belly a little; a tap on an empty bowl fills it, on a
  full one takes it away.
- **Nap walk**: each kitten claims the free spot nearest to it (the nearest first); on the way they keep apart and
  step round the sleepers; one that stops getting nearer for 0.6 s hops over the others (a little overlap is fine),
  so every kitten lies in its own spot (300: all asleep in about 5.5 s).
- Naming kittens, photos, four more things to wear.

## Friends, and animations that join up (2026-12-22)

- **Friends** (`02_GAME_DESIGN.md` section 16): special kittens with a coat, a name and ways of their own; friend k is
  always kitten `POOL + k` of the room. They are the first in and the last out as the count changes. Its ways change the
  odds in `Room.decide`: *sleepy* 30% sleep instead of 8, half as long again; *zoomy* 30% a dash round the table for
  nothing at all; *cuddly* looks for company twice as far and mostly cuddles, purrs twice as long; *hungry* comes for
  every snack, short breaks, often at the milk; *curious* walks up to toys and looks at them, twice as often in a basket.
- **Someone at the door** (`Room.knock`, `openDoor`; `main.ts doorCheck`): 1.6 s into a visit, when nobody naps and no
  card is open, a parcel (the cardboard box at 0.8) lands at the front of the table: knock, knock, a squeak, "Someone's
  at the door!". It rocks every 1.7 s, and between that the friend looks over its rim. A tap on it, whatever is in the
  hand: the box squashes, 0.32 s later the friend leaps out (1.5 kitten heights high), hops for joy facing the player;
  confetti, the camera eases in (2.1x), and 1.5 s later its card. The next one knocks 1.2 s after the card is closed.
- **Between two poses** (`kittenClips.ts transitionClip`, `src/game/pose.ts`; the title's and the album's kittens too):
  a clip joins them that begins as the one ends and ends as the other begins. The kitten stays where it is meanwhile.

  | From | To | Clip | Seconds |
  |---|---|---|---|
  | asleep (`curl_sleep`) | anything | `get_up`: head, front, rump in the air, a shake | 0.85 |
  | anything | asleep | `snuggle`: turns round, sinks, curls up | 1.0 |
  | on its feet, running | `loaf`, `doze`, `full_sit`, `peek_knead` | `sit_down` | 0.36 |
  | these | on its feet, running | `rise` | 0.32 |
  | a real run (5 kitten heights a second and more) | standing | `skid`: braced, it slides on about a third of its length | 0.34 |
  | standing | zoomies, a chase, off to a snack | `dash`: back on its haunches first | 0.2 |

  Not at the food, in the air or in the hand: there everything happens at once. Asked for something else on the way, it
  finishes when it is past the middle, else turns back.
- **New clips**: `dangle` (held: long, limp, swinging, a kick now and then), `purr` (after a pet), `loaf`, `ear_flick`,
  `groom` (licks a paw, wipes its ear), `yawn`, `lap` (at the milk), `startle` (a snack lands beside it, or someone
  pounces out of the box). `node tools/kitten_sheet.ts clips dangle,purr 8 out.png` draws any of them without a phone.
- A kitten whose place at a snack is taken by one that does not move eats from where it stands (within half its length)
  or, after 1.5 s, looks for another block: it used to push at the other for up to 8 s. Pushed by several at once it
  moves no faster than it runs.
- **Mama** is awake here and on the title: she looks at what the finger does, a tap on her is a slow blink or a purr, she
  nods when a snack is finished, sleeps through nap time and stretches when it is over.
- Settings are in the room too (under the way back).
