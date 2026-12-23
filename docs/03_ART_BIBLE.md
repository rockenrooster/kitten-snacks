# KITTEN SNACKS — Art Bible and Asset List (as built)

Every art asset is code or data: meshes built by functions, shaders, palettes, pixel grids, animation as functions of
time. Nothing is painted, nothing is downloaded. The values live in `src/assets/`; this document explains them and was
corrected against the code after the assets were built. See everything in the asset lab: `lab.html`.

Reference pictures (lab screenshots, `docs/img/`): `target_world1.jpg` to `target_world5.jpg`, `target_level100.jpg`
(the picture of the last level, now level 500), `target_level440.jpg` (a 40x40 feast in 12 colours),
`target_low_tier.jpg`, `target_world3_symbols.jpg`, `kittens_fur.jpg`, `kittens_clips.jpg`, `food_closeup.jpg`,
`ui_kit.jpg`, `icon_scene.jpg`, `level_sheet.png`. **These are the visual target for the game.**

## 1. The look in one paragraph

A sunlit miniature. A real 3D diorama seen through a long lens from a high angle, with tilt-shift blur at the top and
bottom so it reads as a tiny model on a table. Food is rounded, glossy, slightly irregular blocks that look edible.
Kittens are fuzzy back-lit beans with enormous eyes. Shadows are soft and tinted, never black. Colours are pastel but
saturated where the food is. Pictures are outlined like stickers.

## 2. Palette: the twelve flavours (`src/assets/palette.ts`)

One letter, one id, one symbol per colour, fixed for the whole game. `block` is the food colour, `deep` its shaded
edge, `fur` the kitten's coat (always lighter than its food so a kitten never vanishes against what it eats).

