# KITTEN SNACKS — Progress

Read this first. It says what really exists, how it was checked, and what was not.

## Status (2026-11-27)

| Phase | Owner | State |
|---|---|---|
| F1 Rules, generator, solver | Fable | **done**, 14 tests green (`npm test`, 1.0 s) |
| F2 Plan (`docs/01` to `docs/11`) | Fable | **done**, corrected against what was built |
| F3 100 pictures, 500 levels | Fable | **done**: 500 levels in 25 chapters at the scale of *Food Hunt* (owner, 2026-11-27), every gate passes, 0 off target |
| F4 Art kit | Fable | **done**: look pipeline, blocks, kittens, Mama, props, ground, 5 sets, effects, UI kit, registry |
| F5 Audio | Fable | **done, unheard**: 176 files baked; checked by numbers and spectrograms only |
| F6 Asset lab | Fable | **done**: 8 tabs, production build passes |
| M1 Playable loop | Opus | **built** (2026-11-27): controller, director, stage from the asset kit (all tiers), input with peek, HUD, win and jam, debug panel, `run.cmd`, `tools/shots.mjs`; director tests green. Not yet on a phone |
| M2 Vertical slice | Opus | **built**: audio engine (buses, limiter, voice limits, munch bed, stems by progress), haptics, juice table, win and fail sequences. Unheard; phone frame times not measured |
| M3 Content and menus | Opus | **built**: 500 levels, title, shelf (25 chapters), win/fail/pause cards, settings sheet, album with sculpture view, boosters with the Treat Jar, intros at 5/8/11, kindness rule, tutorial paw (levels 1 to 3), saves with backup, Mama's hints, chapter camera move |
| Web app | Opus | **the owner's choice for now (2026-11-27: "Only Web app for now")**: `run.cmd` builds and serves the finished game on port 8094 (`npm run serve`); on a phone, Play goes full screen in portrait; `manifest.webmanifest` lets it be added to the home screen and open full screen. The production build passes the screenshot set and the 500-level playthrough |
| M4 Android | Opus | **parked by the owner** (web app only for now). Built, never run on a phone: Capacitor 6 (owner's choice, JDK 17), `android/`, debug APK 11.7 MB (`build-apk.cmd` -> `apk\kitten-snacks-debug.apk`, id `dev.crumbkins.game.dev`), portrait, immersive, back button, pause/resume, haptics plugin, icon and splash from the icon scene, tier detection and frame-time governor. No phone was connected: the acceptance numbers (frame times, soak, cold start) are still to measure |
| Owner's notes, 2026-11-27 afternoon | Opus | **done** (below, "Kitten pass"): kittens walk round food and baskets, never sped up, never stand in one another, queue with idle animations, leap into walled-in holes; hearts the right way up; higher mews; a title screen to play with. Not yet seen by the owner |
| M5 Polish | Opus | **done; owner's playtest passed 2026-11-27 ("Played: all good")**: layouts at 1080x2400, 1080x1920, 1264x2780, 1200x1920; juice checklist 55 of 56 rows (`docs/09`; the yarn-ball prop does not exist); every level in its target band; both palettes checked on one level of every chapter; text contrast at least 4.5:1, icons outlined; kittens' scamper follows the distance run (no sliding). Open: the owner's balance notes, the final mix on the phone, the owner's playthrough |

| The fresh-eyes review and its list, 2026-12-22 | Opus 5.6 | **built** (below, "The review's list, built"): 60 frames a second on the Motorola, eleven bugs, 13 new kitten clips, every change of pose and screen joined, 30 friends, sleepy baskets, four parts of music a world. Checked on the Motorola by the session; not yet seen or heard by the owner |

### Engineer's notes (Opus 5.5, 2026-11-27)

- Game code: `src/game/` (`main.ts` app and screens, `controller.ts`, `director.ts`, `stage.ts`, `audio.ts`, `juice.ts`,
  `save.ts`, `tier.ts`, `tuning.ts`, `levels.ts`, `catalog.ts`, `game.css`). Tests: `tests/director.test.ts` (all 500
  stored solutions played through controller and director, causes, kitten pace and cushions under the fastest tapping,
  taps during playback, routes round the food, screen = rules after random play with rewinds and boosters, peek), `tests/save.test.ts` (saves, broken saves, stars, jar, boosters, kindness).
- **Android**: `capacitor.config.json` (a JSON config: Capacitor 6's CLI cannot read a TypeScript config under
  TypeScript 7). The Gradle wrapper points at Gradle 8.11.1, which was already cached on this PC (the template's
  8.2.1 was not). Gradle installed Android SDK Platform 34 into the SDK folder on the first build. `tools/make_icons.py`
  makes the launcher icons and splash from `docs/img/icon_scene.jpg`. The APK also carries the asset lab (about
  0.4 MB); it could be left out of the app build if size matters.
- **Accessibility pass**: every text colour pair is 4.6:1 or better (cocoa on cream 9.5:1; the shelf's subtitle 4.7:1;
  locked level numbers were 3.1:1 and now keep full colour). White icons on the pink, sky, grape and coral buttons
  were 1.8 to 2.4:1 against the button; they now carry a dark outline (white to outline 4.9 to 6.4:1).
- **Feet do not slide**: the scamper clip's time follows the distance run (`TUNING.stride`, 0.95 kitten heights per
  cycle), so a faster run plays the cycle faster. The stride value is an estimate from the clip, not measured.
- **No frenzy, no catch-up any more** (owner, 2026-11-27): see "Kitten pass" below. A kitten may set off before the
  block that hides its target has popped; its pounce waits for that pop (the promise "no bite before its cause" holds).
- Scripted screenshots: `npm run shots -- --set m1|m2|m3|all` (dev server must run) write `captures/<set>/*.png`
  through headless muted Chrome and print console errors (none at present).
- URL parameters of the game: `?level=N`, `?debug=1`, `?tier=low|mid|high`, `?fresh=1` (ignore the save), `?mute=1`,
  `?shot=<name>`.
- **Playthrough** (milestone 3, acceptance 1): `npm run shots -- --set playthrough` wins all 500 levels from an empty
  save through the interface (shelf medal, lane taps, the win card's next button): 500 won, 1500 stars, boosters 9/9/9,
  the save reads back identical. 2.3 s in headless Chrome.
- **Audio stress** (milestone 2, acceptance 4): `npm run shots -- --set stress` auto-solves levels 8 and 380 at 2x with
  sound on in a muted Chrome: at most 4 eating voices (limit 6), the munch bed takes over, limiter gain reduction at
  most 0.19 dB (3.7 dB before new effects were made quieter when more than 4 play at once). Re-run after the kitten pass.
- **Touch targets**: a front basket's hit area includes its number badge and wins ties with the basket behind it (the
  first version sent taps on the badge to the second basket). A hold of 350 ms is a peek and never a tap.
- The game's copy of `levels.json` drops `golden`, `src` and `seed` at build time (`vite.config.ts`): 150 kB compressed.
- Frame times measured so far are from headless Chrome on the PC (software-ish GPU path, p90 about 18.6 ms on LOW):
  meaningless for the phone. The phone numbers are milestone 4's job.

Local git repository: first commit `4f5dceb` on 2026-11-27 (owner's yes). No remote; nothing pushed.

## Kitten pass (owner's notes, 2026-11-27 afternoon)

The owner asked: kittens follow a path and never clip through objects or food; the hearts were upside down; too fast
when many baskets are tapped; "Kittens should never move too fast for a kitten, them queuing up is fine"; "can even
have cute waiting animations"; and a main menu with more to do with the kittens.

- **Routes** (`src/game/paths.ts`, director): a grid search round the food on every run, walk home and trot-off;
  kittens leave and enter the tray straight up and down to a corridor line, so they never cross a neighbouring
  basket; a kitten waits where it is until its way is clear. A hole the food still walls in (rare: 2 walks in
  845 000) is reached by a leap over the food. Checked: every walk of all 500 levels at two tapping speeds crosses no
  block before it pops (test on 30 levels; full sweep by hand, 844 745 walks, 0 crossings).
- **Pace**: `TUNING.runPace` 9 (6.5 since late 2026-11-27, see "Bonks nobody saw" below) and `waddlePace` 4.5 kitten
  heights a second are hard limits (9 is what the largest kittens always ran). Frenzy and catch-up are gone (catch-up multiplied 3x per extra tap: that was the "too fast").
  The 2x button still runs the whole clock faster: the player's choice. Test: no walk of any level, tapped every 20 ms,
  is faster than the pace.
- **Cushions**: the view puts each new basket on a cushion that is empty on screen, nearest its lane (rules slots map to
  cushions, `Director.cushionOf` / `rulesSlot`; the whistle maps back). Only when every cushion is busy does a full
  basket hop away early; its kittens finish and trot off the table after it along the corridor line. Tapping every
  3 s, 30% of baskets leave early (90% before this pass).
- **Spots**: each kitten holds the spot it eats from (`Director.spots`, `KITTEN_SPACING` 0.88 kitten heights apart:
  a body is longer than its head is wide), and its last bite of a filling basket holds it through the sit-back;
  another kitten takes a free open side or waits its turn. Two kittens eating in one spot: 0% of frames (was 58%).
- **Never through one another** (owner, evening: "they still clip into each other including the other color
  variants ... walk around each other or jump/duck over each other like leapfrog, or bump into each other and then
  walk around, make it as cutesy as possible"). `Stage.spread`, every frame: kittens standing still shuffle apart
  (the waiting one gives way, the eating one hardly moves, a little closer to food only where they squeeze smaller);
  a waiting kitten makes way early for one walking up; a kitten on the move that meets another hops over it,
  leapfrog style, in a stretched pounce pose with happy eyes, and the other ducks (ears flat, eyes shut); two on the
  move: the higher-numbered one hops; now and then a boop earns a little heart. A bug parted two kittens standing on
  exactly the same point in the wrong direction (most of the leftovers): fixed. Check: `npm run shots -- --set crowd`
  auto-solves levels 8, 41 and 150 at 2x and counts frames where two kittens on the ground still overlap (closer than
  70% of the spacing, neither hopping): 0 of 353, 12 of 680, 27 of 1 436 (under 2%: a kitten arriving where another
  has just finished, for the two or three frames that one takes to scoot aside). `--set kittens --only hop_L41` shows
  a hop.
- **Waiting**: a short wait is an eager butt-wiggle; a longer one idles, kneads, looks up or stretches.
- **Lengths** (`node tools/settles.ts`, tapping every 0.5 s): a level plays 120 s median, 242 s at the 90th
  percentile, 451 s for the longest (40x40 finales) since kittens keep their distance (89, 219 and 384 s before). Before, frenzy and catch-up made it a fraction of that.
  **Decision**: kept as it is, on the owner's own words ("queuing up is completely fine"); the 2x button halves it.
  Should that change, `TUNING.runPace` is the one number to raise (or fewer, larger baskets in the generator).
- **Re-checked after the pass** on the production build: the 500-level playthrough through the interface (500 won,
  1500 stars, save round trip identical, no errors) and the audio stress run (level 8 and level 380 auto-solved at 2x:
  at most 4 eating voices, limit 6; limiter at most 0.19 dB, limit 3 dB; level 380 now takes 104 s at 2x).
- **Hearts** (`src/assets/art/vfx.ts`): the heart shape was drawn point up; now lobes up.
- **Voices**: kittens' mews raised about 5 semitones (`KITTEN_PITCH`, smaller vocal tract) and rebaked: peaks now
  820 to 1630 Hz (were 570 to 1080). Mama unchanged. Heard by nobody yet.
- **Voices, second pass (Fable, 2026-11-27)**: the owner heard the lifted mews and said "most of the meows still do
  NOT sound like tiny kittens". The kittens' nine voice ids were rebuilt (same ids, same variant counts, 33 files):
  a new recipe `kitten()` in `tools/audio/voices.ts` (a few pure harmonics, a 3 cm mouth that opens and closes, a
  wobble, breath, a tenth of the room) replaces the filtered buzz, which stays for Mama and `sfx.nom`. Mews now measure
  1 170 to 1 960 Hz, 0.15 to 0.52 s, with nothing below 1 kHz; the full table is in `docs/04_AUDIO_BIBLE.md` section
  4.1. Voices are 1 to 2 dB quieter and their files about 40% shorter (the `seconds` field in the manifest). Mama, the
  effects and the music are byte-for-byte the committed files. Judged by spectrograms and numbers only: **the owner's
  ears on the phone are the test**. If they still miss: `TOY = true` (plush whistle) is one flag and a 35 s bake.
- **Voices, louder and more often (Fable, 2026-11-27 evening)**: owner: "Not hearing a lot of mews, maybe they are
  quiet??? I don't know". Kitten voices rebaked 3 dB up (short mew -17 dB; sneeze +1, sad mrrp and purr +2; Mama
  untouched); `vox.mew.short` may start at most every 600 ms (manifest `gapMs`). New trigger chances are in
  `docs/09_JUICE_CHECKLIST.md` rows 1, 8, 11, 20, 24, 25, 32 (about one mew every 5 to 10 s instead of two or three a
  level); the engineer puts them into `src/game/juice.ts`. The vox bus stays at 2 kitten voices at once. Unheard.
- **Head bonk, assets and spec (Fable, 2026-11-27)**: owner: "I'm not seeing them bonk heads at all. They should do
  it sometimes." New in the kit: kitten clip `bonk` (1.0 s, the 21st clip; looked at in the lab at five times), effect
  `fx.bonk` (the 19th preset: a flash and three dizzy stars), sound `sfx.bonk` (3 files, -20 dB, 179 audio files
  now). The beat with every number is in `docs/09_JUICE_CHECKLIST.md`, row 57 and "Head bonk"; the engineer builds it
  into `spread()`. Not built into the game yet; the effect was not looked at, the sound not heard.
- **Cuddle pile, spec and one clip (Fable, 2026-11-27)**: owner: "more of a kitten cuddle pile, where they are all
  touching ... allow 1-2 secs transition from running in circles". New kitten clip `snuggle` (1.0 s, the 22nd: kneads,
  yawns, sinks and curls, ending on the first frame of `curl_sleep`; checked by numbers only, no browser). The beat
  (spiral in from 2.2 s, walk the last step, snuggle, touching spots 0.62 kitten heights apart, camera 3.0 to 4.4 s,
  win card at 5.3 s) is in `docs/09_JUICE_CHECKLIST.md`, "Cuddle pile"; the engineer builds it into `celebrate()`.
