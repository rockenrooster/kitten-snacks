# KITTEN SNACKS — Engineer Milestones

For Claude Opus 5.5, working alone. Five milestones, in this order. Each ends with a build the owner plays on the
phone and a short list of what to look and listen for. Do not start a milestone before the previous one's acceptance
list is green; do start the next one without waiting for the owner unless a point is marked **owner gate**.

## What already exists when milestone 1 starts (delivered by Fable)

| Area | State |
|---|---|
| Rules, generator, solver | `src/sim`, tested (`npm test`). Yours from now on; the golden hashes in `levels.json` guard them. |
| Levels | 500 levels in 25 chapters in `src/assets/levels/levels.json` (built by `campaign.ts` from the 100 hand-drawn pictures in `pictures.ts`), `docs/LEVEL_REPORT.md` |
| Art kit | `src/assets/art`: look pipeline, blocks, kittens and clips, Mama, props, five sets, effects; `src/assets/ui` |
| Audio | `public/audio/*.ogg`, `src/assets/audio/manifest.ts`, the synthesis code in `tools/audio` |
| Asset lab | `lab.html`: every asset viewable alone, plus the beauty shot that is the visual target |
| Plan | `docs/01` to `docs/11`, `CLAUDE.md`, `docs/PROGRESS.md` (read its "as built" notes first) |

The exact state, including anything not finished, is in `docs/PROGRESS.md`. Trust that file over this table.

---

## Milestone 1 — Graybox playable loop

**Goal:** the whole puzzle is playable with boxes and capsules, on the phone, with every rule and timing contract in
place. No final art yet: this milestone proves the game, not the look.

**Scope**

- `src/game/controller.ts`: owns the rules state, history (for Rewind), level loading from `levels.json`.
- `src/game/director.ts`: turns bite lists into timed beats per GDD section 3 (kittens per basket, bite beat, frenzy,
  catch-up, 2x). Pure logic with its own clock, testable without a renderer.
- `src/game/stage/`: a graybox stage: plain boxes and capsules, or the asset kit on the LOW tier. Blocks, kittens
  that move and "eat", baskets, cushions, numbers.
- Input: tap, hold-to-peek, retry, 2x. HUD in DOM: cushions used, level number, pause.
- Win and jam detection and the two result states (plain cards).
- Debug panel (`?debug=1`): level jump, auto-solve, "solve from here", state hash, time scale, frame times.
- `run.cmd` for the owner; `npm run dev` on port 8094 bound to all interfaces.
- `tools/shots.mjs`: scripted screenshots through headless muted Chrome (see `..\Lightwell\tools\web_check.mjs` for a
  working pattern on this PC; read it, do not edit that project).

**Acceptance**

1. `npm test` is green, including new director tests: no bite starts before its cause ends; every bite is played
   exactly once; a settle lasts at most 3.5 s at 1x; a tap during playback is accepted and the remaining playback runs
   3x; after any tap order the stage's block set equals the rules state.
2. An automated run plays all 500 levels with the stored solutions through controller and director (no renderer) and
   wins each; a second run with random taps never throws.
3. Peek marks exactly the blocks that the tap then eats.
4. On the reference phone in Chrome: a 40x40 level (about 1 600 blocks, for example level 380) in graybox holds 60 fps.
5. No errors or warnings in the console during a full level.

**Verify:** `npm test`; `npm run shots -- --set m1` and read the PNGs; play levels 1, 4, 20, 150 and 380 on the phone.

**Owner reviews** (5 minutes)

- Is it clear what a tap does and why a basket waits?
- Does "nearest row first, from the middle" match what you expected to be eaten?
- Hold a basket: is the preview understandable?
- Are the baskets easy to hit with one thumb?
- Play level 20 (the end of world 1): too easy, about right, too hard?

---

## Milestone 2 — Vertical slice (one level at final quality)

**Goal:** level 8 (sprinkle donut, world 1) looks, moves and sounds finished. Everything later is more of this.

**Scope**

- Stage built from the asset kit: look pipeline, block field with pop and wobble, kitten crowd with the full
  choreography of GDD section 12, baskets, cushions, badges, the Sunny Bakery set, Mama, effects.
- Audio engine: buses, limiter, voice limits, munch bed, streak scale, music stems that build with the picture
  (audio bible sections 5 and 6). Haptics.
- `src/game/juice.ts`: one table from game event to effect ids. Every row of the juice checklist marked "level".
- Win sequence (zoomies, cuddle pile, push-in, confetti, shimmer) and fail sequence (droop, sad mew, Mama's trill).
- All three quality tiers selectable in the debug panel.

**Acceptance**

1. Scripted screenshots of eight moments (level start, tumble-out, swarm eating, a waiting basket, one cushion left,
   jam, win pile, win card) pass the look checklist in the art bible sections 3, 5, 6, 8, 9: fuzzy rim visible on
   kittens; kittens lighter than their food; blob shadow under each; no black shadows; grooves between blocks; tilt-shift
   blur at top and bottom only; basket numbers sharp; nothing clipped at the screen sides.
2. Side by side with the lab's beauty shot (`lab.html?view=beauty&level=8`, and `docs/img/target_world1.jpg`), the same camera, light and grade are in use (the engineer compares the two
   PNGs and lists differences; none unexplained).
3. Kittens never slide: distance moved per scamper cycle matches the clip's stride within 10%.
4. Audio stress run (auto-solve at 2x): limiter gain reduction never above 3 dB, never more than 6 eating voices, the
   munch bed takes over above 10 bites per second.
5. Reference phone, MID tier: 90th percentile frame time at most 16.7 ms during the swarm; no frame above 33 ms after
   the first second of the level.