| Id | Letter | Name | block | deep | fur | Coat | Symbol |
|---|---|---|---|---|---|---|---|
| 1 | R | Strawberry | `#E8413C` | `#B0252B` | `#FF8F86` | cream socks | heart |
| 2 | O | Tangerine | `#F58A1F` | `#C2610C` | `#FFB866` | tabby stripes | ring |
| 3 | Y | Lemon | `#F7CE2B` | `#C79A0A` | `#FFE680` | cream belly | star |
| 4 | G | Lime | `#7CC43A` | `#4E8F1E` | `#B5E57E` | light belly | leaf |
| 5 | T | Mint | `#2FBFA8` | `#178A79` | `#86E3D2` | cream belly | diamond |
| 6 | B | Blueberry | `#3F7BE0` | `#2452AD` | `#8FB5F5` | pale belly | drop |
| 7 | V | Grape | `#8A55D8` | `#5E33A6` | `#BFA0F0` | half-dark points | triangle |
| 8 | P | Bubblegum | `#F06FB0` | `#C2437F` | `#FFA9D4` | nearly plain | flower |
| 9 | N | Cocoa | `#8A5A3C` | `#5C3823` | `#BE8E6A` | brown tabby | square |
| 10 | W | Cream | `#FFF3DC` | `#D9C7A3` | `#FFFDF8` | colourpoint: brown mask, ears, tail, paws | moon |
| 11 | K | Liquorice | `#3A3442` | `#1F1B26` | `#6E6780` | tuxedo: white chest and socks | plus |
| 12 | C | Caramel | `#D9A050` | `#A87226` | `#F0C98A` | cream patches (Mama's coat) | hexagon |

Shared kitten colours: cream `#FFF6E8`; inner ear and nose `#FF8E9E`; blush `#FF8FA3` at 50%; eye `#2A1B14` with the
colour's `deep` tinting its lower half; colourpoint brown `#8A6248`.

**High-contrast palette** (`Flavour.cvd`, option in settings; `BlockField.setPicture(..., { cvd: true })`):
R `#D55E00`, O `#E69F00`, Y `#F0E442`, G `#B8E986`, T `#009E73`, B `#0072B2`, V `#4B2E83`, P `#CC79A7`, N `#5A3A22`,
W `#FFF6E0`, K `#1E1B24`, C `#56B4E9`.

**Symbols and digits** (`art/glyphs.ts`): SVG path data drawn into one atlas (8 x 4 cells of 96 px: ten digits, tick,
hourglass, cross, paw, note, Z, twelve symbols), white with a dark edge. The same paths give inline SVG for the DOM
(`symbolSvg`, `numberSvg`). Symbols are on every basket badge always, and embossed on block tops when
`BlockField.setSymbols(true)`.

## 3. The size problem, solved on purpose

The picture fits an 11 x 12 unit box; the screen shows about 12 units across at the picture, so on a 70 mm wide phone
one unit is about 5.8 mm. Pictures go up to 40 x 40 cells.

| Grid width | Block on screen | Kitten height on screen |
|---|---|---|
| 7 to 15 columns | 9.1 to 4.3 mm | 5.8 mm (capped at 1.0 unit) |
| 20 | 3.2 mm | 4.3 mm |
| 30 | 2.1 mm | 2.9 mm (the floor: 0.5 unit) |
| 40 (maximum) | 1.6 mm | 2.9 mm: a kitten is now 1.8 blocks tall |

### 3.1 Rules that keep a 3 mm kitten adorable

1. **Kittens stop shrinking.** Kitten height = clamp(1.35 x cell, 0.5, 1.0) units. On the largest pictures the blocks
   get smaller but the kittens do not: they stand almost two blocks tall, which keeps them the stars of the screen.
2. **Silhouette first.** The swarm model ("bean") is not a shrunken hero: head radius 0.34 instead of 0.30, ears and
   tail 1.3x, eyes drawn 1.3x larger, no cheeks or muzzle. (Since 2026-12-22 nose, mouth and whiskers fade in where the
   head is more than about 40 pixels across: the Playroom up close, small pictures.)
3. **Lighter than its food, darker underneath.** Fur is lighter than the block colour, a soft blob sits under every
   kitten, and the fuzz rim from the back light separates it from what is behind.
4. **Motion is the cuteness at this size**: squash and stretch up to 50%, bounds of 0.2 body heights, whole-body
   wiggles.
5. **Chin up.** `idle`, `look_up` and `peek_knead` tilt the head back toward the high camera so the face shows.
6. **Small levels first.** The first twenty levels are 7 to 20 columns wide, so the player meets the kittens at
   almost 6 mm and knows what the specks are later.
7. **Limit of the colour-blind symbols:** on a block of 1.6 mm a symbol cannot be read. On pictures wider than about
   28 columns the symbols on baskets and badges carry the meaning; the high-contrast palette helps.

### 3.2 Where the big kittens are

| Place | Model |
|---|---|
| Mama at the back of every diorama (2.5 units tall, always on screen) | `mama`, 16 fur shells on HIGH |
| Kittens piled in baskets (5 to 12 per basket by size: `pileMax`, section 4.1) | `bean` |
| Win and fail close-ups (`pushIn`), title, world shelf, album, tutorial insets, the app icon | `hero`, 12 fur shells on HIGH |

## 4. Stage layout and camera (`art/layout.ts`)

World units; `y` up, `z` toward the player.

| Thing | Where |
|---|---|
| Picture | centred at `(0, 0, -2)`; cell size `c = min(11 / w, 12 / h)`; `cellToWorld(x, y, w, h)` |
| Block | `c` wide and deep, `0.8 c` tall, bevel `0.14 c` |
| Cushions | row at `z = 5.7`, pitch 1.85 (up to 5) or 1.6 (6), diameter 1.7; `slotToWorld` |
| Baskets | front row at `z = 8.2`, rows every 2.0 toward the player, lanes 2.3 apart, diameter 1.8; `laneToWorld`; the pile inside a basket: `pileSeat` (section 4.1; `basketSeat` is the old ring of seats), floor at 0.3 |
| Mama | `(3.4, 1.7, -11.6)` on the set's perch, heading -0.45, scale 2.5 |
| Camera | `frameCamera`: horizontal field of view 12.6 degrees whatever the screen shape, pitched 56 degrees down, 56 units from the target `(0, 0, 2.4)` |

On a 9:20 screen the picture's far edge is at 21% from the top, its near edge at 55%, the cushions at 60%, the front
baskets at 69%, the third row at 83%. Taller screens see more backdrop and another row of baskets; nothing is cut at
the sides. `pushIn(camera, aspect, focus, amount)` gives the win, fail and intro close-ups; "reduced motion" replaces
the move with a cross-fade.

### 4.1 The kitten pile in a basket (owner, 2026-11-27: "make piles ... tiny and squishy and adorable")

A basket holds a heap, not a row of seats. `pileShown(cap, kh)` kittens show: one for every two blocks on the badge,
up to `pileMax(kh)`: 5 of the largest kittens (height 1.0), 6 at 0.9, 7 at 0.8, 9 at 0.7, 10 at 0.65, 12 from 0.6
down (`PILE_MAX`). `pileEaters(cap, kh)` of them go out to eat: exactly as many as before the piles (3, 5 or 8, or a
third of the badge), so the board is no busier and levels no shorter. The others are the sleepyheads: they stay and
`doze`.

- **Shape** (`pileSeat(i, n, kh)`): the floor is a huddle, heads touching, on tight rings round the middle (3 in a
  triangle, 4 in a square, 1 + 5, 1 + 6 like a flower), each kitten turned a little outward so the pile looks out
  like a bouquet; the next kittens nestle in the hollows between the heads below; a third layer only in piles of 10
  and more. The steepest heap that fits is used, so 4 kittens are already a pile (3 and one on top). No pile is
  taller than 1.9 units (`PILE_TOP`).
- **Order**: seats are in fill order. Seat i rests only on the floor and on seats before it. The sleepyheads have
  the first seats (the middle of the floor), the eaters the last (the top and the outside), and the last seat of a
  pile of 4 or more is the lookout (`look_up`).
- **Poses** (`pileClip(i, n, eaters)`): `doze` for the sleepyheads; `idle`, `peek_knead` and `look_up` mixed for
  the rest; each seat has its own `phase` so the heap never moves in step. No pitch or roll: the poses stay inside
  the sitting kitten's outline, which is what lets one kitten sit on another without passing through it.
- **Checked** (`tests/basketpile.test.ts`), kitten as two balls (head 0.34 and body 0.22 kitten heights): no ball
  inside another kitten's, none through the basket's inner wall, every kitten held up by the floor or an earlier
  seat, for every pile size and kitten height. A full belly (body 0.26) presses 0.04 into its neighbours: squish.
- Not yet seen on a screen (no shots allowed when it was built): look at it in the lab before it ships.

## 5. Kittens (`art/critters.ts`, `art/kittenClips.ts`)

### 5.1 Build

A critter is a set of ellipsoids per body part (unit = standing height, facing +z). Vertex normals come from the
gradient of the smooth union of all ellipsoids, so the parts shade as one soft body; the same distance field bakes the
occlusion between parts.

| Model | Triangles | Parts |
|---|---|---|
| `hero` | 2 372 | body, head (wider and flatter than a sphere), two cheeks, muzzle, tapered ears with pink inside, tail with a cream tip, four paws |
| `bean` | 442 (LOW: 216, two paws) | body, larger head, ears, tail, paws |
| `mama` | 3 248 | long body, chest ruff, haunches, head, cheek fluff, muzzle, ears, a five-segment plume of a tail along her side, tucked front paws |

Hero proportions: head radius 0.30 at height 0.58 (head 1.3 times the body), body radii 0.22 / 0.20 / 0.26, ears 0.12
tall and 0.30 wide tilted out 29 degrees, eyes 0.40 head-radii apart from the centre line and set 0.07 below it, each
0.20 x 0.25 head-radii.

Mesh contract (for a replacement mesh): attributes `position`, `normal`, `aPart` (0 body, 1 head, 2 and 3 ears, 4 tail,
5 to 8 paws), `aFace` (position in head space, in head radii), `aMark` (cream, pink), `aAo`.

### 5.2 Shading

- Diffuse with 0.55 wrap; **fuzz rim** `pow(1 - N.V, 2.2) * 0.38` in the fur's own colour, stronger toward the key
  light; ears let light through (pink, 0.5).
- Coat from the palette's four weights: stripes on the back, cream patches from noise, darker points (ears, tail,
  paws, face mask), cream socks and belly from the mesh's `aMark`.
