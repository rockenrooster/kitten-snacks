# KITTEN SNACKS — Technical Spec

## 1. Stack (one choice)

| Layer | Choice | Version checked 2026-11-26 |
|---|---|---|
| Language | TypeScript, strict, ES modules | 7.0 |
| Build and dev server | Vite | 8.4 |
| 3D | three.js on WebGL2, custom shaders | 0.187 |
| UI | plain DOM + CSS over the canvas, inline SVG icons | - |
| Audio | Web Audio API playing baked OGG files | - |
| Tests | `node --test` (Node 24 runs `.ts` directly) | Node 24.13 |
| Android | Capacitor + its Haptics and App plugins | 8.6 (see 9.2) |

Runtime dependencies: `three` only (plus Capacitor in the APK). No UI framework, no physics, no state library.

Rejected, one line each:

- **The house C++/SDL engine** (RAVEFORM, GLOWTIDE, PAPERMARCH, LIGHTWELL): proven on these phones, but the brief asks
  for a browser-first loop and a gallery an AI can screenshot and iterate on; three.js gives that with far less code.
- **Unity / Godot**: editor-driven, binary scenes; a poor fit for an engineer that works only in text.
- **WebGPU**: not dependable in Android WebView yet; WebGL2 is everywhere.
- **React / Vue / Svelte**: five small screens; plain DOM is less code and has no runtime.
- **2D sprites (PixiJS)**: cannot produce the lit 3D diorama the owner asked for.
- **Babylon.js / PlayCanvas**: capable; three.js has the smallest surface for fully custom shaders.
- **Skinned skeletons (glTF)**: too heavy for hundreds of instances; per-part poses from a texture cost 6 texel reads
  per vertex.
- **A service worker**: the APK bundles everything; add one only if a web build is published.

## 2. Architecture

```
            taps                     bites                 beats
 input ──────────► controller ──────────────► director ──────────────► stage (three.js, asset kit)
                   │  owns the rules State,   │  turns bites into      ├─► audio engine
                   │  history, save           │  timed beats; clock,   ├─► haptics
                   ▼                          │  2x, kitten pace       └─► HUD (DOM)
              src/sim (rules, solver)         ▼
                                         juice table (event -> effect ids)
```

Hard rules:

- `src/sim` imports nothing outside itself. It is the only place that decides what happens.
- `src/assets` imports three.js and nothing from `src/game`. It decides how things look and sound.
- `src/game` imports both. It decides when.
- The stage never asks the rules anything during a frame. It only plays beats. A level can be played to the end with
  no stage at all (that is what the tests and the tools do).

## 3. Folder layout

```
Crumbkins/
  CLAUDE.md                notes for AI sessions: commands, owner's rules, conventions
  README.md                what it is and how to run it, for the owner
  index.html               the game
  lab.html                 the asset lab (gallery)
  docs/                    this plan, PROGRESS.md, LEVEL_REPORT.md, img/
  src/
    sim/                   rules.ts solver.ts generator.ts rng.ts
    assets/
      registry.ts          stable ids -> factories and data (section 5)
      palette.ts           12 flavour colours, coats, symbols, interface colours
      levels/              pictures.ts (authored), levels.json (generated)
      art/                 layout.ts lighting.ts look.ts blocks.ts critters.ts kittenClips.ts props.ts ground.ts
                           sets.ts vfx.ts glyphs.ts
      audio/               manifest.ts (generated: ids, files, buses, loudness; files are in public/audio)
      ui/                  theme.css icons.ts
    game/                  (engineer) main.ts controller.ts director.ts juice.ts stage/ audio/ ui/ save.ts tuning.ts tier.ts
    lab/                   main.ts and one module per tab: beauty kitten food fx sets sound ui levels
  tools/
    levelgen.ts            pictures -> levels.json, report, contact sheet
    audio/                 synth.ts (DSP toolkit), voices.ts sfx.ts music.ts (recipes), bake.ts -> public/audio/*.ogg + manifest
    shots.mjs              (engineer) scripted screenshots
  public/audio/            baked sound files
  tests/                   *.test.ts
  android/                 (engineer, milestone 4) Capacitor project
```

## 4. Data formats

### 4.1 Level

`src/assets/levels/levels.json`, described in the level pipeline document, section 7.

### 4.2 Bite list (rules -> director)

```ts
interface Bite { slot: number; color: number; x: number; y: number; cause: number; last: boolean; magic?: true }
```

### 4.3 Save (`localStorage["crumbkins.save.v1"]`)