6. LOW tier screenshot of the swarm is still charming by the checklist (rim, blob shadows, grade present).

**Verify:** `npm run shots -- --set m2`; the debug panel's frame log on the phone; one recorded stress run.

**Owner reviews** (10 minutes, sound on) — **owner gate: the look and the sound are approved here**

- First impression: would you show this to someone?
- Kittens: cute at this size? Watch the wiggle before a pounce and the round bellies.
- Food: does it look edible? Frosting glossy, sponge crumbly?
- Listen to one bite, then a whole swarm: pleasant or noisy?
- The mews: cute or fake? (If fake, the fallback in the audio bible 4.3 is one flag.)
- Does the music build as the picture disappears?
- Win and fail: joyful, and gentle?

---

## Milestone 3 — Content and menus

**Goal:** the complete game from a fresh install to level 500.

**Scope**

- All 500 levels in 25 chapters, the five sets taking turns, their music, chapter-opening camera moves.
- Title, world shelf (level medallions with picture thumbnails, stars, locks), win card, fail card, pause card,
  settings sheet, album.
- The three boosters with earning (stars, Treat Jar), their introductions, the kindness rule.
- The wordless tutorial (GDD section 8).
- Saves (tech spec 4.3), comfort options (GDD section 14), Mama's hints.

**Acceptance**

1. An automated playthrough from an empty save wins all 500 levels through the UI layer (not just the controller),
   earns the expected stars and boosters, and the save file matches after a reload.
2. Every setting changes what it says; symbols are readable on a 24-column level screenshot; reduced motion removes
   camera moves and confetti.
3. A broken save string starts a fresh game without an error.
4. Every screen has a screenshot in `captures/m3/`; no text overflows; every button shows its pressed and focused
   state.
5. `npm test` covers stars, Treat Jar payouts, booster rules, save migration.

**Verify:** `npm test`; `npm run shots -- --set m3`.

**Owner reviews** (20 minutes)

- Play levels 1 to 5 without help: did you need words anywhere?
- Is the jump from world 1 to world 2 a nice moment?
- Use each booster once: clear what it did?
- Is any level boring or unfair? (Note the number; it is one value to change.)
- Try level 96: it has one winning order. Too cruel, or a worthy ending?
- Open the album: worth showing?

---

## Milestone 4 — Performance and Android packaging

**Goal:** steady 60 fps on the reference phone and an installable app.

**Scope**

- Tier detection, dynamic resolution, the frame-time governor (tech spec 6.4); budgets of tech spec 7 measured.
- Pause and resume (background, calls, screen off); audio suspend; no work while hidden.
- Capacitor Android project: portrait lock, immersive full screen, hardware back button (pause card, then leave),
  haptics plugin, app icon and splash from the lab's icon scene, debug-signed APK. JDK question in tech spec 9.2.
- Offline check, memory check, start-up time.

**Acceptance** (numbers logged to `docs/PROGRESS.md` with the device and build)

1. Reference phone: a 5-minute bot run of a 40x40 level (level 380) at MID: 90th percentile frame time at most 16.7 ms, 99th at most
   25 ms, the governor never drops below scale 0.7.
2. Low device at LOW: 90th percentile at most 20 ms. High device at HIGH: at most 16.7 ms at scale 1.0.
3. 30-minute bot soak: script memory grows by less than 10 MB; no context loss; no audio drift between stems.
4. 20 background and foreground cycles: resumes every time with sound and the same state.
5. Airplane mode: installs, starts and plays.
6. Cold start to title at most 2.5 s on the reference phone; APK at most 12 MB.

**Verify:** the debug panel's log export; `adb -s <serial>` runs following the shared-phone rules in `CLAUDE.md`.

**Owner reviews** (10 minutes, on the phone as an app)

- Does it start quickly and stay smooth, also with many kittens?
- Does the phone get hot or the battery drop fast?
- Take a call or switch apps mid-level: is everything as you left it?
- Vibration: pleasant or too much?

---

## Milestone 5 — Polish

**Goal:** version 1.0.

**Scope**

- Every row of the juice checklist done and checked.
- Balance pass from the owner's notes (change `target`, rerun `npm run levels`).
- Album petting, photo view (UI hidden, slow orbit).
- Accessibility pass: touch targets at least 12 mm, contrast of every text at least 4.5:1, symbols mode, reduced
  motion, both palettes on one level of every chapter.
- Final mix on the phone's speaker and on headphones.
- Edge cases: notches and punch holes, very tall and very short screens, font scaling, interrupted saves.
- Only if the owner asks: public repository, Netlify web build, in-app updater.

**Acceptance**

1. Juice checklist: every row ticked with a screenshot or a note.
2. No level's measured band differs from its target band; `npm test` green.
3. Layout screenshots at 1080x2400, 1080x1920, 1264x2780 and 1200x1920 show nothing cut or overlapping.
4. A full playthrough by the owner without a blocking bug.

**Owner reviews:** play it through. Anything that is not adorable, satisfying, pretty or fair gets written down.

---

## Rules for every milestone

- One agent, no subagents. PC runs muted and off screen. Shared phones: every `adb` command with `-s <serial>`, check
  the foreground app first, touch only this app's package.
- Ask the owner before anything that downloads, publishes, or changes system settings.
- Update `docs/PROGRESS.md` at the end of every work session: what is done, measured numbers, choices made for the
  owner, open questions.
- Never change `src/sim/rules.ts` behaviour without regenerating levels and saying so in `PROGRESS.md`.
- The last five levels must keep exactly one winning order (owner's wish). `npm test` proves it; do not relax it.
- Never rename an asset id. Tune a look or a sound only through the values the asset kit exposes; if an asset itself
  is wrong, write it down for a Fable revision pass instead of rebuilding it.