- Face drawn in the shader from `aFace`: blush, eyes with two catch-lights and a glossy lower rim, and on the hero a
  nose, a "w" mouth that opens for a mew, and three whiskers a side. Eye states: 0 open, 1 happy arcs, 2 sleepy
  half-lids, 3 sad, 4 wide. Each kitten blinks on its own clock.
- Belly grows with `full` (0 to 1): body 32% wider, 22% longer.
- **Fur shells** (HIGH; hero and Mama): 12 or 16 extra draws pushed along the normal (hero 3% of the height, Mama 6%),
  strands from a hash of the rest position, shorter on the face, tips lighter.
- Blob shadow under every critter on every tier; shadow-map shadows on MID and HIGH.

### 5.3 Animation

Each part moves rigidly. A clip is a function `pose(t, pose)` giving one transform per part plus eye and mouth state.
At start-up all clips are sampled at 30 frames a second into one half-float texture (28 texels a row: 9 parts x 3 rows
of a 3x4 matrix, plus the face). The sampler blends two frames; a second clip can be cross-faded (`clipB`, `blend`). Per critter per frame the game sets: position, heading, size, colour, clip, time, fullness.

| Kitten clip | Length | Loop | What happens |
|---|---|---|---|
| `idle` | 2.0 s | yes | breathing, chin up, tail swish, ear twitch |
| `look_up` | 1.6 s | yes | head tilted back and to the side, wide eyes |
| `peek_knead` | 1.2 s | yes | front paws alternate on the basket rim |
| `tumble` | 0.60 s | no | forward roll, landing squash, a shake |
| `scamper` | 0.32 s | yes | bounding run, stretch in the air, squash on landing, ears back |
| `wiggle` | 0.36 s | no | chest down, rear up, three hip swings, tail whipping |
| `pounce` | 0.26 s | no | arc of 0.42, stretch then squash |
| `nibble` | 0.36 s | yes | two head-bobs, cheeks puff, mouth works |
| `sneeze` | 0.50 s | no | lean back, snap forward, ears flap, recoil hop |
| `full_sit` | 2.0 s | yes | sitting back on a round belly, sleepy |
| `waddle` | 0.60 s | yes | side-to-side walk |
| `hop_in` | 0.40 s | no | jump into the basket |
| `curl_sleep` | 2.4 s | yes | curled, tail over the nose, slow breathing |
| `zoomies` | 0.24 s | yes | low fast gallop leaning into the turn, tail straight up |
| `hop_joy` | 0.50 s | no | crouch, jump with paws out, wiggle at the top |
| `cuddle` | 1.6 s | yes | leaning into a neighbour |
| `droop` | 1.2 s | holds | ears fold, head sinks, sad eyes |
| `sad_mew` | 0.80 s | no | head lifts, mouth opens, head sinks |
| `stretch` | 0.90 s | no | waking stretch |
| `pet` | 0.70 s | no | leans into a touch, eyes closed |
| `snuggle` | 1.0 s | no | settling into the cuddle pile: two sleepy kneads and a yawn (to 0.4 s), then sinks and curls; ends on the first frame of `curl_sleep` |
| `bonk` | 1.5 s | no | head bonk: forehead squash (0 to 0.07 s), rocked back on the rump with a rolling head and wide eyes (to 1.25 s), a quick shake |
| `doze` | 3.2 s | yes | asleep in the basket pile: a squashed loaf, eyes shut, chin up; the head sinks to one side, the kitten catches itself (half-lids, an ear flick) and settles again |
| `dangle` | 2.4 s | yes | held by the scruff: long and limp, front paws curled at the chest, hind legs and tail swinging after the hand, a kick now and then, wide eyes looking down |
| `purr` | 1.6 s | yes | leaning into a hand, head tilted and turning, eyes shut, paws kneading, the whole kitten humming |
| `loaf` | 4.2 s | yes | paws tucked away, tail wrapped round, a slow breath, an ear that keeps listening, one long blink |
| `ear_flick` | 0.70 s | no | two quick flicks of one ear and a small shake of the head |
| `groom` | 2.9 s | no | sits, a front paw up, four licks, two wipes over the ear and down the face |
| `yawn` | 1.6 s | no | chin up, mouth wide, eyes squeezed shut, a shiver, two smacks of the lips |
| `lap` | 0.54 s | yes | head low over a bowl, quick dips, tail up |
| `startle` | 0.50 s | no | straight up on four stiff legs, tail like a bottle brush, then looking round |
| `get_up`, `sit_down`, `rise`, `skid`, `dash` | 0.85, 0.36, 0.32, 0.34, 0.20 s | no | between two poses: `12_PLAYROOM.md`, "Between two poses". `get_up` begins on the first frame of `curl_sleep` |