```json
{
  "v": 1,
  "levels": { "L001": { "stars": 3, "peak": 1, "clears": 2 } },
  "next": "L004",
  "boosters": { "rewind": 2, "cushion": 0, "whistle": 1 },
  "jar": 4,
  "fails": { "L007": 2 },
  "flags": { "tutPeek": true },
  "settings": { "music": 0.7, "sfx": 0.8, "haptics": true, "symbols": false, "cvdPalette": false,
                "reducedMotion": null, "hints": false, "keep2x": false, "tier": "auto" },
  "perf": { "tier": "mid", "scale": 0.8 }
}
```

Unknown fields are kept, missing fields get defaults, a parse error falls back to `.bak`, then to a fresh save.

### 4.4 Audio manifest

`src/assets/audio/manifest.ts`, generated by `tools/audio/bake.ts`:

```ts
SOUNDS: { id: 'sfx.eat.frosting', files: ['sfx_eat_frosting_0.ogg', ...], bus: 'sfx', poly: 3, gapMs: 35,
          seconds: 0.11, peakDb: -9, loudDb: -24, centroidHz: 1100 }
        // `root` (a MIDI note) marks a pitched sound: it follows the world's key and the streak scale; `loop` marks loops
MUSIC:  { id: 'music.w1', world: 1, key: 'C', bpm: 84, bars: 16, seconds: 45.714, shift: 0,
          stems: { bed: 'w1_bed.ogg', lead: 'w1_lead.ogg', counter: 'w1_counter.ogg', sparkle: 'w1_sparkle.ogg' } }
STREAK_SCALE: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]
```

Loudness is baked into the files: play each at gain 1 on its bus. Pitch a `root` sound with
`playbackRate = 2 ** ((shift + step) / 12)`.

## 5. Asset registry

`src/assets/registry.ts` exports `ASSETS`, a map from a **stable string id** to a factory or a data table. Ids are never
renamed. The game takes assets from this map and never imports an asset module directly, so any asset can be replaced
by a hand-made or licensed one by changing one entry (or, for sound, by overwriting an OGG file).

| Id | What you get |
|---|---|
| `sys.look` | `(renderer, tier) => Look`: `render(scene, camera, time)`, `setSize`, `setWorld(rig)`, `addCaster`, `overlay`, `fx` switches, `uniforms`, `defines` |
| `sys.blocks` | `(look) => BlockField`: `setPicture`, `pop`, `restore`, `wobble`, `claim`, `setSymbols`, `shimmer`, `has`, `occupancy`, `update` |
| `sys.kittens.bean`, `sys.kittens.hero`, `sys.mama` | `(look, capacity) => Critters`: `count`, `set(i, state)`, `commit()`, `clips` |
| `sys.baskets`, `sys.cushions` | `set(i, ...)`, `count`, `commit()`, `setWorld` |
| `sys.badges` | `begin()`, `basket(...)`, `waiting(...)`, `glyph(...)`, `end()`; add its mesh to `look.overlay` |
| `sys.ground` | `setWorld`, `setPicture(w, h, cell, occupancy)`, `setTray(slots)`, `setLanes(lanes)` |
| `sys.vfx` | `emit(id, position, options)`, `ambient(world, time)`, `update(time)` |
| `set.world` | `(look, world) => { object3d, update }` |
| `pal.*`, `rig.worlds`, `layout`, `clip.*`, `tex.glyphs`, `font.digits`, `icon.*`, `level.*`, `audio.*` | data |

Every system has `object3d` and `dispose()`. `listAssets()` returns every id (systems, 28 clips, 18 effects, 52 sounds,
5 music loops, 25 icons, 500 levels). The lab's beauty shot (`src/lab/beauty.ts`) is a complete worked example of
staging a level with these systems: read it before building the game's stage.

There are no placeholder assets: the real ones were finished first. A graybox can use plain three.js boxes, or the kit
on the LOW tier.

## 6. Rendering

Fixed camera, one directional key light, everything else approximated. The whole look pipeline is one module of the
asset kit: `createLook(renderer, tier)` in `src/assets/art/look.ts`, with `render(scene, camera)`, `setSize`, `setTier`
and `setWorld(grade)`.

### 6.1 Frame, per tier

| Step | LOW | MID | HIGH |
|---|---|---|---|
| Shadow map | none: blob shadows and analytic contact shade | 1024, 4-tap hardware PCF | 2048, 9-tap rotated PCF |
| Main pass target | the canvas | RGBA16F (RGBA8 if float targets are missing), 2x MSAA | RGBA16F, 4x MSAA |
| Block mesh | rounded box, 90 triangles | rounded box, 90 | rounded box, 250 (90 when the picture has more than 800 blocks) |
| Kitten mesh | bean, 216 triangles | bean 442, hero 2 372 for close-ups | same, plus fur shells: 12 on hero kittens, 16 on Mama |
| Ambient occlusion | per-block neighbour mask (in the block shader) | same | same, plus contact shadows under kittens in the shadow map |
| Reflections | analytic: sky gradient and a window highlight (no texture) | same | same |
| Blur chain | none | scene to 1/2 and 1/4 (dual filter), bright pass at 1/4, bloom down to 1/16 and back | same, bloom down to 1/32 |
| Tilt-shift | none | mix of sharp, 1/2 and 1/4 images by screen height (the camera is fixed, so focus is a function of y) | same, wider blur |
| Composite | in each material: tone curve, grade, vignette | one pass: tilt-shift mix, bloom, tone curve, grade, vignette, dither | same, plus fine grain |
| Passes after the main pass | 0 | 8 | 10 |