- **Mama reworked (Fable, 2026-11-27)**: owner: "the "mama" cat needs a lot more polish. it looks really stiff and
  unrealistic". All her clips rewritten on one living base (weighted breath, late head, rolling weight, a tail that
  never rests); `loaf` is now 14 s with glances, a doze, ear and tail flicks; her tail got a joint (`tailTip`, the
  part `pawBL`); new clips `look_left`, `look_right`, `nod`, `tail_swish`, `yawn` (13 in all, the five the game plays
  keep their ids). The game side (cross-fades, the head following instead of the body, idles, moments) is specified in
  `docs/09_JUICE_CHECKLIST.md`, "Mama", for the engineer. **Seen by nobody**: no browser was allowed; checked by
  numbers, types and `npm test` only.
- **Yarn Rewind, the kittens' beat (Fable, 2026-11-27)**: kittens out on the board puff away where they stood and pop
  up on their seats (spec with timings: `docs/09_JUICE_CHECKLIST.md`, "Yarn Rewind"); existing effects and sounds
  only; the yarn-ball prop is dropped for now. For the engineer to build.
- **Head bonks made hard to miss (Fable, 2026-11-27)**: owner, three levels on the phone: "didn't see any bonks".
  Assets: clip `bonk` 1.5 s (longer daze), `fx.bonk` bolder (flash, ring, six stars), `sfx.bonk` a louder "bo-ink"
  (-16 dB, rebaked). Game side for the engineer (`docs/09`, "Head bonk, made hard to miss"): 0.07 s hit-stop, the pair
  30% bigger and drawn on top, a hop, a second voice, a music duck, a stronger buzz, in-basket pairs rise above the
  pile, and the quota prefers calm moments. Unseen and unheard.
- **Bowl kittens join the win (Fable, 2026-11-27)**: owner: "any cat still in a bowl can jump out and join the circle
  and cuddle pile". Spec in `docs/09_JUICE_CHECKLIST.md`, "Bowl kittens join the pile": 40 kittens at most (24 on
  LOW), real ones before the generic side-entrants, wall jump out from 0.15 s, late ones straight to the pile, bowls
  stay as empty beds. Built 2026-11-28 (below, "Bowl kittens join the win").
- **Cuddle pile, built (engineer)**: `src/game/pile.ts` (the maths) and `Stage.celebrate`. Each heap spot, the outer
  ones first, goes to the kitten whose winding ends nearest it, and the heap fills strictly from the middle out, so
  nobody walks over a kitten already lying down; winds are 0.9 to 2.6 s; the ring is smaller for small kittens. The
  card opens when the last kitten has curled up (5.3 to 6 s), or at once on a tap after 2.6 s; a yawn at 3.6 s and a
  purr at 4.3 s. `npm test` ("the cuddle pile"): neighbours 0.5 to 0.72 kitten heights apart, smooth joins, never
  faster than the zoomies, ending at a walk. Not yet seen on screen.
- **Voices that never played (engineer, same evening)**: no sound file was loaded before its first use, and a sound
  asked for before its file arrived was skipped, so most kitten voices of a first level never played (level 8: 23 of 35
  dropped). Every effect and voice now loads when sound starts (1.5 MB). Fable's trigger table is in `juice.ts` and the
  level-start mew in `main.ts`. `npm run shots -- --set stress` now also counts voices: level 8 plays 6 mews in 22 s
  of play, level 380 plays 28 in about 3.6 minutes (2 or 3 a level before); limiter at most 1.2 dB (limit 3).
- **Jumping into the basket** (owner: kittens "don't jump into the bowl when done, they just clip through it"): the
  walk home ends a body length in front of the basket (`wallFoot`, straight down from the corridor), then `hopin`
  jumps over the wall onto the seat (`hopAhead`: it rises before it moves on); a kitten setting off jumps out the same
  way; tumbling kittens stay inside. The arc (`wallJump`) keeps the feet above the rim all the way over the wall: 1.0
  to 1.25 units high (rim 0.72). The jump lasts the hop_in clip's 0.4 s, longer for small kittens so it never moves on
  faster than a kitten runs (`hopTime`). Proved by `npm test` ("kittens jump over the basket wall"), not yet looked at:
  the browser checks wait (below).
- **No floating over each other** (owner, playing the APK: "sometimes the kittens float over each other when running
  around"): two kittens on the move the same way (within 60 degrees: the walk home along the corridor, two running out
  together) no longer leapfrog, which kept one in the air as long as they stayed together; they step apart and run
  side by side (`Stage.sideBySide`). Only crossing or head-on meetings hop, and those hops are short. Kittens are not
  nudged into basket walls either (`room()` counts them).