A clip the model does not have is drawn as `idle` and said once in the console; `tests/clips.test.ts` keeps the game
from asking for one (until 2026-12-22 the Playroom asked for four that did not exist).

**Friends** (2026-12-22): thirty more coats for the same model, colour ids 13 to 42 (`src/assets/friends.ts`): a second
colour laid on as patches of two kinds, spots, stripes, a fade from the ears to the paws, dipped ears, tail and paws, a
panda's eyes, two halves, three bands, a rainbow, or little lights that twinkle. The patches go by the kitten, not by its
place in the drawing order. Their portraits (`public/img/friends.webp`) are rendered by `tools/kitten_sheet.ts portraits`.

Mama (reworked 2026-11-27; the owner: "really stiff and unrealistic"). One breath is 3.5 s and every looping clip of
hers lasts a whole number of breaths, so any two blend in step on one clock. Under every clip runs the same living
base: a breath with weight (5% of the body's height, in faster than out, belly on the floor so the back and head
rise), head and front paws following half a beat late, her weight rolling from haunch to haunch every 7 s, the tail
drifting from her side and its tip curling. Her tail has a joint now: the last two of its five puffs are the part
`pawBL` (she shows no hind paws), riding on `tail` (`tailTip` in `mamaSpec`). Open eyes blink by themselves.