LOW is one forward pass straight to the screen. Its charm comes from the materials, the animation, the blob shadows and
the colour grade, all of which survive.

### 6.2 Instancing

- **Blocks**: one instanced mesh for the whole picture (the food material is a per-instance attribute). Per instance:
  cell position and size, colour, material, neighbour mask (8 bits), variation seed, pop / wobble / drop-in start times.
- **Kittens**: one `InstancedMesh` for the bean mesh (capacity 320), one for the hero mesh (capacity 16). Per instance:
  position and yaw, scale, colour id, two clip rows and a blend factor, belly fullness, eye state, seed. Poses come from
  one float **pose texture**: 28 texels a row (9 parts x a 3x4 matrix, plus the face), one row per frame of every clip,
  baked from code at start-up. Fur shells are 12 or 16 extra draws of the hero mesh.
- **Baskets, cushions, badges (numbers and symbols), blob shadows, particles**: one instanced mesh each.
- Worst case: about 75 draw calls on HIGH including the shells and the post passes; about 25 on LOW.

### 6.3 Pools

Kitten instance slots, particles (a ring buffer written once at spawn; motion is computed in the vertex shader), beat
objects, audio voice gains, DOM cards. No allocation per frame in any `update`.

### 6.4 Quality tiers and dynamic resolution (`src/game/tier.ts`)

- **First start**: read the GPU name (`WEBGL_debug_renderer_info`): Adreno 7xx/8xx, Mali-G7xx, Immortalis -> HIGH;
  Adreno 61x-66x, Mali-G5x/G6x -> MID; anything else or unknown -> MID; PowerVR, Adreno 5xx and older, Mali-G3x/T -> LOW.
  Then render the title diorama for 90 frames: average frame time above 15 ms steps one tier down.
- **While playing**: over the last 120 frames, if the 90th percentile frame time is above 18.5 ms, lower the render
  scale by 0.1 (not more often than once a second). At the tier's floor (HIGH 0.70, MID 0.60, LOW 0.50) drop one tier
  instead (at most once per 10 s). If the 90th percentile stays below 13 ms for 10 s, raise the scale by 0.05. The tier
  itself is only raised when a level loads.
- Drawing buffer = CSS size x min(devicePixelRatio, cap) x scale; cap: HIGH 2.5, MID 2.0, LOW 1.5.
- The settled tier and scale are stored in the save. Settings offers Auto / Low / Medium / High.

## 7. Performance budget (worst case: a 40x40 picture of 1 596 blocks, for example level 380, 1080x2400 screen)

| | LOW | MID | HIGH |
|---|---|---|---|
| Reference device | Galaxy Tab A11+ | **Motorola One 5G Ace (Adreno 619)** | OnePlus 12R, Galaxy S25 Ultra |
| Frame rate | 60 | 60 | 60 |
| Internal resolution range | 540x1200 - 810x1800 | 648x1440 - 864x1920 | 756x1680 - 1080x2400 |
| Draw calls | 25 | 45 | 75 |
| Triangles (the largest picture alone is 1 596 x 90 = 144 000) | 200 000 | 280 000 | 500 000 |
| Particles alive | 320 | 768 | 1 536 |
| GPU time | 9 ms | 11 ms | 12 ms |
| Script time | 3 ms | 3 ms | 3 ms |
| Textures and render targets | 16 MB | 48 MB | 110 MB |
| Start to title | 2.5 s | 2.0 s | 1.5 s |
| Level load | 0.4 s | 0.3 s | 0.3 s |

Download size of the APK: under 15 MB (the art is code: about 0.3 MB of script with three.js and 0.3 MB of level data, both compressed; audio is 5.6 MB).

## 8. Runtime behaviour

- **Loop**: `requestAnimationFrame`; the director's clock advances by the frame time, clamped to 100 ms.
- **Background**: on `visibilitychange` (and Capacitor `pause`), stop the loop, `audioContext.suspend()`, save. Resume
  restores both. Nothing in the rules depends on time, so nothing can go wrong while paused.