- **Head bonks** (owner: "They should do it sometimes"; Fable's beat, docs/09 row 57): two kittens walking home or off
  the table meeting head on (1 in 3), or one walking straight into a kitten that waits with at least 1.15 s to spare
  (1 in 6), bonk: eyes wide as they close in, the `bonk` clip, `fx.bonk` stars, `sfx.bonk` and one squeak, a short slide
  back, the daze, then they walk on, each half a spacing to its own right; a heart half the time. At most one every
  2.5 s, one per kitten every 4 s, the first meeting that qualifies after 20 s without one bonks for certain. The
  director holds the walkers 1 s (`Director.hold`: their walk splits and everything after moves 1 s later; refused
  for a full basket's last kitten and during a jam). Kittens running to food are never held (their bites are timed to
  the board), so they never bonk. `npm test` ("head bonks") holds kittens far more often than play does and checks
  every level still plays out at a kitten's pace. Not yet seen: the browser checks wait (below).
- **Black flashing circles** (owner, on the 12R: "black pixelated circle artifacts that flash for a milisecond or 2"):
  phone GPUs give NaN for pow() of a negative number, and the HDR bloom blur smears one NaN pixel into a black blocky
  blob for a frame. `nv = max(dot(n, v), 0.0)` can come out a hair above 1, so `pow(1.0 - nv, ...)` went NaN on
  rounded surfaces facing the camera. Clamped in `lighting.ts` shade() and the kitten fuzz (`critters.ts`); the heart
  effect squares by hand and the marble counter clamps its pow base too (same maths, no change to the look; Fable
  told). Not yet confirmed on the phone.
- **Bonks for runners too** (owner: "i'm not seeing any kittens getting bonked, they should get bonked, dazed and then
  recover and start walking/running again"): `Director.hold` also stops a kitten running to food that would wait at
  its spot at least 1 s anyway (it arrives later, nothing else moves). A director-only estimate (levels 6, 16, ...,
  496, a tap every 0.5 s): head-on meetings 2.5 a minute, walking into a waiter 78, bonks after the dice and cooldowns
  about 6 a minute; every sampled level had at least one.
- **Kittens blinking home** (found while testing bonks): a basket fed again while its kittens were still eating out
  on the board, tumbling out or jumping in sent them off again from their seats, so a kitten blinked from the food to
  its basket (1 662 times over 100 levels); its timeline pieces were also stored out of order, so the stage could draw
  it in the basket for seconds. Now it finishes, then sets off from where it is (`busyUntil`, `cutHome`), and hops for
  joy only when it is really at home. `npm test` ("a kitten never jumps from place to place"): 0. Lengths: a level
  plays 122 s median, 252 s at the 90th percentile.
- **Everyone joins the win's zoomies** (owner: "some kittens are still running back to their bowl, but since the level
  is finished, they should join the circle too"): when the picture is cleared, every kitten still out on the board
  (walking home, trotting off, sitting back) runs from where it stands to the nearest point of the circle, at no more
  than a kitten's pace, and races and cuddles with the rest (`startCelebration`); it is no longer drawn with its basket.
- **PC crashes, 2026-11-27**: the PC crashed at 11:55 and 16:27 (bugcheck 0x13C), both soon after a headless-Chrome
  shot run against the dev server. Owner: "don't start the local webserver only apk from now on, until the webserver
  causing the crashing is fixed". No dev or preview server and no `npm run shots` until then; builds go to the phone as
  the APK (`build-apk.cmd`, installed on the OnePlus 12R). The shots' new basket-wall count (`rimStats` in the crowd
  set) has not run yet.
- **End-of-level pile**: the sleepy kittens take the picture's kitten size.
- **Title screen**: poke a kitten and it reacts (pet and purr, happy hop, zoomies, stretch and yawn, cuddle; in turn);
  tap the floor and a treat twinkles there: the nearest kitten perks up, trots over round the basket and its friends,
  pounces, nibbles, hops for joy and waddles back; kittens also stir by themselves now and then.
- Planning cost: 2.0 ms per tap median, 11 ms at most (levels 381 to 500, PC).
- Shots: `--set kittens` (swarm, crowd and pile on small, middle and big pictures); the win shot plays until the
  picture is cleared.
- **No more baskets than cushions** (owner, 2026-11-27 evening: "tapping lots of kitten bowls seems to be able to queue
  the entire stock of kittens which shouldn't be possible"): the rules free a cushion the moment a basket will finish,
  long before its kittens have eaten, so fast taps sent baskets onto cushions still in use (the one there left early)
  and the whole stock could be out at once. A tap is now accepted only when a cushion is empty on screen
  (`Director.freeCushions`, checked in `main.tapLane`; refused taps shake the basket as before). The rules are
  unchanged: only the timing of taps is held back. The cushion count at the top shows cushions in use on screen.
  `npm test` ("tapping as fast as the game allows") taps every frame on 4 levels: never more baskets than cushions.
- **Level selector scrolls only up and down** (owner: "should only allow vertical scrolling not horizontal, so scaling
  should be fixed"): fixed column widths (`minmax(0, 1fr)`), no sideways overflow, `touch-action: pan-y` (no pinch
  zoom), and the page's viewport no longer scales. Same for the album and the settings sheet.

## Basket piles (Fable's design, 2026-11-27; wired into the game the same evening)

Owner: "there only seems to be a max visual of 3 kittens per bowl ... make piles, kittens are tiny and squishy and
adorable, we can do better." Design and numbers: art bible 4.1.

- `src/assets/art/layout.ts`: `pileMax(kh)` (5 to 12), `pileShown(cap, kh)`, `pileEaters(cap, kh)` (the same number
  as before: the pace of a level does not change), `pileSeat(i, n, kh)` (x, y, z, yaw, phase; cached), `pileClip(i,
  n, eaters)`, `basketWallAt(y)`, `PILE_MAX`, `PILE_TOP`. `basketFit` and `basketSeat` are untouched.
- New clip `doze` (`kittenClips.ts`). No shader change, no new `CritterState` field.
- `tests/basketpile.test.ts`: no kitten inside another or through the wall, every one held up; counts.
- **For the engineer**: seats are in fill order: sleepyheads are seats 0 .. shown - eaters - 1, eaters the rest; a
  kitten coming home takes the lowest free seat (not "its own"), and the highest seats leave first, or kittens float.
  Upper seats are up to 1.5 kitten heights above the basket floor: hops in and out must land at `seat.y`. Worst case
  22 baskets x 12 = 264 kittens in baskets (117 000 triangles on MID, 78 000 before): raise the bean capacity from
  320 to 400. Piles reach 1.9 units: check that a pile in one lane row does not cover the badge of the row behind it.
- **Wired (engineer)**: lane baskets show the whole pile (`pileShown`, `pileClip`, seat phase); a basket on a cushion
  draws its dozers (seats below the eaters; `Stage.drawDozers`, droop on a jam) and its eaters on the top seats
  (`Director.seatOf` and `Stage.sampleKitten` use `pileSeat(shown - eaters + i)`). Each eater keeps one seat, so
  the director's routes and the drawing agree; instead of seats changing hands, a kitten whose support is out eating
  sinks onto what is still there and rises back when it returns, eased over about a tenth of a second
  (`src/game/basketpile.ts` `settleHeights`, Fable's two-ball kittens). Hops into the basket land at that height.
  `tests/pilesettle.test.ts`: for every pile size and kitten size and every set of kittens away, nobody floats,
  nobody is inside another, nobody pokes through the wall, and with everyone home each kitten is on its own seat.
  Bean capacity 400. Badges are drawn over everything (the overlay), so a pile never hides a number. Not yet seen on
  a screen (no web server): on the 12R as the APK.
- **Not seen on a screen**: built while the web server and shots were banned. Typecheck and `npm test` only.

## GitHub Pages (2026-11-27)

Owner: "can we publish to github pages too and have it work? if so then do it". The web app is static files with
relative paths, so it runs from a sub-folder: https://rockenrooster.github.io/kitten-snacks/ (public repository
`rockenrooster/kitten-snacks`, like the owner's other games). `.github/workflows/pages.yml` builds it with `npm run build`
on every push to `main` (the asset lab is at `lab.html` there too). Before publishing, the owner's user name (a path in
the tech spec), the phone serials and the hotspot address were taken out of the files, `.claude/` is no longer tracked,
and the public history starts fresh: `node tools/publish.mjs` makes one commit of master's files on the local branch
`public` and pushes it as `main` (it refuses if a personal detail is found). Master's own commits never leave the PC.
On a phone the game asks for full screen on the first touch and locks portrait; an iPhone (no full screen for pages)
shows a one-time "Share, then Add to Home Screen" pill on the title. Not checked: iPhone sound (the sounds are Ogg
Vorbis, which older iPhones cannot play).

## Bonks, blinking kittens, graphics change (owner's notes, 2026-11-27 night)

- "I want them to bonk minimum 3 times per level": a quota by how much of the picture is eaten (one bonk due by 28%,
  two by 57%, three by 85%). Behind it, the stage skips its dice and shortens the cooldowns; still behind, a kitten
  that has just jumped home bumps heads with a basket-mate sitting there (both still for the whole bonk: nothing is
  held or hurried). `Stage.levelBonks`, `bonksDue()`.
- "sometimes kittens disappear and re-appear if they are waiting for something": four causes, all fixed.
  1. The stage pruned a kitten's last ended segment, so one waiting out on the board had no "where it stopped" and was
     drawn at home until its next beat. The last ended segment is always kept now.
  2. The director's joy hop (a waiting basket gets food) was given to kittens still walking home: drawn on their seat
     for 0.12 s, then back on the floor. Only kittens already in the basket hop now.
  3. After a bonk, the step aside "to its right" used the kitten's heading of the moment: at a corner it swung across.
     It uses the facing of the bonk now.
  4. The crowd's spacing shift switched on and off in one frame, then eased too fast. It eases, and what is drawn
     follows it at no more than 6 kitten heights a second (`SHUFFLE_PACE`); overlaps unchanged (33.05% of frames with
     two kittens close, against 32.90%).
  Also: the cushion picker agreed with the tap gate (no basket hurried off early), and a full basket slides off in
  1.1 s with ease in and out (was 0.5 s, linear).
- "changing graphics settings in the middle of a level redraws the whole levels' pixel art so the kittens clip through
  the cake": the rebuilt stage loaded the whole picture again. `Stage.load` now leaves out the blocks the director has
  already popped (`cellPop <= now`), and keeps the level's bonk count.
- The check: `node --import ./tools/headless.mjs tools/bonk_probe.ts [nth level] [tap gap]` plays levels through the
  real controller, director and stage with no renderer (`tools/headless.mjs`), a tap as soon as a cushion is free,
  and counts bonks, kittens that vanish while out, kittens that move more than 0.6 units in one frame, and eaten blocks
  back after a graphics change. Every 5th level (100): bonks min 3, median 9; vanishing 0, jumping 0 (was 16 of 20
  levels under 3 bonks and 3 525 jumps). `tests/kittens.test.ts` runs four levels of it in `npm test` (level 20 with
  a graphics change 12 s in; without the fix it finds 27 eaten blocks back).

## Crowding, the spare cushion, Mama (2026-11-27, late; a session picking up the one above)

- **Kittens waiting on top of each other** (the session above, left open: "in about 37% of busy frames, two kittens
  waiting between bites stand partly on top of each other"; the owner said "ok" to looking into it). Measured on the
  real stage headless: 38.5% of busy frames over every 50th level, 41 to 64% on the 36x32 to 39x21 pictures, almost
  all two kittens of one basket waiting between bites. Two causes in the planner:
  1. A kitten waiting for its next bite held its spot only until its last bite ended, so a kitten planned in between
     could be sent there. Now every wait out on the board is reserved (`waitAt`), and when another kitten was sent
     within reach first, the waiting one steps aside (`stepAside`): to a free place a step away (`waitPoint`), else
     back along the way it came (`backOff`: its trail, which no food can block), else round the food to the nearest
     free floor (`waitRoute`). A kitten's old spot stops counting as held once it has gone home.
  2. On big pictures a basket's bites form chains (each block uncovers the next), so most of its eight kittens stand
     at the front waiting their turn: median 5.4 s, 90% 27 s, longest 69 s on level 451. A wait over 3 s is now spent
     at home if the trip fits (`HOME_REST`, `tripHome`): the kitten walks back, jumps into its basket, rests and comes
     out again, planned as a trial and kept only when that bite is at most 0.3 s later (`REST_LATE`). A kitten walled
     in where it stands leaps out over the food rather than wait more than 1 s (`LEAP_RATHER`).
  Result, every 50th level: 11.2% of busy frames (level 451 64% -> 12%, 351 48% -> 17%, 251 41% -> 10%). Levels play
  faster: a tap every 0.5 s, median 110 s (was 121), 90% 228 s (was 255); 8 of 500 levels more than 10% slower (at
  most +14%). Tried and dropped: leaping into holes rather than waiting (crowds the holes: worse), allowing a rest to
  delay its bite by 1 or 2 s (slower, no less crowding), sending kittens home without the trial (crowding 9.5% but up
  to +60% on some levels). `bonk_probe` now prints the share of busy frames with two kittens close.
- **The spare cushion** (left open: 29 small snaps in 100 levels): a kitten whose joy hop (or tumble, or jump in) was
  under way when the cushions spread out set off from the old place (the director moves every later piece in the
  cushion row, but not the start of the one after a piece under way, and those end on the seat, which moves with the
  basket). And a jump in after a walk home under way then started at the old place, as it must, but the stage added
  the cushion row's slide on top (`Seg.kept` now). With the spare cushion 8 s in: 0 snaps in every 25th level (12
  before these fixes, the home rest having added some).
- **Mama** (owner: "it looks really stiff and unrealistic"): Fable's rework of her clips and rig (above) and its spec
  for the game, wired in `Stage.mamaFrame`: cross-fades instead of cuts (0.35 s; 0.12 s into `perk`; a one-shot fades
  back into `loaf` over 0.5 s from 0.3 s before its end); her head, not her body, follows the action
  (`look_left` / `look_right` blended up to 0.85, in steps, back to rest 4 s after the last tap or bite; the body turns
  at most 0.12 rad); idles every 6 to 11 s while she rests (ear flick, tail swish, glances down or up, a yawn at most
  every 40 s); a perk when a level opens (not on a chapter's first level: the camera starts on her, she looks up as it
  glides down, then down at the kittens), a nod when a basket fills, an ear flick at a sneeze now and then. Checked
  headless over three levels: no bad values, she rests in `loaf` looking toward the board most of the time. Not seen.
- **Rewind** (the last "vanishing" case of the audit): the director is reset from the rules, so every kitten out on the
  board was gone in one frame, along with every basket the rules had already finished (its kittens still eating on
  screen), and the remaining baskets could jump to another cushion (`reset` dropped the rules slot -> cushion mapping).
  Now (Fable's beat, docs/09 "Yarn Rewind": yarn magic, nobody runs home): each kitten that was out stays frozen with
  wide eyes, then hops and is gone in a puff of sugar and a lilac sparkle, in turn (at most 32, all gone by 0.45 s);
  one whose basket is still waiting pops up on its seat with a little overshoot; a basket that leaves the cushions
  goes in a puff; one squeak 60% of the time. Baskets keep their cushions. Checked headless on five levels: the
  kittens' count matches, no basket moves cushion. Most kittens out at a rewind belong to baskets the rules had
  finished, so few pop up: they puff away with their basket.
- **Bonks nobody saw, kittens too fast** (owner: "i played 3 levels and didn't see any bonks. with lots of bowls
  active, the kittens start moving so fast so maybe I miss all of them"). Two findings: on early levels every bonk was
  the in-basket fallback, hidden in the pile; and the stage's own nudges (spreading waiting kittens, the slide back of a
  bonk) were added on top of a full-speed run, so a kitten could be drawn at up to 15.7 kitten heights a second (its
  run pace is 9). Now:
  1. A speed limit on every nudge (`paceRoom`): a kitten is never drawn faster than 1.1 x its own pace (a nudge to the
     side of a run costs little, one along it a lot). Fastest drawn over five levels tapped as fast as cushions allow:
     9.9 (was 15.7). A strict limit at 1.0 x crowded more (16% of busy frames), so 1.1.
  2. Fable's "Head bonk, made hard to miss" (docs/09) wired: the pair freezes 0.07 s on the touch, swells to 1.3
     (overshoot 1.4), hops 0.3 kh, stays dazed 1.5 s, a halo sparkle at 0.95 s, a heart every time at 1.3 s, kittens
     near by look round wide-eyed; in a basket the two rise 0.5 kh above the pile; music ducked, squeak and a short mew,
     a buzz you feel ([22, 40, 12]).
  3. When: two basket-mates on the move that touch bonk too while the level is behind its quota (out on the board); the
     first bonk falls in a level's first 20 s (behind from 6 s with none); bonks at least 4 s apart (2 s when behind);
     quota bonks wait for at most 14 kittens out and the nearer half of the board unless far behind; the in-basket
     fallback is not used for the early first bonk until 20 s have gone by.
  Measured (real stage headless; `bonk_probe` now keeps one clock across levels, as the game does): first bonk at 4 to
  8 s on 14 of 15 levels (20 s on level 120); at least 3 a level, median 12 over every 25th level; about half out on
  the board, half in a basket (the early levels mostly in a basket); crowding 11.0% of busy frames (median level).
  4. The run pace slowed from 9 to 6.5 kitten heights a second (Fable's pick; owner: "21% longer is fine"), so the
     fastest a kitten is drawn is 7.2. Lengths, a tap every 0.5 s: median 133 s (was 110), 90% 289 s (was 228),
     longest 654 s (level 440). Every 25th level on the stage: bonks min 3, median 14; crowding 11.7%; no snaps.
  Not yet seen on a phone.

## Bowl kittens join the win (2026-11-28; a session picking up the one above)

Owner: "on level complete, any cat still in a bowl can jump out and join the circle and cuddle pile". Built to the
spec in `docs/09_JUICE_CHECKLIST.md` ("Bowl kittens join the pile"). From now on (owner, 2026-11-28: "remember no
subagents or fable now") there is no Fable agent: design work is done in the session and written into docs/09.

- **Who** (`Stage.startCelebration`): at most 40 kittens (24 on LOW). Every kitten out on the board first, as before;
  then the kittens in the bowls that stay, evenly over the bowls, top of each pile first (eaters at home, then the
  dozers); the generic side-entrants only fill what is left. Bowl kittens over the cap sleep on in their bowl.
- **Out of the bowl** (`Stage.hopOut`): asleep where it sits; at 0.15 s it wakes (blend to `idle`, wide eyes) and
  turns to its way out; from 0.15 + 0.08 s per bowl (left to right) + up to 0.12 s per kitten (top first) it goes
  over the wall with the game's own wall jump (`wallJump`, as when a kitten sets off to eat) to `WALL_FOOT` outside
  the wall, then at the run pace (6.5 kh a second) to the nearest point of the ring and into the zoomies. The bowl dips
  6% at each jump. Sounds (`main.ts`, `onWinJump`): a pounce each, a chirp at the first, a short mew at 0.6 s half the
  time.
- **Late ones**: a kitten that cannot be on the ring by 2.0 s goes straight to the point 0.7 kh outside its pile spot,
  waits there sleepily, and walks in when the ones inside it have lain down. `planPile` gives late ones spots of the
  outer band (the outer 30%), each the one nearest the side it comes from, so its way in stays off the heap; the heap
  still fills strictly from the middle out (a late one may wind the ones outside it later than WIND_MAX).
- **Bowls stay**: a bowl that had not begun to slide off at the win stays on its cushion (`Stage.staysAtWin`), empty or
  with its sleepers; its happy hop is kept; its badge goes when it would have left; no "basket leaves" sound for it;
  the director does not prune baskets during a win (a staying bowl is not forgotten).
- **Side-entrants at a kitten's pace** (owner's rule "Kittens should never move too fast for a kitten"): the generic
  kittens running in from the sides took 0.5 to 0.9 s from x = +-10 whatever the distance, up to 33 units a second;
  they now take the distance at the run pace (on the ring by 2.0 s at the latest).
- **Reduced motion**: no jumps or runs; the bowl kittens are in the finished pile after the cross-fade at 2.8 s.
- **The pile scales with the picture** (owner: "Does the kitten snuggle pile scale like the pixel art resolution too?
  40 kittens at max seems low"). Before, it held 40 kittens on every level (24 on LOW) while a level has about 85
  kittens early and about 300 on the big pictures. Now every kitten of the level takes part, as many as fit one heap
  6.5 units across (inside the win camera's close-up): about 75 at the largest kittens, 300 at the smallest; at most
  300 (120 on LOW). Level 1: 24, level 10: 66, level 20: 116, level 100: 213, levels 200 and up: 274 to 300. The
  side-entrants wear the level's own colours; more rings for a big crowd. docs/09 "The pile scales with the picture".
- **Nobody left in a bowl** (owner: "one kitten that still stayed in the bowl during the level complete Zoomies and
  snuggle pile"; "some kitties never get out of their bowls ... there are two kitties in the bowl and only one gets
  out"). The ones left were jumping back into their bowl at the moment of the win (16 in 50 levels): only kittens
  sitting still could join. Now one still jumping in lands, takes a breath (0.15 s) and hops out with the others.
  `bonk_probe ... win=1` counts kittens still in a staying bowl 3 s into the win: 0 in 100 wins on MID and 100 on LOW.
- **Checked headless** (`node --import ./tools/headless.mjs tools/bonk_probe.ts 5 0.6 1 win=1`: the stage goes into its
  win after the last block, as `main.ts` does, and every kitten of it is followed for 7.5 s): see the audit numbers in
  the commit; nobody drawn twice or lost at the win's first frame, no kitten of the win moves more than 0.3 units in a
  frame (the zoomies' 0.26 is the fastest), all on their pile spot at the end, no staying bowl moves. Also with
  reduced motion and with the 40 cap (MID tier). `tests/kittens.test.ts` and `tests/pile.test.ts` hold the checks.
  Not seen on a screen (no local web server): on the 12Rs as the APK.

## The in-app updater (2026-11-28)

Owner: "Does the APK have an updater like all of my other games?" ... "Yes". As in LIGHTWELL and RAVEFORM
(`docs/RELEASE_PIPELINE.md`): every publish (`tools/publish.mjs`) also runs `.github/workflows/release.yml`, which builds
the release APK on GitHub (the web app, Capacitor, Gradle; version code = the public repository's commit count) and,
once the release key's four secrets are set (`pwsh -File tools\release-key.ps1`, the owner's to run), publishes it as
release `build-<N>` with its SHA-256. The app's title asks GitHub once a launch (a Capacitor plugin,
`UpdaterPlugin.java`, around RAVEFORM's `ApkUpdater`) and shows a gold "New version! Tap to update" button; a tap
downloads, checks and hands it to Android's installer. Builds made on the PC (`dev.crumbkins.game.dev`, version code 1)
never ask; the GitHub build is `dev.crumbkins.game` and installs beside them, with its own progress.
Checked: a release build with build number 5 made on the PC has version code 5, the install permission and the
receiver; on the emulator both builds start, the plugin registers, the title asks once and (no release yet) shows no
button. Not checked: a real update (it needs two signed releases).

## The Playroom, and the polish passes (2026-11-28)

Owner: "we should add another game mode where we can just play with as many kittens as we want and feed them snacks
and other cute and adorable things. We really need to play into the over the top cutesy stuff that people crave"; then
the goal "finish the project and several layers of polish". Design: `docs/12_PLAYROOM.md` (by the engineer: no Fable
or subagents from 2026-11-28).

- **The simulation** (`src/game/playroom.ts`, pure and seeded; `tests/playroom.test.ts`): up to 300 kittens (120 on
  LOW) on a 40 x 40 food grid. They wander, sit, knead, sleep, cuddle in pairs, play chase, bonk heads, sneeze. A
  dropped snack (the game's hand-drawn pixel foods) is noticed by the hungry ones nearest first, and the room swarms
  it: each kitten claims a block it can reach from the open table (a donut's hole is not, until it is eaten open),
  stands on its side, wiggles, pounces, nibbles, and the block pops as in a level; the others wait in a swarm round it,
  further out the more there are; one that cannot get to its spot in 6 s gives it up. Eight blocks make a round belly;
  a finished snack is a party (confetti, the kittens round it hop for joy). Touch: a pet (purr, hearts, the
  neighbours line up for theirs), a stroke (heart trail), a double tap (a happy hop), a triple (zoomies), a hold
  (picked up, carried, put down with a tumble), a tap on the floor ("here kitty": they come and sit looking up). Toys:
  the yarn ball (rolls, bounces off the table's edge and snacks; kittens chase and bat it) and the sparkle wand (they
  chase the dot, crouch, wiggle and pounce). Nap: one cuddle pile where no snack is; the room dims to dusk and the
  camera eases in.
- Measured: 300 kittens eat a donut in under 40 s and a birthday cake in under 60 s; a step takes about 0.3 ms on the
  PC; nobody ever stands inside a block; overlapping kittens 0.7 pairs a frame of 300 (55 before the room opened with
  its kittens already spread out).
- **The screen**: a Playroom button under Play; the count with - and + (held: faster); four tools (pet, snacks with a
  tray of tiny pixel pictures, yarn, wand) and Nap. Kittens 0.75 kh (bigger than in a level's big pictures), the
  camera on the board. The count is saved. Reduced motion: no stampede, no zoomies, no camera move.
- **Seen on the emulator** (the PC's Android emulator, headless and silent): the title, the room with 12 kittens, the
  snack tray, a cookie swarmed and nibbled, a call, the nap pile at dusk. Not yet on a phone.
- **Polish found on the way**: the title no longer puts a level's picture over its basket of kittens when the game
  changes its graphics level by itself; cushions are no longer drawn outside a level; Yarn Rewind has its ball of
  yarn at last (juice 42).
- **Bubbles** (the fifth tool): a tap blows three to five soap bubbles, a drag a trail of them (at most 30 in the air).
  They float up, drift, wobble and slowly sink; some float out of reach for a while. Idle kittens notice the near
  ones, run under them, look up, and hop to pop the low ones (`hop_joy`, a chirp now and then); every bubble pops on
  the table or after 7 to 11 s. Drawn in `toys.ts`: a see-through film whose colours swirl, clear in the middle and
  bright at the rim, the window's reflection and the key light's spot on it. A pop is a ring, a glint and a soft
  pop a little higher or lower each time. Nap moved up beside the count so five tools fit a small phone's bar.

## The Playroom, second pass (2026-11-28)

Owner, after playing the Playroom on the 12R: "they have a hard time eating a full snack, they get stuck eating a few
pieces at the end I never finish"; "some of them also get stuck in the eating animation and never finish"; "Play room
needs a few more content and polish passes".

- **Snacks get finished** (071135b). Two bugs: a kitten stopped eating at 8 blocks until it had digested (one block
  every 20 s), so 12 kittens could never finish a big snack; and a kitten could be sent to the far side of a block it
  stood next to, ran on the spot against it for 8 s, gave up, and picked the same block again (the waiting ones
  bounced in the pre-pounce wiggle the whole time: the "stuck eating" look). Now: a short break after each round belly
  and back for more; the nearest open side; a way round the food along free cells; waiting kittens sit and knead after
  a while and take a break; a cap on how many crowd one snack. `tools/room_probe.ts` times every tray snack; a new
  test runs the owner's case (12 kittens, the game's size).
- **Content** (4e479d3): dress-up (bow, flower crown, party hat, crown; drag across the crowd to dress many; saved),
  22 snacks plus treats in a scrolling two-row strip, toy and dress trays (the bar is Pet, Snacks, Toys, Dress up),
  zoom (pinch, and the magnifier 1x, 2x, 3x; a lower angle up close).
- **Polish**: a pinch never drops a snack (abce826); bubbles bigger and in a picture-book look; nap beside the count.
- **Third pass**: the basket toy (kittens hop in for a snooze, a knead or a peek; carry one in; a tap takes the basket
  away; solid to the crowd; a test), treats end with a twinkle instead of the confetti party, and up close the camera
  drifts after the nearest kittens once it is left alone for 3 s.
- **Fourth pass** (owner: kittens walk through each other to the nap pile, "they should jump over"; "finish all of
  the things that are missing ... you can also add a milk bowl"; "I seem to have to double tap the kittens to get the
  bowtie to stay"): the nap walk (claim the nearest spot, keep apart, hop over when blocked), the milk bowl, dress-up
  in one tap (a finger's wobble during the tap's wait counted as a drag), bow tie, top hat, heart glasses and scarf,
  naming kittens (a name tag; names over the kittens), photos (a camera, an album of twelve). The GitHub release key
  was made (`tools/release-key.ps1 -Generate`; `keys` holds it and its password: back them up) so the phone can
  update itself: builds 15 to 18. Checked on the PC's emulator with its GPU (`-gpu host`).
- Checked on the PC's emulator: the trays, treats eaten with a confetti party, every accessory on kittens awake and
  asleep (from close up), a real two-finger pinch sent through the WebView's debugger (zoom and pan; nothing dropped).
- **Milk bowl runners** (build 19; owner: "They kind of get stuck on the milk bowl and keep running"): kittens walk
  round bowls and baskets the way they walk round food, a drinker takes the free place on its own side, and a kitten
  held up for a while settles instead of running on the spot.
- **Fifth pass** (owner: "Do another polish pass"): a graphics tier change (the frame governor drops a tier when a
  phone runs hot) rebuilt the room and threw away every toy, snack and bubble on the table; now the room stays (fewer
  kittens on low) and the camera keeps its place. The bowls are in stronger colours with a coloured rim (white on the
  cream cloth, they were hard to see) and the milk is a cooler white. Names in a pile stack instead of overlapping and
  sit under the room's buttons. Baskets and bowls are saved with the room and come back after a restart, in their
  colours (a test). Checked on the emulator with a contact sheet of six moments and a restart.
- **Content pass** (owner: "another content and polish pass"): the wind-up mouse in the toy tray (a felt mouse with a
  turning gold key: wound by a tap, it zigzags off and runs down; kittens chase it and it squeaks when batted; a test),
  four more things to wear (chef's hat, bell collar, bobble hat, strawberry cap: twelve in all, saved like the rest),
  the dress-up tray in two rows of smaller tiles. Checked on the emulator up close.
- **Animation pass** (owner: "make sure all the animations and transitions are blended well and polished"). Every
  change of clip now cross-fades (the room never blended: each change popped), a loop asked for again keeps its
  phase, kittens turn at a capped rate and slow into a sharp turn, a greeting or a head bonk turns them round instead
  of snapping. A snack (a basket, a bowl, a dropped kitten) landing on a kitten makes it hop off instead of vanishing
  to the nearest free spot, onto open table (not into a donut's hole); dropping a snack no longer pulls kittens out of
  their baskets, and nothing drops a kitten from a basket or a hop to the table in one frame. Things to wear pop on
  with an overshoot and shrink away, the yarn, the mouse and bubbles grow in, names fade, the tray rises, the camera
  eases in on the room and keeps its place over a graphics change. `node tools/anim_probe.ts` counts what would pop
  (from 3753 popping clip changes and about 4000 snapped turns in 6 minutes of 16 kittens to none; a few crowd
  shoves at a run are left). Checked on the emulator with a screen recording.
- **Collision pass** (owner: "make sure collisions in overlaps are still good"). `node tools/overlap_probe.ts` runs the
  same session and counts pairs of kittens squished together and head-on (one through the other) a frame, per stretch
  of the session (ROOM=<file> measures another version). Against the version before the animation pass, head-on
  pairs a frame fell everywhere: with 60 kittens round the toys 0.20 to 0.003, basket and bowl 0.77 to 0.005,
  bubbles 0.38 to 0.002; with 120 kittens 2.1 to 0.05 and 4.0 to 0.09; with 16 kittens none outside snack time. What
  did it: only a handful chase the ball at once (3 + one per 12 kittens, 7 at most), each from its own side of it;
  runners (zoomies, chases, strolls, on the way to a bowl or a basket) steer round a kitten just ahead; walkers go round
  a milk bowl outside the drinkers and only step in to a place on their own side; only drinkers stand in the ring
  round a bowl; kittens settling into the nap pile squish but stay a third of a kitten apart. A test holds 60 kittens
  round the toys to under 0.05 head-on pairs a frame (the old code fails it).
- **Levels and the win, the same** (owner: "make sure during the actual levels when you complete them that we follow
  the same avoiding overlaps logic just like the playroom" ... "And during the levels"). `bonk_probe.ts ... overlaps=1`
  (with `win=1`) counts pairs on the ground squished and head-on a frame in play and per part of the win, on screen.
  The win was the worst: kittens from the sides all set off from one point, the zoomies drifted into each other (each
  lap began when that kitten reached the ring) and the winding in crossed. Now the win's kittens are spread apart every
  frame as in the Playroom (eased nudges, never faster than the zoomies, gone by the time they lie down) and the side
  entrants aim for their place on the turning ring, so the laps stay evenly spaced. Head-on pairs a frame on screen, 10
  levels: entering 0.76 to 0.010, zoomies 1.43 to 0.11, winding in 2.78 to 0.14, the walk in 0.004 to 0.0002, the heap
  none. In play the leftover overlaps were kittens going the same way: where there is no room side by side, or their
  ways cross at a narrow angle, the one behind now falls in behind (head-on same-way pairs 0.027 to 0.014 a frame).
- **The build number on the map** (owner: "We also need to show a build number somewhere in the map"): small under the
  map's buttons, "build N" for GitHub's builds (both workflows set KS_BUILD_NUMBER, the release tag's number; Pages now
  checks out the whole history for it), "dev build" for one made on the PC.
- **One pool of 300 kittens** (owner: "make sure that the name tags stay even after adding and removing kittens they
  should pull from the same pool of 300 kittens. They should not be randomly generated after the first initial load";
  "all the named kittens stay saved ... on the device"). Kitten k of the pool always has the same colour, outfit and
  name: more kittens bring in the lowest ones not in the room (one still trotting off turns back first), fewer send
  the highest off; names and outfits belong to the kitten of the pool, in the room or not, and are saved that way (an
  older save listed the room's kittens in order: the same). Colours come from the kitten's place in the pool, never
  rolled. A test; on the emulator a kitten named, dressed, sent off, the app closed and opened, brought back: the same.
- **Levels: natural movement, everyone joins the win** (owner: "some kittens never get out of the bowl, and some
  movement doesn't seem natural when pathing to the food, and some kittens stay asleep during the zoomies and the
  snuggle pile"). On the board a kitten's heading snapped at every corner of its way and its poses popped (the room's
  animation pass never reached the levels): now turns are eased (12 radians a second at most) and changes of pose
  cross-fade over 0.16 s; a nudge from the crowd slows a runner at most to a stop, never walks it backwards. At the
  win the bowl kittens went over the wall one by one (the last ones still asleep while the zoomies ran) and one in
  five was too late for the ring and waited sleepy-eyed at the heap's edge: now all wake at 0.15 s and are out by
  about 0.9 s at an excited run (1.5x), so they make the ring (56 wins: 629 bowl kittens joined, none late, none left);
  any late one would wait bouncing and wiggling, wide awake. On the emulator: level 74's three bowls empty within a
  second of the win, everyone in the zoomies and the heap.
- **Forty new pictures and the new toys' sounds** (owner: "Do 5 and 6. And try to emulate how good fable is").
  `pictures_more.ts`: eight new subjects a world, drawn in the style of the first hundred (an outline, flat flavour
  colours, a highlight, no detail under three blocks): bakery (bagel, baguette, pain au chocolat, cannoli, cherry pie
  slice, churros, mooncake, strawberry shortcake), fruit (mango, coconut, dragon fruit, pomegranate, raspberry, plum,
  pizza slice, corn on the cob), tea room (sugar bowl, biscotti, petit fours, mille-feuille, crumpet, pavlova, buttered
  teacake, jam tartlets), sweets (gumball machine, snow cone, banana split, toasted marshmallow, rock candy, ice cream
  bar, mochi ice cream, candy necklace), winter (penguin, ornament, peppermint, fruitcake, snowball truffles, sled,
  polar bear, winter cupcake). From chapter 6 on each chapter shows its world's eight with twelve of the first twenty,
  a different twelve each tier; the first five chapters and the five finales are as they were. Levels regenerated
  (`npm run levels -- --all`). Sounds baked in `tools/audio/sfx.ts`: `sfx.mouse.squeak` (a rubber squeaker: a reedy
  chirp that swoops up and falls), `sfx.mouse.wind` (a ratchet quickening as the spring tightens, over a rising whine),
  `sfx.bell.jingle` (a thin brass shell tapped two or three times and its pellet); the mouse squeaks when batted, the
  winding plays the ratchet, the bell collar jingles as it goes on and when its kitten hops, pounces or zooms.

## Mama alive (2026-11-28, build 28)

Owner: "Mama needs a ton more polish and stuff still looks really stiff and lifeless", "Mamas model needs lots of work
too". Plan: `docs/13_PLAN_ALIVE_AND_EXTRAS.md`, phase 1. What was wrong: up close she was a big oval with a small head
sunk into it, two loose balls for paws and a tail like beads; at the play camera the jar counter covered her face; she
did something every 6 to 11 s, and only her head moved.

- **Her model** (critters.ts `mamaSpec`): a bread-loaf body with shoulders and a fluffy bib, a bigger head raised on a
  neck, bigger ears, a round muzzle and cheek tufts, oval paws tucked under her chest, one smooth tail tapering round
  her side to a cream tip.
- **Where she lies**: (4.4, -10.5), was (3.4, -11.6), turned a little toward the camera (-0.32): her face is clear of
  the jar counter. The props at the right edge of the five sets moved back to make room for the perch.
- **Eight new clips** (kittenClips.ts): `groom`, `slow_blink`, `stretch`, `head_tilt` (both ways), `tail_thump`,
  `sniff`, `sneeze`, `doze`; her rest pose breathes and sways about twice as much.
- **Something every few seconds**: a weighted idle scheduler (docs/09 "Mama" rule 3), also while she watches the play.
- **Answers**: a stretch as some levels open, a head tilt at bonks, a purr and a heart for three full baskets in a
  row, dozing with Zs when nobody plays (a tap wakes her), a slow blink at the win, and a finger on her: a slow blink,
  a heart and her purr.
- **The butterfly** (`src/game/butterfly.ts`): flutters about the table, rests on blocks and basket rims, now and then
  lands on Mama's nose and is sneezed away; bowl kittens look up as it passes, a dozer stretches now and then.
- Checked: `tests/mama.test.ts` (new), `npm test`, headless runs of levels 3 and 120 (no pops, sneezes, doze and
  wake), the emulator (each clip up close, the five worlds, the butterfly's visit on video, the heart, the doze).
  Not checked: on the owner's phone; the butterfly's flight over a long session by eye.

## Your kittens in the levels (2026-11-28, build 29)

Phase 2 of `docs/13_PLAN_ALIVE_AND_EXTRAS.md`. A level kitten is one of the Playroom's pool of 300: the pool's kitten
of its colour (`ROOM_COLOURS`, 25 of each) picked by its basket's lane and place in the lane and its seat in the pile
(`Stage.poolSlot`), so it is the same kitten in the lane, on the cushion, out on the board and at the win, and wears
what that kitten wears in the Playroom. A basket rebuilt on its cushion by a rewind keeps its kittens (each cushion
remembers its basket). A kitten the owner named shows its name over it as it first comes over its bowl's wall in a
level (1.8 s, fading; names on top of one another go up a line). The win's kittens keep their outfits, the ones that
run in from the sides are pool kittens too. With no Playroom save nobody is dressed or named. Checked:
`tests/yourkittens.test.ts` (new), the emulator (outfits in the lanes and the heap, names stacking as three come out).

## Two Playroom toys: a cardboard box and a music box (2026-11-28, build 30)

Phase 3 of `docs/13_PLAN_ALIVE_AND_EXTRAS.md`. Both in the Toys tray, both saved with the room.

- **Cardboard box** (a kind of basket: `RoomBasket.box`; toys.ts `buildBox`): 1.6 across, 0.4 high, four flaps
  leaning out by different amounts, tape on two, a pink paw print on the front. Four kittens sit two by two on its
  floor (`BOX_FLOOR`), only their heads over the walls: they knead, look up wide-eyed, sit, now and then doze. A
  kitten in it looks out every 1.2 to 2.4 s; one going by (within 2.2) is pounced on 40% of the time: out in one
  `pounce`, the other hops, wide-eyed, a heart and a chirp. A tap on the box takes it away, as with a basket.
- **Music box** (`Room.music`, `toggleMusic`; toys.ts `buildMusicBox`): wood with a gold band and feet, the lid open
  (pink velvet), a gold crank on its right, and on a post a little white kitten in a pink tutu. A tap on it winds it
  (the ratchet, then the lullaby `sfx.musicbox`: an original eight-bar waltz on a steel comb, slowing as the spring
  runs down, 15 s); the crank turns and the dancer spins, notes rise; every half second an idle kitten within 4.2
  comes to listen (faces it and sways, kneads, or dozes off with a Z). A tap while it plays stops it (the sound fades
  out: `AudioEngine.stop`); a tap elsewhere moves it.
- Checked: two new tests in `tests/playroom.test.ts` (kittens sit low in the box and one pounces out; listeners come,
  it runs down, stops, moves, comes back from the save), the emulator (both toys at the room camera and up close).
  Not heard: the lullaby (baked and measured only).

## Favourite snacks, decorated photos (2026-11-28, build 31)

Phase 4 of `docs/13_PLAN_ALIVE_AND_EXTRAS.md`.

- **Favourite snacks**: every kitten of the pool loves one of the 22 tray snacks (`Room.favourite`: fixed by its place
  in the pool, `main.ts FAVS`). Its name card says so, with the snack's picture ("Loves [strawberry] strawberry").
  When it reaches its favourite on the table (once per snack): a happy dance before the first bite (`hop_joy`, a spin
  once round drawn by the stage), a big heart, a trill and a twinkle.
- **Decorate a photo** (`src/game/decorate.ts`; the album's big view has a new sticker button): eight die-cut stickers
  (heart, paw, star, fish, bow, crown, flower, sparkle: a tap on one in the tray picks it, a tap on the photo puts it
  there, a drag moves one, a tap on one takes it off) and six frames (gingham, hearts, polaroid, snowflakes, candy
  stripes, gold). Done bakes it over the photo; the photo as taken and the decoration are kept, so it can be changed
  again; with nothing on it, it is the photo as taken again.
- Checked: `tests/playroom.test.ts` (a kitten dances once at its favourite, nobody at another's), `tests/decorate.test.ts`
  (a saved decoration is checked), the emulator (stickers placed by taps, gingham and gold frames, the album after,
  the name card with the favourite).

## Collections, Mama's goals, the daily treat (2026-11-28, build 32)

Phase 5 of `docs/13_PLAN_ALIVE_AND_EXTRAS.md`; the rules in `src/game/collection.ts` (pure, tested).

- **The album is a collection**: a world at a time (five tabs with counts), its 28 hand-drawn subjects, each a grey
  silhouette until a level that shows it is cleared (a level's name tells which: "Giant baguette", "Churros and
  Bagel", longest names first, so "Lemon jelly" is not also "Lemon"). A collected one opens the turning sculpture of a
  cleared level that shows it. A world's set complete: its three stickers, and its basket colour and bowl glaze join
  the Playroom's (shown in the win card).
- **Mama's goals**: three a chapter on the map, as chips with their progress (a tap says what each asks): three stars
  on 6, 8 or 10 levels; 8 or 12 levels won without boosters (`LevelRecord.clean`, new); three stars on the chapter's
  last level. Each met: two treats into the jar and a sticker (in the win card), and Mama purrs.
- **Stickers to earn** (decorate.ts `EXTRAS`): fifteen, three a world (croissant, cupcake, donut; apple, cherries,
  daisy; teacup, umbrella, raindrop; lollipop, wrapped sweet, moon; snowflake, mitten, cocoa), drawn like the eight;
  the decorator's tray shows the ones had.
- **The daily treat**: sixty extra levels (`campaign.ts buildDaily`, `node tools/levelgen.ts --daily --all`, 70 s:
  `daily.json`, `docs/img/daily_sheet.png`), remixes of the 140 pictures, the worlds in turn, medium difficulty. The
  title's button shows today's picture (a tick once won, the streak); a daily level has no lessons, no kindness, its
  own number (10001..); the first win of the day: three treats, a sticker, the streak goes on.
- Checked: `tests/collection.test.ts` (new: every subject shown by a level, a set rewarded once, goals, stickers,
  daily levels win, day and streak), `node tools/levelgen.ts --check` (the campaign unchanged by the refactor: all 500
  pass), the emulator (title, map chips, album 20/28 with silhouettes, a daily win card, the tray with earned stickers).

## The top bar moves left (2026-11-28, build 33)

Owner: "We may need to move UI elements so that we can see Mama better". A level's top bar (pause, the level's
number, the cushions) sat in the middle and covered Mama's head whenever she turned to the board. It now starts at
the left edge (`#top` in game.css: `justify-content: flex-start`), so it ends about halfway across and Mama, top
right, is in the clear in all five worlds, her head turned or not. The Playroom's bar (the same element) moves left
too; Mama lies lower on screen there and was never under it. Checked on the emulator in each world and the Playroom.

## Review and audit (2026-11-28, build 34)

Owner: "Do a few review and audit loops and fix critical and high issues". Two passes over builds 28 to 33 (read by
hand, no subagents), then the tests, the stage probe on 20 levels with wins, and the emulator.

- **Critical: photos could stop the save being written.** The twelve photos (and, since build 31, each decorated
  photo's first self) were kept inside the save, and the save is stored twice (it and its backup). Measured on the
  emulator: a save with twelve photos is 3.5 MB and its backup no longer fits the WebView's storage; the old
  `writeSave` gave up on the save itself when the backup failed, so progress silently stopped being kept (and once,
  after a forced stop near the limit, the storage came back empty). Now photos live under their own key
  (`crumbkins.photos.v1`, one copy, at most 2.4 MB: past it the oldest decorated photo lets go of its first self, then
  the oldest photo goes); an old save's photos move there at start; `writeSave` writes the save even when there is no
  room for the backup, and lets the backup go when the save itself does not fit. Checked on the emulator with an old
  3.5 MB save: after the update the save is 314 characters, the backup too, ten photos kept, the save written again.
- **High: a basket or a box could be put down over a milk bowl or the music box**; taking it away cleared the bowl's
  cells and kittens walked into it. Now refused (a test). A box's footprint on the table is square, as drawn.
- Medium and small: a new level makes the butterfly leave the last board's spot; a win card with several reward lines
  scrolls on small screens; leaving the Playroom stops the music box too, and one stopped and wound again at once
  plays again; sets completed later bring their basket colours (now ones the Playroom did not have) to a room already
  open; a decorated photo is saved at the photos' own quality.
- Checked: `npm test` (65, two new), `bonk_probe` every 25th level with wins (no kitten vanishing, hidden, stale or
  jumping; all won), the emulator (the move of an old save's photos; every world and the Playroom).

## Every bowl kitten eats (2026-11-28, build 35)

Owner: "Can only three kittens of each color at a time eat snacks?", then "If an available snack of a color is eatable
then there shouldn't be a limit per bowl" and "We should allow as many parallel kitten eaters as pathfinding allows".
Before: a bowl sent at most 3, 5 or 8 kittens (by kitten size) and one per three bites; the rest dozed in the bowl.

- A bowl now holds one kitten per bite, up to as many as it can hold (`pileShown`: 5 big kittens, 9, up to 12 small
  ones), and all of them go out to eat (`pileEaters`). A waiting bowl in a lane still dozes partly (`pileAwake`, the
  look only).
- Who eats which block (director `plan`): a block one of the bowl's own bites uncovers goes to the kitten that ate the
  cover (it stands there); any other to the bowl's kitten that can be there first (free soonest plus its run). Round
  robin, with all kittens out, made a crowd that ran into itself and slowed levels down.
- The kittens of a landed bowl set off one after another, 0.16 s apart (`LEAVE_GAP`), not in a clump.
- Tried and dropped: more kittens than a bowl holds (up to 30). No faster (the board's places to stand are the limit:
  L380 242 s against 226 s, L450 336 s against 285 s), only more crowded. So "as many as pathfinding allows" is the
  whole bowl.
- Measured. Every level, a tap every 0.5 s (`node tools/settles.ts`): median 141.5 s before, 96.5 s now; 90% 293 s
  before, 192 s now. Kitten speeds unchanged (they never move faster). Crowding on 20 sampled levels (`bonk_probe ...
  overlaps=1`): squished pairs a frame 0.066 before, 0.051 now (worst level 0.23 before, 0.085 now); head-on 0.023,
  0.017. The 40x40 finale L498 at a tap every frame takes about 340 s (310 s before): the fast-tap test allows 500 s.
  The win test counts bowl kittens joining over its three levels (a level can end with every kitten out eating).

## Mama's hints, lots of bonks, the update button (2026-11-28, build 36)

Owner: "Let's add hints from Mama, maybe limit to 1 or 2 for the daily, what do you think? And publish". Before that:
"It being chaotic is fine that makes it cute" and "Lots of bonking may happen and that's fine, it's adorable and cute";
and "I'm not seeing an update button now" (it showed after a restart).

- **Mama's hint**: a pink cat-face button in the bottom bar, with how many are left. Mama looks at the bowl to tap and
  nods with a trill, that bowl hops three times, the paw points at it until the next tap. The bowl is the first tap of
  a win from here (`Controller.hint`: the solver from the current state, 40 000 nodes; median 0.6 ms, worst 4 ms on
  the PC over 71 states). If the search runs out, the tap that leaves the fewest baskets waiting. When nothing can be
  won from here she frets: "Mama says: rewind" (the rewind breathes) or "start again" without one; no hint is spent.
- Limits (my call, say if wrong): three a try in the campaign, two a day in the daily treat (`save.dailyHints`, kept
  over retries). A win with a hint is worth two stars at most (boosters still make it one), so three stars still mean
  something.
- The old settings option "Mama's hints" (ears droop at a dead end) is now called "Mama warns early", so it does not
  clash with the button.
- Bonks: four in five head-on meetings bonk, a walker into a waiting kitten one in two (were 1 in 3 and 1 in 6 within
  20 s of the last); at least 1.2 s between two; a kitten bonks again after 3 s. The sound's duck, the mew and the buzz
  at most once a second; Mama tilts her head at most every 8 s. Headless probe on every 100th level: bonks median 14 a
  level (min 4), nothing vanished or jumped, all won.
- The update button: the check ran once a launch; it now runs whenever the title shows or the app comes back to it
  (at most once a minute).
- Checked: `npm test` 66 of 66 (new: tapping only the hinted bowl wins nine sampled levels, and a hint caps the stars
  at two). On the emulator: a hint shown (paw, Mama turned to the bowl), three then "No more this try", a win on hints
  alone with two stars, the daily's two kept over a retry, both frets, the title check once a minute.

## Kittens eating at once, the Treat Whistle's leaps (2026-11-28, build 37)

Owner: "let's make sure that as many parallel kittens are out as possible as pathing allows. Are out and eating", and
"change the icon to allow kittens to jump over wrong color snacks to get the ones they want to a icon of a kitten
jumping".

- Measured first (scratchpad probes, a tap every 0.5 s, levels 11, 61, 121, 201, 281, also 380 and 450). A bite waits
  for its kitten 2.6 s on average after it could be eaten: 1.25 s because food is still in the way (the way opens as
  other blocks are eaten: pathing), 1.1 s because its kitten is finishing an earlier bite, 0.2 s for the place to
  stand. Tried: a kitten for every bite (one per bite, extra kittens out of the bowl), bites given to kittens that
  have none yet, bites dealt in the order they can be eaten, kittens walking up close to wait. None put more kittens
  eating at once (1.2 to 1.5 on average, as now); one kitten per bite made levels 9 to 26% slower (the way, not the
  kittens, is the limit, and a bowl waits for all its kittens to come home). So the game already sends a kitten as
  soon as the way opens; nothing changed there.
- **Treat Whistle**: its kittens waited for other baskets to eat the food in their way, 14 to 38 s from the whistle to
  the basket's last bite (27 s on average over six levels), 4 to 8 kittens out at once. Now they never wait: a
  whistled kitten walks to the place nearest its snack it can reach (`PathGrid.region`), leaps over the food in
  between (`Director.leapRoute`) and on from where it lands; a snack with food all round, it leaps onto (`dive`), and
  the snack bursts as it lands, then it nibbles the crumbs. Its walk home leaps out the same way. Now 5.6 to 10.1 s
  (8.3 s on average), 5 to 12 kittens out at once. A long leap's arc is about a quarter of its length; in the air the
  kitten stretches into the pounce pose and eases into its squeezed size as it lands.
- The Treat Whistle's icon is a kitten leaping over a snack (the booster keeps its name).
- Checked: `npm test` 67 of 67 (new: whistled kittens walk through no food, only leap over it, and the basket eats
  everything within 16 s, in six levels). Headless stage probe with a whistle in eight levels: nothing vanished or
  jumped, all won. On the emulator: a whistle in level 131 filmed (kittens leap into the food and eat), the icon in
  the bar and large.

## No butterfly, stars that make sense, the music box, the box (2026-11-29, build 38)

Owner: "you can also get rid of the bug that flies around randomly"; "let's make sure the star rating system makes
sense because sometimes a perfect quick run only results in one star"; "I can't seem to get rid of the music box. I
can only place another one or start and stop the music"; "the cardboard box the kitten seem to have a hard time
jumping into it or pathing to jump into it".

- **The butterfly is gone** (`src/game/butterfly.ts`, its spots and startles in the stage, Mama looking up at it,
  her wide eyes and the sneeze it caused, bowl kittens looking up at it, `posedPoint` in critters.ts that only it
  used). Dozers in bowls still stretch. Found on the way: Mama's perk as a level opens snapped in 0.12 s (a pop by
  the Mama test's measure; the butterfly's random draws had hidden it there): now 0.25 s.
- **Stars.** Measured (every fifth level, a player whose every tap is a winning one): 49% 3 stars, 21% 2, 30% 1. A win
  whose cushions ever came down to the last free one was worth 1 star, like a win with a booster. Now a win without
  help is worth 2 stars at least, 3 when calm (never fewer than 2 cushions free, or within one basket of the calmest
  the level allows); one of Mama's hints keeps it to 2; a booster or Mama's spare cushion (after three fails) makes
  it 1. Same player now: 70% 3 stars, 30% 2, none 1. The win card says why under the stars when one is missing
  ("Keep more cushions free for 3 stars", "Mama's hint: 2 stars", "A booster helped: 1 star", "Mama's spare cushion:
  1 star"). Stars already earned stay (a replay can only add).
- **The music box** could only be moved or started and stopped. Now: put down, it plays; a tap on it while it plays
  puts it away (a poof; its listeners wander off); a tap once it has run down winds it again. A saved room puts it
  back quietly.
- **The cardboard box.** Measured headless (scratchpad boxprobe.ts, three seeds, two kitten sizes, 120 s): 166 walks
  to a box, 13 given up (8%; none for a basket), and 401 of 484 frames of the jump over its wall below the wall's top
  (through the cardboard). A kitten coming at it slantwise aimed for a spot inside the box's square (the basket's
  round rule) and pushed at it for 3 s; the jump arced 0.55 kitten heights, lower than the 0.4 wall. Now each seat
  has its corner: a kitten goes to just off the corner of the free seat nearest it (the flaps lean out over the
  sides, not the corners) and jumps in over it, at least 0.55 high; it jumps out the same way; kittens going round a
  box keep clear of its corners. Now 196 walks, 195 jumped in, none given up, no frame through the wall.
- Checked: `npm test` 67 of 67 (the music box test now puts it away; the hint test: a win without help is 2 stars at
  least). `tools/anim_probe.ts`: the same three notes as before the change. On the emulator: a level without the
  butterfly, a hinted win (2 stars, the line why), the music box put down playing and put away, a kitten walking to
  the box's corner and jumping in (video).

## The win planned clear: no kitten through another (2026-11-29, build 39)

Owner, after the daily treat: "I still had problems with no clipping collisions at the end finishing the level getting
in position to do the zoomies".

- **Measured first.** `bonk_probe.ts` now plays the daily treats (`daily=1`) and the game's full crowd (`TIER=high`; the
  probe drew the LOW tier's 120 before), and its overlap count takes in the bowl kittens on their way out (the old
  check skipped them) and kittens inside a bowl. The 60 daily treats at the full crowd (220 kittens on average, up to
  298), pairs on screen a frame, head-on (one through the other): running in 0.57, bowl kittens 0.22, zoomies 0.79,
  winding in 0.67; squished about 17. Why: the kittens from the sides all came from one point on each side and cut
  across rings already racing; the bowl and board kittens joined the rings anywhere, not in a place of their own;
  bowl kittens were never spread apart; winding in, every kitten slowed at its own rate, so neighbours crossed.
- **Now** (`src/game/gather.ts`, `pile.ts`, docs/09 "The win planned clear"): every kitten has its own place on the
  rings and a way there planned clear of every other kitten all along, waiting where it must; they stand on their
  places, eager, until the last one is in (1.2 to 2.4 s), then all the rings race off together for 1 s. Winding in,
  the rings slow to a stop as one while everyone slides straight across to the heap at once (spots paired as the
  shortest moves overall: no two ways cross), then they walk in from the middle out. Nobody's way goes through a bowl;
  a kitten still hopping into its bowl as the win begins is kept clear of. The win's nudge only acts below 0.45 of a
  kitten now (at 0.6 it pushed planned neighbours into the next kitten). No late bowl kittens any more.
- **Measured after.** Head-on 0.000 in every part of the win on the 60 daily treats at both crowd sizes and on every
  10th level (LOW and HIGH); squished under 0.01 a frame. Rarely a kitten finds no clear way and goes straight in (6 of
  830 bowl kittens over the 60 daily treats on LOW, 1 of 1300 at full size): a brush for a few frames. A place nobody
  reaches clear by 2.2 s stays empty: 197 kittens on average in the biggest wins (220 before). The zoomies end at 2.2
  to 3.5 s (2.2 before), the pile is done by 5.8 s on average (6.5 at most), the win card as before (6 s at the
  latest). Planning the win takes 7 ms on average on the PC (worst 16; the old code 9 and 17).
- **Checked.** `npm test` 68 of 68 (new: four wins with no kitten through another or a bowl, kittens.test.ts; the
  wind in, nobody through anybody, pile.test.ts). On the emulator (its own, port 5556: another session's was running):
  today's daily treat won, 153 kittens, the stage's own count over 500 win frames: no pair closer than half a kitten;
  the video frames show the run-in, the wait, the zoomies and the heap. Reduced motion: the same cut at 2.8 s.

## The updater ends on "App installed" with Open (2026-11-30, build 40)

Owner: "the android updater doesn't seem to successfully re-launch the app after an update. Does it wait before
relaunching or something?". It never did: the update went to a `PackageInstaller` session, Android closed the game to
replace it, and the confirmation closed onto the home screen. Tried on the emulator (API 35) with two numbered test
builds (900 updating itself to 901, a local file in place of the download): opening the game again from the session's
success broadcast, from `MY_PACKAGE_REPLACED` and from an activity link the session answers to was refused every time
("Background activity launch blocked!", BAL_BLOCK): Android lets no app open itself after it updates. Now the checked
download opens in Android's own installer screen (ACTION_VIEW of a FileProvider link, `ApkUpdater.openInstaller`),
which outlives the game: "update this app?", then "App installed" with Done and Open, and Open brings the updated game
straight back (checked on the emulator: 901 in front after Open). A cancel there leaves the game in front and the update
button free again. `ApkInstallReceiver` is gone. Note: the update from build 39 still runs 39's updater (closes to the
home screen); from build 40 on, updates end on Open.

## No more kissing in the Playroom (2026-12-06)

Owner: "please fix the kittens 'making out' in the playroom. they seem to often get into very close face to face
positions (clipping into each other slightly) and it kind of looks like they are 'making out'"; then "Standing nose to
nose is the problem. Everything else is fine".

- **Why it happened**: a cuddle stood the two kittens nose to nose 0.62 of a kitten apart, both in `cuddle` (a lean
  with the head tilted 0.6 rad): two tilted faces in each other for 5 to 9 s. A head bonk froze them 0.6 apart for
  1.5 s (the levels knock them back; the room did not). And the crowd kept kittens' middles 0.8 apart while the big
  bean head sits in front (its middle 0.14 ahead, about 0.34 round), so two that faced each other stood with their
  faces 0.16 into each other.
- **Cuddles side by side**: the one that comes over sits at its friend's side (0.8 apart, the two in a row across the
  table give or take 0.6 rad), both face the same way, toward the player, and each leans in: `cuddle` leans to the
  kitten's right, the new `cuddle_l` (the same pose mirrored, `kittenClips.ts`) to its left. Cheek to cheek. The friend
  waits sitting up, happy, until the other is there; held up on the way, they let it go.
- **Bonks forehead to forehead**: they meet 0.94 apart and each is knocked back 0.3 (0.08 to 0.38 s, eased), as in the
  levels; only from 1.24 apart or more, so they never back off first.
- **Heads keep apart**: the crowd's spacing also keeps two heads' middles 0.7 apart (eased, at most 0.12 of a kitten a
  frame, never into food, a basket or a bowl); not in the nap pile, which is as it was.
- **Measured** (`tools/overlap_probe.ts`, two new columns: nose to nose, both facing within 60 degrees with their heads
  in each other; lingering, a pair so for over a quarter of a second, what reads as a kiss). Lingering pairs a frame
  with 16 kittens: 0.6 to 1.4 before, at most 0.05 now; with 60: 2.8 to 7.8 before, at most 0.16 now (runners brushing
  past, walkers to the nap pile). One-frame jumps (`anim_probe.ts`, 16 kittens): 23 before, 21 now. A new test ("no
  kissing") fails on the old code. On the emulator: a cuddling pair up close, side by side, cheek to cheek.

## A fresh-eyes review (2026-12-22, Opus 5.6)

Owner: "need fresh eyes on this project ... What's missing? Bug fixes. content. optimization. Gaps, like missing
animations". The findings, with numbers and line references: `docs/15_FRESH_EYES_REVIEW.md`. For the review itself
nothing in the game was changed. The first measurements on the Motorola One 5G Ace: 34 to 57 fps on low, 12 to 25 on
mid (the tier it started in). The table's shader was the cost. Eleven bugs; four kitten animations the Playroom asked for
did not exist; the rewards ran out at level 199; from level 200 on about two thirds of a level is waiting.

## The review's list, built (2026-12-22, Opus 5.6)

Owner: "do all of this", the whole review, with a line added: "transition animations are missing", and "exclude these:
Photos can't be saved or shared from the Android app. From level 200 on, about two thirds of a level is waiting." Then:
"just work on D", "no subagents". So choosing the next basket ahead, the skip to the win and saving photos were **not**
built.

**Speed** (`docs/05_TECH_SPEC.md` sections 6.4, 6.5 and 7, with the numbers)

- The table is painted once and looked up (`ground.ts`); the few cells round an eaten block are painted again.
- The governor (`tier.ts`) learns a sharpness for each kind of scene, goes down quickly within one and tries a sharper
  picture between scenes; the first tier comes from a finer list of graphics chips (the Motorola starts on low, 864x1920).
- The largest pictures: a lighter block on low, the near rows drawn first. Music: only the part that plays is in memory,
  and near its end the next one (20 to 26 MB each; every world ever visited used to stay, 35 MB each).
- Motorola, low: 60 frames a second everywhere at 648x1440; at 864x1920 too, but in the very largest levels (53).

**Bugs**: all eleven of the review, each seen fixed on the phone. Found on the way and fixed as well: from the second
level on the food had no shade under it until the first bite (`blocks.ts`); a kitten whose place at a snack was taken
pushed at it for eight seconds; the crowd could move a kitten a third of its length in one frame.

**Animations**

- 13 new kitten clips (37 now): `dangle`, `purr`, `loaf`, `ear_flick` (the four that were missing), `groom`, `yawn`, `lap`,
  and the ones in between: `get_up`, `sit_down`, `rise`, `skid`, `dash`, `startle`. A test asks for every clip the game
  names (`tests/clips.test.ts`); an unknown one warns in the console.
- **Transitions, kittens**: `src/game/pose.ts` joins one way to be with another (lying, sitting, standing, running:
  `kittenClips.ts transitionClip`), in the Playroom, on the title and in the album; in the levels a run ends in a skid and
  begins with a dash, and full kittens turn round and lie down.
- **Transitions, screens**: a cream circle grows from the finger and opens on the new screen (`main.ts go`); the map's and
  the album's pages slide.
- Faces (nose, smile, whiskers) fade in as a kitten gets large on screen; the title and the album use the finer kitten.
- Mama is there on the title and in the Playroom as well: she looks where something happens, sleeps, and can be stroked.

**Content**

- **Friends** (`docs/02_GAME_DESIGN.md` section 16): 30 special kittens, from level 4 to level 500, earned by treats. One
  after another they come to the Playroom's door in a parcel. Album page 6. An older save finds its friends waiting.
- **Sleepy baskets** (section 2.10), a trial in chapter 3 (levels 41 to 60, made again): a basket that wakes after so many
  others were sent out. `SLEEPY_CHAPTER` in `campaign.ts`.
- **Music**: each world has a theme and a second part, each with two melodies; they take turns on the bar line. 30 new
  files; `npm run audio -- --missing` bakes only what is not there.
- The picture's name when a level opens and on the win card, what is new in the album, an ending for level 500 and a crown
  on the logo, settings and sound from the title and the Playroom.
- The jar no longer pays into a full booster (the next one has its turn; all full: treats for the friends), and what goals
  and the daily treat pay is shown.

**Checked**: 94 of 94 tests, side by side in 75 s (69 in 382 s before); the type check; all 500 levels through the gates; the
headless probes (`room_probe`, `anim_probe`, `overlap_probe`, `bonk_probe`); the web build; on the Motorola every screen, the
eleven bugs, the painted table against the full one in five worlds, a lost and returned graphics context, six screen
shapes. Milestone 4's numbers at last (Motorola, low, debug build of 2026-12-22): half an hour of play at 59 to 60 frames a
second in every minute, 34 °C from start to end, the app's memory flat at 159 to 170 MB, script memory plus 8 MB (limit
10), no lost context; 20 times to the home screen and back mid-level with the same state; cold start 1.6 s (limit 2.5).
Not met: the APK's size (19.6 MB, the milestone says 12), and mid on this phone (it plays on low). Pictures of the new
things: `docs/img/whats_new_2026-12-22.jpg`.

**Not checked**: nobody has heard the new music (checked by numbers only: the parts of a world are within 0.4 LU of each
other, nothing clips). Whether the sleepy baskets are fun is for the owner to say. One phone only (not the 12R, no 120 Hz
screen, no tablet; the emulator this project used is gone from the PC). The APK grew from 12.5 to 19.6 MB, nearly all of
it the music (the plan said under 15).

New tools: `tools/kitten_sheet.ts` (kittens drawn without a phone or a browser: clips, transitions, coats, the friends'
portraits), `tools/phone_probe.mjs` (frames a second, heat and memory on a phone), `tests/director_rig.ts` (the 500 levels
played over several threads).

## What was built, in numbers

- **Rules**: `src/sim/rules.ts` (413 lines). Solver, bots, difficulty score, uniqueness counter: `solver.ts`.
  Generator, tuner, uniqueness tuner: `generator.ts`.
- **Levels**: 500 in 25 chapters of 20, built by `campaign.ts` from 100 hand-drawn subjects; 343,347 blocks; grids
  7x7 to 40x40; 2 to 12 colours; 6 to 36 baskets (mean 24.4), the largest basket eats 107 blocks; 442 levels with 5 cushions, 53 levels with 4 cushions, 5 levels with 3 cushions;
  lanes: 1 with 2, 46 with 3, 453 with 4. Bands: 22 breezy, 91 easy, 181 medium, 183 tricky, 23 hard; every level in its target's band. Regenerating all of them takes about 8 minutes on 4 workers;
  `levels.json` is 946 kB.
- **The last five levels** (496 to 500: Cocoa bomb, Gift box cake, Rainbow gobstopper, Snow globe cake, Starlight grand cake) each have exactly one winning order, proven by
  `countWins` in the tests (pictures 22x24, 24x28, 36x36, 40x40, 410 to 1454 blocks, 21 to 26 baskets). Score 97 to 100; the random bot
  wins 0 of 300.
- **Art**: about 2 600 lines of TypeScript and GLSL in `src/assets/art`. Triangles: block 250 (HIGH) / 90; kitten hero
  2 372, bean 442 (LOW 216), Mama 3 248. 37 kitten clips and 22 Mama clips (2026-12-22), 18 effect presets, 25 icons, 12
  symbols, 10 digits.
- **Audio** (2026-12-22): 61 sound ids and music for 5 worlds, 4 parts of 4 stems each; 219 OGG files, 12.6 MB (the music
  11.3).
- **Lab**: `lab.html`, tabs Beauty shot, Kittens, Food, Effects, Worlds, Sound, Interface, Levels; low / mid / high and
  W1 to W5 switches; URL parameters for exact screenshots (`src/lab/main.ts`).
- Production build (`npm run build`): three.js 181 kB + lab 362 kB + levels 733 kB (150 kB compressed) + game code.

## How it was checked

| What | How | Result |
|---|---|---|
| Rules, generator, solver, director, saves, clips, friends, naps, governor, table | `npm test` | 94 of 94 pass (2026-12-22) |
| Every level: valid, winnable, golden hashes, first-tap safety in levels 1 to 20, uniqueness of the last five | `npm test`, `npm run levels -- --check` | pass |
| Types | `npm run typecheck` | clean |
| Art on HIGH, MID, LOW | lab screenshots in the app's browser pane (PC GPU, 375x812 viewport) | `docs/img/target_*.jpg`, `kittens_*.jpg`, `food_closeup.jpg`, `ui_kit.jpg`, `icon_scene.jpg` |
| Shaders | no compile error and no WebGL warning in the console on all three tiers | clean after two fixes (below) |
| The game's screens and moments | `npm run shots -- --set m1/m2/m3/layout` (headless muted Chrome, phone viewport) | no console error; pictures read and compared by the engineer |
| 500 levels through the interface | `npm run shots -- --set playthrough` | 500 of 500 won, save round trip identical |
| Sound | loudness and peak per file (in the manifest), spectrograms of voices and of the world 1 music | as designed; `docs/img/voices_spectrogram.png` |

## Not checked: be honest about these

1. **The owner's playtest (2026-11-27) is the phone check.** The owner played the web app on the phone and answered
   "Played: all good": smooth, the sound is fine, no level to change. No frame times were logged by a tool on a
   phone; the Android app (APK built, parked by the owner: "Only Web app for now") has never run. (Since then it has;
   milestone 4's numbers were measured on 2026-12-22, "The review's list, built", but for airplane mode, which needs a
   phone setting changed.)
2. **The audio passed the owner's ears** in the playtest ("sounds fine"); the plush-toy fallback (`TOY` in
   `tools/audio/voices.ts`) stays unused.
3. Animation was judged by the engineer from frames; the owner saw it in motion in the playtest. **The kitten pass
   (commit `b4ea4cf`: pace, queuing, waiting idles, trot-off, leaps, the playful title) has not been seen by the owner
   yet**; it was judged from frames and measured by the tools above.
4. The music was composed by rule (chords plus melodic shapes on the pentatonic scale). Its structure is sound; whether
   it is pleasant is for ears to decide.
5. Fragment shaders use `highp` everywhere and HIGH adds 12 to 16 fur-shell draws: the first things to look at if the
   phone is slow (cut list: `docs/10_RISKS.md` section 3; switches: `look.fx`).
6. **Nobody has seen a 40x40 picture on a phone.** Blocks are 1.6 mm there. It was looked at in the lab at phone size
   on the PC only; if it is too small in the hand, lower `MAX_SIZE` in `campaign.ts` and regenerate.
7. **The later levels are remixes.** There are 140 hand-drawn subjects (100 in `pictures.ts`, 40 more in
   `pictures_more.ts` since 2026-11-28); from chapter 6 on they are enlarged, shaded, paired, mirrored and set on
   patterned backgrounds. A long-time player now meets an early subject about three times instead of five, a newer
   one two to four times. More unique pictures still need more drawing.
8. Only a sample of the 500 pictures was looked at one by one (the contact sheet shows all of them small).
9. The shadow map covers the whole table, so in very close push-ins on MID its texels show. Blob shadows hide most of
   it; a tighter shadow frustum during close-ups would fix it.

## Things found while building (the engineer should know)

- **The shadow texture must be cleared every frame**, even with no casters, or every lit draw fails with "mismatch
  between texture format and sampler type". `look.render` does this now.
- **A varying that carries a whole number must be rounded in the fragment shader** (`floor(v + 0.5)`). Without it the
  digit 8 randomly vanished from badges.
- **Most food pictures cannot be made hard without an outline shell** (level pipeline, section 1). New pictures need one.
- The tuner needs the "tray pressure" tie-break or it has no slope to climb.
- **A full background does the work of an outline shell**: it buries the subject's colours, so the large composed
  pictures tune to their targets without help.
- Pictures of more than 800 blocks draw the 90-triangle block on every tier (`LIGHT_MESH_ABOVE` in `blocks.ts`); the
  occupancy texture under the picture is 64 x 64.
- Level ids are `L001` to `L500` (the save file uses them). The ids `w1-01` to `w5-20` now name only the hand-drawn
  subjects in `pictures.ts`; the numbers stored with a subject there are those of the first 100-level build and are
  not used by the campaign.
- Lights are written in the art bible's units and multiplied by 0.44 in `applyRig` (`LIGHT_SCALE`).
- Overlay badges and the low-tier effects encode to sRGB themselves, because they bypass the composite pass.
- `preview_start` reads `D:\Stuff\DevFolder\Android_Games\.claude\launch.json` (the session's root), where a
  `crumbkins-dev` entry was added next to Lightwell's. A copy is in this folder's `.claude\launch.json`.

## Choices made for the owner (say if any is wrong)

| Choice | Why |
|---|---|
| Name "Kitten Snacks" | the owner's choice (2026-11-27; the working title was Crumbkins). App id `dev.crumbkins.game` and save key `crumbkins.save.v1` kept on purpose: phones update in place, progress kept |
| Web stack (TypeScript, Vite, three.js, Capacitor) instead of the house C++ engine | the brief recommends it |
| 500 levels in 25 chapters; the five worlds take turns | "scale similarly to Food Hunt": that game launched with 200+ levels and players report levels in the 800s; 500 is what 100 subjects carry in five forms. One constant changes it |
| Pictures up to 40x40 cells and 12 colours | that game's pictures are about 30x30 and more with a dozen shaded colours; 12 is every flavour the palette has |
| No "?" mystery stacks, no locks and keys | the first is luck (pillar 4: fair); the second is possible later |
| The five one-order finales have 3 cushions and 3 lanes | uniqueness could not be reached with 4 lanes |
| Outline shells on the pictures | required for difficulty; also looks like stickers |
| Mama, the mother cat, in every world | one large character on a screen of tiny ones |
| Peek (hold a basket to see what it would eat) is free and always on | fairness |
| `npm install` of three, vite, typescript, @types/three, @types/node was run | the brief names this stack |
| Capacitor 6 with the JDK 17 already installed (npm packages, Gradle libraries, Android Platform 34) | the owner's yes on 2026-11-27, instead of Capacitor 8 and a JDK 21 download |

## Open questions for the owner

1. ~~Is the name good?~~ Answered 2026-11-27: renamed **Kitten Snacks** (ids keep "crumbkins").
2. Do you have a screenshot or video of the ant game you had in mind?
3. Is the Moto One 5G Ace the "must be 60 fps" phone?
4. ~~GitHub repository, Netlify web build and in-app updater like the other games, or local only?~~ Answered
   2026-11-27/28: public repository `rockenrooster/kitten-snacks`, GitHub Pages (no Netlify), in-app updater built;
   GitHub releases start once the owner makes the release key.
5. 500 levels from 100 subjects: enough, or should Fable draw more subjects (each new one gives five levels)?
6. Are 1.6 mm blocks on the largest pictures fine on your phone (any level from 301 on)?

Answered on 2026-11-27: the owner's reviews ("Played: all good": smooth, sound fine, no level to change); local commits
(yes); the Android app ("Only Web app for now": parked); later the run pace (slowed to 6.5: "21% longer is fine") and
releases ("apk and github pages should always be pushed together"). Any level the owner later finds boring or unfair is one line in
`OVERRIDES` (`src/assets/levels/campaign.ts`), then `npm run levels`.

## For Fable (revision list: add to it, do not fix assets in the game)

- ~~**A yarn ball** for Yarn Rewind (juice 42)~~: made by the engineer for the Playroom (`src/assets/art/toys.ts`,
  2026-11-28); Yarn Rewind rolls it (lilac) across the board.
- **Icons on light buttons** (theme.css): white icons on pink, sky, grape and coral are 1.8 to 2.4:1 against the
  button. The game outlines them (`game.css`); cocoa icons, or deeper button colours, would fix it in the kit.
- `TOY` voice fallback and the music: still unheard (see "Not checked").