| Clip | Length | Loops | What |
|---|---|---|---|
| `loaf` | 14 s | yes | the idle: a look to the side (4.3 to 5.9 s, the ear turning first), a look down at the kittens (9.6 to 10.5 s), a doze with one slow blink (11.6 to 13.2 s), three ear flicks, three tail-tip flicks, one shuffle of the paws |
| `look_left`, `look_right` | 7 s | yes | head turned 0.55 radians to that side of the screen and a little down, ears forward: blended over `loaf` to follow the action |
| `look_down`, `look_up` | 7 s | yes | head 0.42 down / 0.22 up with a tilt |
| `worry` | 3.5 s | yes | head up and searching from side to side, airplane ears trembling, tail tip twitching, deeper breath, sad eyes |
| `comfort` | 7 s | yes | leaning forward and down over the kittens, two slow blinks |
| `purr` | 3.5 s | yes | eyes closed, a 12 Hz tremble, slow kneading with the front paws, the tail tip curling |
| `perk` | 1.2 s | no | ears snap forward first, head and chest lift with an overshoot, wide eyes, tail tip up |
| `nod` | 0.9 s | no | a small approving nod with closed, smiling eyes |
| `ear_flick` | 0.6 s | no | the left ear flicks twice |
| `tail_swish` | 1.4 s | no | the tail slides out and its tip sweeps twice |
| `yawn` | 1.8 s | no | head back, mouth wide, ears back, eyes shut |

## 6. Food blocks (`art/blocks.ts`)

One instanced mesh draws the whole picture, up to 40 x 40 blocks (pictures of more than 800 blocks use the 90-triangle
box on every tier). Rounded box without a bottom face: 250 triangles on HIGH, 90 on MID and
LOW.