- **Offline**: no network request is ever made. Fonts are the system's; digits and icons are drawn by code.
- **Audio unlock**: the first tap on the title starts the audio context.
- **Orientation**: portrait only; safe-area insets respected by the HUD; the diorama fills the whole screen.

## 9. Building and running

### 9.1 For the owner (plain steps)

- **On the PC**: double-click `run.cmd` (the engineer adds it in milestone 1; until then: `npm run dev` in this folder). It starts the game and prints two
  addresses. Open the one that starts with `http://192.168.` in Chrome on the phone (phone and PC on the same network).
- **On the phone as an app** (from milestone 4): the engineer installs the APK over the cable or Wi-Fi debugging; the
  icon "Kitten Snacks" appears like any other app.
- **The asset lab**: the same address with `/lab.html` at the end.

### 9.2 For the engineer

| Task | Command |
|---|---|
| Install packages (needs the owner's yes once: it downloads three, vite, typescript, @types/three) | `npm install` |
| Dev server on port 8094, reachable from the phone | `npm run dev` (`vite --host --port 8094`) |
| Tests (rules, solver, level gates; later save and director) | `npm test` |
| Type check | `npm run typecheck` |
| Regenerate levels | `npm run levels` |
| Bake audio | `npm run audio` |
| Production build to `dist/` | `npm run build` |
| Scripted screenshots | `npm run shots` |
| Android debug APK | `npx cap sync android` then `android\gradlew.bat assembleDebug` |

Ports already used by the other games on this PC: 8080, 8091, 8092, 8093. This game uses **8094**. When giving the owner
an address, give the PC's LAN address (the `http://192.168...` one), never `localhost`. If the phone
cannot reach the port, use `adb -s <serial> reverse tcp:8094 tcp:8094` and `http://localhost:8094` on the phone instead
of changing the firewall; a firewall rule needs the owner's yes.

Capacitor: use the newest major whose Android project builds with the JDK on this PC. Installed: JDK 17
(`C:\Program Files\Eclipse Adoptium\jdk-17.0.21.9-hotspot`), JRE 21 only. Capacitor 8 may need JDK 21: if it does, ask
the owner before downloading one, or fall back to Capacitor 6 (JDK 17). App id `dev.crumbkins.game` (`.dev` suffix for
debug builds so both can be installed). Android SDK: `%LOCALAPPDATA%\Android\Sdk` (platforms 35 to 37).

## 10. Checking the work without eyes or ears

| Loop | What | Where |
|---|---|---|
| Unit tests | rules, generator, solver, level gates and golden hashes, save round-trip, director invariants (no bite before its cause, every bite played, a settle never longer than 3.5 s at 1x) | `tests/`, `npm test` |
| Asset lab | kitten turntable, animation viewer, material swatches, effects sandbox, sets, soundboard, UI kit, beauty shot | `lab.html` |
| Scripted screenshots | the game is put into fixed key moments by URL (`?shot=<name>&tier=<t>&seed=1`), headless Chrome saves a PNG, the engineer reads the PNG and compares it with the art bible and with the lab's beauty shot | `tools/shots.mjs`, `captures/` |
| Sound numbers | every baked sound has peak, loudness and spectral centroid in the manifest; spectrogram PNGs for the kitten voices | `tools/audio/bake.ts`, `captures/audio/` |
| Debug panel (`?debug=1`) | frame time (median and 90th percentile), draw calls, triangles, tier and scale, level jump, auto-solve, "solve from here", state hash, give boosters, reset save, time scale, 320-kitten stress test, toggles for each post effect | `src/game/ui/debug.ts` |
| Device runs | frame-time log over 60 s per tier on the reference phone | milestone 4 |

Key moments for the screenshots: title; level start; swarm eating (mid level); tray at 4 of 5 with the warning; fail
card; win cuddle pile; world shelf; album; each world's diorama; colour-blind symbols; the swarm moment on LOW.

PC runs are silent: headless Chrome is started with `--mute-audio`; the lab never plays a sound without a click.

## 11. Conventions

- `src/sim` and `tools`: only TypeScript syntax that can be stripped (no enums, namespaces or parameter properties), and
  imports written with the `.ts` extension, so Node runs them without a build step.
- No `Math.random`, `Date.now` or `performance.now` in `src/sim`. The view's randomness comes from a seeded generator
  per level, so screenshots repeat.
- Every tunable number of the game lives in `src/game/tuning.ts`; every look number in the asset kit.
- Shaders: GLSL ES 3.00, `precision highp float` in vertex, `mediump` where safe in fragment; no loops with
  non-constant bounds; no arrays indexed by a variable in fragment shaders (a known Adreno trap).
- Commit at working checkpoints. Local git only until the owner asks for a remote.
