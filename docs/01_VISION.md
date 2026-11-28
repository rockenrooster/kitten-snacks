# KITTEN SNACKS — Vision

Working title. Planning pass by Claude Fable 5.2, 2026-11-26. Engineer: Claude Opus 5.5, afterwards.

## Assumptions (I went ahead on these)

1. **All Fable work comes first** (owner's instruction): the plan, the rules with their solver and level generator, all
   100 hand-drawn pictures and the 500 levels built from them, the art kit, the audio and the asset lab are delivered before the engineer starts. The engineer
   then builds the game around finished assets instead of placeholders.
2. **Stack as the brief recommends**: TypeScript, Vite, three.js on WebGL2, Capacitor for the APK. The four earlier
   games use the house C++ engine; this one does not, because the brief asks for a browser-first loop.
3. **The 60 fps yardstick is the Motorola One 5G Ace** (Adreno 619, 1080x2400): the mid-range phone among the test
   devices. The 12R and the S25 Ultra are the high tier, the Tab A11+ the low tier.
4. **The picture lies flat on a serving board** and the camera looks down at it from a high angle, so it reads as pixel
   art and kittens can walk around and into it. "Nearest row first" then is also what the kittens visibly do.
5. **One addition to the brief: Mama.** A grown cat loafs at the back of every diorama. She gives the screen one large,
   always visible, fluffy character, which is the best answer to "kittens are only a few millimetres tall".
6. **Peek is free.** Holding a basket shows what it would eat. Without it the player cannot judge a move fairly.
7. **Local git only**, no GitHub repository, no Netlify, no updater until the owner asks.
8. **Fonts**: the system font for the few words there are, digits and icons drawn by code. Nothing is downloaded.
9. **500 levels in 25 chapters of 20**, scaled the way *Food Hunt: Pixel Puzzle* scales (owner's instruction, 2026-11-27):
   pictures grow from 7x7 to 40x40 cells, colours from 2 to 12, one basket eats up to 107 blocks, and difficulty rises
   in a saw-tooth with a hard level closing every chapter. The count is one constant (`CHAPTERS` in
   `src/assets/levels/campaign.ts`). The **last five levels are the hardest and have exactly one winning order**,
   proven by the solver (owner's instruction). They use three cushions.
   Not taken from that game: its "?" mystery stacks and its locks and keys. Mystery stacks are luck, which breaks
   pillar 4; locks and keys could be added later as a fair mechanic.
   Honest limit: there are 100 hand-drawn subjects. Levels 101 to 500 are built from them by code (larger, shaded,
   on patterned backgrounds, in pairs, as feasts of four). More unique subjects need more drawing.
10. **Pictures are outlined like stickers.** A one-cell shell around each subject buries the fills; without it most
    food pictures cannot be made hard at all (level pipeline, section 1).

## Questions for the owner (answers change the marked parts)

1. **Name.** Settled: the owner renamed the game from the working title Crumbkins to "Kitten Snacks" (2026-11-27). The app id `dev.crumbkins.game` and the save key stay, so installed apps and progress carry over.
2. **Reference.** Do you have a screenshot or video of the ant game you have in mind? I designed from your written
   rules; a picture would confirm the tray and lane layout. *Changes: layout in GDD 4 and art bible 4, maybe difficulty.*
3. **Your phone.** Is the Moto One 5G Ace the right "must be 60 fps" phone, or do you play on another one?
   *Changes: tier thresholds in the tech spec.*
4. **Publishing.** Do you want what the other games have: a public GitHub repository, a Netlify web build, the in-app
   updater? *Changes: milestone 4.*
5. **How hard?** Worlds 1 to 4 climb from "cannot lose" to "tricky" (one "hard" finale in world 4); world 5 ends
   with five levels that have a single winning order. More bite earlier, or gentler? *Changes: one number per level,
   then one command.*

## The game in one page

**Kitten Snacks** is a relaxing colour-sort puzzle about feeding baby kittens. Each level is a pixel-art food picture built
from little blocks of cake, jelly and frosting, lying on a serving board in a sunlit miniature world. Baskets of
kittens wait in lanes. Tap a basket: it hops onto a cushion, the kittens tumble out in a pile, scamper to the picture
and nibble away every block of their colour they can reach. Full kittens waddle home and curl up. Hungry ones with
nothing in reach wait on their cushion, and there are only five cushions. Tap in a careless order and the tray jams.
Clear the whole picture and the kittens get the zoomies.

**Why it is worth making**

- *Unreasonably adorable.* Round babies with huge eyes, butt-wiggles before every pounce, crumb sneezes, bellies that
  get rounder with every bite, and a mother cat who watches over all of it.
- *Good to touch and hear.* Every tap answers with a hop, a boop and a soft buzz; every bite is a tiny nom in the key
  of the music; a big swarm melts into a soft munching texture; streaks climb a scale.
- *A showpiece.* A real 3D diorama pushed as far as a phone allows: glossy frosting, glowing jelly, crumbly sponge,
  soft shadows, sunbeams with dust, miniature tilt-shift blur, fluffy fur. Cleared pictures go into an album made to be
  shown to someone.
- *Fair.* No timer, lives, energy, ads or purchases. No luck: the same taps always give the same result, every level is
  proven winnable by a solver, and peek shows what a basket will do before it is sent.

**Pillars, in priority order:** adorable; satisfying; beautiful; fair. When two collide, the earlier one wins. Example:
a kitten may take a moment longer to wiggle before it pounces even though a pure puzzle game would skip it.

**What is original:** the name, the kittens and Mama, every picture, the worlds, the interface, all sound. Only the
genre idea (creatures eat a block picture, limited holding slots) is shared with existing games.

## Three names

| Name | Why | Risk |
|---|---|---|
| **Crumbkins** (the working title until 2026-11-27) | crumbs + kin + the "-kins" of small cute things; one word like the other games | none found in a quick search |
| **Mewnchies** | mew + munchies; says the whole game in one word | reads close to a snack brand name |
| **Biscuit Paws** | kneading is "making biscuits": kittens and baked goods in two words | two words; "Bread Kittens" exists as a game |

## Who does what, in order

1. **Fable (this pass and nothing after it unless asked):** plan; rules, generator, solver and their tests; 100 hand-drawn
   pictures and the 500 levels generated from them; the art kit (blocks, kittens, Mama, props, five worlds, effects, look pipeline, UI
   kit); the audio (every sound and the music, baked); the asset lab.
2. **Opus 5.5:** the game itself in five milestones (document 07), each ending in a build the owner plays on the phone.
3. **Owner:** plays each build and says what feels wrong. The short "what to look and listen for" lists are in
   document 07.