| Material | Wrap | Gloss (power, strength) | Reflection | Light through | Surface |
|---|---|---|---|---|---|
| `frosting` | 0.35 | 90, 0.55 | 0.35 | 0.10 | soft swirl ridges |
| `jelly` | 0.60 | 220, 0.90 | 0.60 | 0.65 | lighter toward the centre |
| `sponge` | 0.50 | 12, 0.05 | 0 | 0.05 | pores and bumps from noise |
| `glaze` | 0.30 | 300, 1.0 | 0.70 | 0.25 | clean, slightly deeper rim |
| `crust` | 0.45 | 20, 0.12 | 0.05 | 0 | baked edges toward `deep`, flour specks |
| `chocolate` | 0.25 | 60, 0.45 | 0.30 | 0 | embossed panel |
| `cream` | 0.70 | 30, 0.15 | 0.10 | 0.20 | piped ridges |
| `candy` | 0.30 | 400, 1.2 | 0.80 | 0.50 | paler swirl inside |

Per block, from a hash of its cell: brightness +-4%, height +-3%, turn +-1.2 degrees, pattern offset. An 8-bit
neighbour mask per block darkens the grooves between blocks and the foot of exposed sides (ambient occlusion at no
cost). The field also keeps an occupancy texture that the ground uses to shade the doily around the blocks.

Being eaten (`pop`): 0 to 60 ms squash to 115% x 75%; to 140 ms stretch to 85% x 125% with a lift of 0.15 cells; to
220 ms shrink to nothing with a turn. `wobble(x, y)` makes a neighbour lean and ring down in 0.5 s. `restore` and
`setPicture(..., { dropIn })` drop blocks in with a bounce. `claim` puts a paw mark on a block that is already taken.
`shimmer` sweeps a band of light across the board in 0.8 s.

## 7. Props

| Asset | Recipe |
|---|---|
| Baskets (`createBaskets`) | lathe profile with an inner wall and floor; wicker weave from a sine lattice; a ribbon band in the kitten colour; cream lining; wicker colour per world; `squash` for hops and landings |
| Cushions (`createCushions`) | flattened sphere with a button pinch and eight seams; fabric colour per world (gingham in worlds 1 and 5, velvet in 4); rim glow by state (`CUSHION_STATE`: mint free, butter busy, coral last one) |
| Badges (`createBadges`, in `look.overlay`) | a round plate with the colour's ring, the symbol above, the number below; `waiting` draws the thought bubble (symbol under a cross); always sharp because they are drawn after the post-processing |
| Ground (`createGround`) | one plane, one shader: the world's table, the serving board, the scalloped doily under the picture, the tray under the cushions and the lane mats are all drawn as shapes |

## 8. Light, per world (`art/lighting.ts`, `RIGS`)

Lighting model for every surface: hemisphere ambient + one shadowed key light with wrap + gloss + an analytic
environment (sky gradient plus a four-pane window reflection around the key light) with Fresnel + light-through term +
view rim. Shadows are tinted. Strengths below are multiplied by 0.44 in code so that a lit white surface lands near 1.0
before the tone curve.

| | 1 Sunny Bakery | 2 Orchard Picnic | 3 Rainy Tea Room | 4 Starlight Sweet Shop | 5 Snowy Cocoa Cabin |
|---|---|---|---|---|---|
| Key direction | `(-0.50, 0.72, -0.48)` | `(0.35, 0.86, -0.36)` | `(-0.55, 0.70, -0.45)` | `(-0.30, 0.80, -0.52)` | `(0.55, 0.55, -0.63)` |
| Key colour, strength | `#FFE9C4`, 2.6 | `#FFF6DA`, 2.9, dappled 55% | `#DCE6F2`, 1.9 | `#BFD0FF`, 1.5 | `#FFB27A`, 2.2, flickers 8% |
| Fill (no shadow) | `#FFE6CF`, 0.25 | `#E6FFD8`, 0.2 | `#FFCF9E`, 1.0 (the lamp) | `#FFC58A`, 0.9 (fairy lights) | `#A9C4FF`, 0.7 (snow light) |
| Sky / bounce ambient | `#CFE4FF` 0.85 / `#FFD9A8` 0.55 | `#BFE3FF` 0.95 / `#B9E08A` 0.50 | `#B8C4D6` 0.95 / `#E8C9A8` 0.50 | `#5B5FA8` 0.90 / `#FF9FB0` 0.35 | `#6A6FA0` 0.80 / `#FFB088` 0.50 |
| Rim | `#FFF4E0` 0.6 | `#FFFFFF` 0.5 | `#EAF2FF` 0.6 | `#FFD6F2` 0.8 | `#FFE2C2` 0.8 |
| Shadow tint, depth | `#8C7FB0`, 0.55 | `#6F8FB5`, 0.50 | `#6E7396`, 0.50 | `#2B2452`, 0.60 | `#3A2A4A`, 0.55 |
| Exposure, saturation, bloom, vignette | 1.0, 1.08, 0.30, 0.22 | 1.05, 1.12, 0.30, 0.20 | 0.98, 1.06, 0.35, 0.26 | 1.15, 1.05, 0.55, 0.35 | 1.12, 1.08, 0.50, 0.34 |

The key always comes from behind the picture, so every kitten has a glowing rim.

### 8.1 Sets (`art/sets.ts`, `createSet(look, world)`)

The camera looks down from high up, so a set is the still life on the table behind the picture, merged into one
vertex-coloured mesh, plus Mama's perch.

1. **Sunny Bakery**: honey-wood counter, pale marble board; bread box (perch), two loaves, a baguette, a cookie jar, a
   flour sack, a rolling pin; three slanted sunbeams (MID and HIGH); dust in the air.
2. **Orchard Picnic**: gingham blanket on grass, wooden board; hamper (perch), tree trunk and root, apples, a flask,
   daisies; moving leaf shadow; pollen.
3. **Rainy Tea Room**: linen cloth with stitched dots, a silver-grey tray; a stack of books (perch), a big teapot,
   stacked cups, a lamp that glows; steam; the rain is in the music.
4. **Starlight Sweet Shop**: dark marble, a pink glass plate; cake stand with a velvet cushion (perch), five glowing
   candy jars, a string of fairy lights; slow twinkles.
5. **Snowy Cocoa Cabin**: dark planks with a red knitted runner, a slate board; presents (perch), a small lit tree, a
   lantern, mugs; firelight flicker; drifting snow.

## 9. Post-processing (`art/look.ts`)

| Effect | Values |
|---|---|
| Shadow map | 2048 with 9 rotated taps (HIGH), 1024 with 4 taps (MID), none (LOW); hardware depth compare; fitted once per world to the play area |
| Main target | half-float colour, 4x / 2x multisampling; LOW draws straight to the screen |
| Blur chain | dual-filter down to 1/2 and 1/4; bright pass (knee 1.05) into 1/8, 1/16 (and 1/32 on HIGH), then back up |
| Tilt-shift | sharp between 14% and 82% of the screen height, ramp 16%; top up to 80% of the 1/4 image, bottom 60% |
| Tone curve | filmic (2.51, 0.03, 2.43, 0.59, 0.14) blended 20% toward a plain clamp, then a 22% S-curve |
| Grade | saturation, lift and gain per world; vignette tinted with the lift colour |
| Grain | 1.5% on HIGH; half-step dither whenever the composite pass runs |

LOW applies tone curve, grade and vignette inside each material (`DIRECT_OUT`) and has no post passes. It is still
charming: `docs/img/target_low_tier.jpg`. `look.fx` exposes bloom, tilt, grain and shadows as switches (the cut list in
the risks document uses them).

## 10. Effects (`art/vfx.ts`)

One instanced mesh; a particle is written once and then moves in the vertex shader. Shapes (puff, crumb, four-point
star, heart, ring, confetti strip, glyph) are drawn by the fragment shader. Capacity 1 536 / 768 / 320 by tier; counts
scale 1 / 0.6 / 0.3.

| Id | When | What |
|---|---|---|
| `fx.crumbs` | a block is eaten | 8 crumbs in the food's colour, thrown up and out, one bounce |
| `fx.sugar` | with the pop | 6 soft puffs |
| `fx.popring` | with the pop | one ring, 0.25 s |
| `fx.splat` | frosting and cream | 3 blobs on neighbouring tops for 1.5 s |
| `fx.sparkle` | newly reachable blocks, taps, stars | 3 glowing stars |
| `fx.heart` | a kitten is full; petting | one heart rising |
| `fx.sneeze` | sneeze clip | a puff and 5 crumbs along `yaw` |
| `fx.zzz` | sleeping kittens | three Z rising |
| `fx.note` | streak milestones | one music note |
| `fx.land` | a basket lands | dust ring of 10 puffs |
| `fx.fullglow` | a basket is full | halo ring and 6 sparkles |
| `fx.confetti` | win | 160 strips from both sides |
| `fx.shimmer` | picture cleared | 40 sparkles timed with `BlockField.shimmer` |
| `fx.starburst` | each star on the win card | ring of 8 stars |
| `fx.pawtrail` | zoomies | a paw print fading in 0.8 s |
| `fx.whistle` | Treat Whistle | three rings and three notes |
| `fx.poof` | Spare Cushion, Yarn Rewind | 12 puffs |
| `fx.tap` | every tap | ripple ring on the table |
| `fx.bonk` | head bonk, once over each head (`at` = top of the head, `scale` = kitten height, at least 0.85) | a white flash, an impact ring 1.5 wide, three stars thrown out, then three dizzy stars one after another (0.25, 0.5, 0.75 s) |
| `ambient(world, time)` | every frame | dust, pollen, teapot steam, twinkles or snow by world (not on LOW) |

"One cushion left" is not a particle effect: it is the coral rim glow of the cushion.

## 11. Interface (`src/assets/ui/theme.css`, `icons.ts`)

Soft, squishy, candy-like; CSS only. See `docs/img/ui_kit.jpg`.

- `.ck-btn` gummy button (pink, `.mint`, `.butter`, `.sky`, `.grape`, `.coral`, `.cream`; `.round`, `.big`,
  `.small`; `.ck-count` for booster counts). States: focus or hover = white ring inside a cocoa outline; pressed =
  sinks, darker, inner shadow; disabled = greyed and half transparent; `.is-breathing`, `.is-shaking`.
- `.ck-card`, `.ck-sheet` (slides up 260 ms), `.ck-scrim`, `.ck-pill`, `.ck-badge`, `.ck-stars`, `.ck-toggle`,
  `.ck-slider`, `.ck-bar` (the level's bottom bar).
- Sizes derive from `--ck-unit` (about 16 px at 360 px width); a button is at least 3 units (12 mm) tall.
- Words use the system font at weight 800; numbers use the Crumb digits.
- 25 icons: play, pause, retry, home, next, back, close, check, settings, music, sound, haptics, speed, yarn, cushion,
  whistle, star, lock, eye, paw, album, hourglass, jar, heart.
- App icon: `lab.html?view=kitten&show=icon&bare=1` (a kitten kneading the rim of its basket); crop the middle square.

## 12. Asset list (registry ids, `src/assets/registry.ts`)

| Id | What | Tier variants |
|---|---|---|
| `sys.look` | shadow map, main pass, blur chain, composite, overlay | section 9 |
| `sys.blocks` | the picture | 250 / 90 / 90 triangles a block (90 above 800 blocks); LOW drops surface patterns |
| `sys.kittens.bean`, `sys.kittens.hero`, `sys.mama` | instanced critters; the hero kittens are on the title and in the album | bean 442 / 442 / 226 (LOW: 134 in big pictures, 442 up close in the Playroom); shells on HIGH only |
| `sys.baskets`, `sys.cushions`, `sys.badges`, `sys.ground` | section 7 | lathe segments 24 / 16 / 12; no weave bump on LOW |
| `set.world` | the five still lifes | sunbeams off on LOW |
| `sys.vfx` and the 19 `fx.*` presets | section 10 | particle capacity and counts |
| `geo.block`, `geo.critter` | geometry builders | - |
| `pal.flavours`, `pal.ui`, `rig.worlds`, `layout` | colour tables, light rigs, stage layout | - |
| `clip.kitten` (37), `clip.mama` | clips as code | - |
| `tex.glyphs`, `font.digits`, `icon.symbols`, `icon.ui` | glyph atlas and SVG paths | - |
| `level.pictures`, `level.data` | 100 hand-drawn pictures; the 500 levels generated from them | - |
| `audio.sounds`, `audio.music`, `audio.streak` | the audio manifest (audio bible) | - |
