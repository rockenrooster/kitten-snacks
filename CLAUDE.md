# KITTEN SNACKS — notes for Claude sessions

The game is called **Kitten Snacks** (owner, 2026-11-27; the working title was Crumbkins). On purpose, the old name
stays in ids: the app id `dev.crumbkins.game`, the save key `crumbkins.save.v1`, the Java package and this folder
(`Android_Games\Crumbkins`), so installed apps and saved progress carry over.

Read `docs/PROGRESS.md` first (what exists, as built, and the open questions), then the numbered documents in `docs/`
by need: `02` rules and design, `05` tech, `07` milestones, `03` art, `04` audio, `06` levels, `09` juice, `10` risks.
`docs/11_KICKOFF_PROMPT.md` is the engineer's briefing.

## Roles

- **Fable 5.2**: plan and all assets (`docs/`, `src/sim`, `src/assets`, `tools/audio`, `tools/levelgen.ts`,
  `public/audio`, the lab). By the owner's rule this work is done first, completely.
- **Opus 5.5**: the game (`src/game`, `index.html`, `tools/shots.mjs`, `android/`), five milestones.
- **Owner**: plays builds on an Android phone, not a professional developer: plain steps, short replies.

## Commands (repository root)

| Task | Command |
|---|---|
| Tests: rules, generator, solver, level gates | `npm test` |
| Dev server, port 8094, all interfaces | `npm run dev` |
| The finished web app on port 8094 (what `run.cmd` starts; the owner plays this) | `npm run serve` |
| The game / the asset lab | `http://<PC LAN address>:8094/` and `/lab.html` |
| Regenerate levels (`--only L137`, `--all`, `--check`; `--all` takes about 19 minutes on 4 workers) | `npm run levels` |
| The sixty daily treats (`campaign.ts buildDaily` into `daily.json` and `docs/img/daily_sheet.png`, about 70 s) | `node tools/levelgen.ts --daily --all` |
| Bake audio into `public/audio` (needs ffmpeg, which is installed; about 35 s) | `npm run audio` |
| Type check | `npm run typecheck` |
| Production build | `npm run build` |
| Publish to GitHub Pages (commit on master first) | `node tools/publish.mjs "what changed"` |
| Scripted screenshots and checks (dev server running): `--set m1`, `m2`, `m3`, `layout --size 360x640@3`, `playthrough`, `stress`, `crowd` (frames where two kittens overlap), `kittens` | `npm run shots -- --set m1` |
| Android debug APK into `apk\kitten-snacks-debug.apk` (JDK 17, Capacitor 6) | `build-apk.cmd` |
| The GitHub release APK (every publish builds one; a release only once the key's secrets are set) and the in-app updater: `docs/RELEASE_PIPELINE.md`. Newest build: `https://github.com/rockenrooster/kitten-snacks/releases/latest/download/kitten-snacks.apk` | `gh release download -R rockenrooster/kitten-snacks -p kitten-snacks.apk` |
| The release key (once; the owner runs it: keytool asks for the password) | `pwsh -File tools\release-key.ps1` |
| Kittens drawn without a phone or a browser: clips over time, clips one after another, the friends' coats; the friends' portraits (`public/img/friends.webp`, needs ffmpeg) | `node tools/kitten_sheet.ts clips purr,yawn 8 out.png`, `blend`, `friends`, `portraits` |
| The game measured on a phone (the debug app open in front, `ANDROID_SERIAL` names the phone; nothing is saved): frames a second by scene (tier low, mid or high), or 30 minutes of play for heat and memory | `node tools/phone_probe.mjs fps low title,l8,l380,room60`, `node tools/phone_probe.mjs soak 30` |
| Playback lengths over every stored solution (moves, whole levels) | `node tools/settles.ts` |
| How often two kittens stand in one spot (planning level; the stage also nudges them apart) | `node tools/crowd_probe.ts [nth level] [tap gap]` |
| The Playroom headless at the game's size: how long each tray snack takes, the last pieces, stuck kittens | `node tools/room_probe.ts [kittens] [seconds] [seeds]` |
| The Playroom through a scripted session: clip changes that would pop, turns, jumps and drops in one frame | `node tools/anim_probe.ts [kittens] [seeds]` |
| The same session's collisions: kittens squished or head-on a frame, in food, in a rim (`ROOM=<playroom.ts>` for another version, `DETAIL=<stretch>` for the acts that meet) | `node tools/overlap_probe.ts [kittens] [seeds]` |
| The stage played headless: bonks per level (at least 3), kittens that vanish or jump, eaten blocks back after a graphics change; extras `speed=2`, `cushion=8`, `whistle=10`, `rebuild=12` (director seconds), `win=1` (the win followed for 7.5 s), `overlaps=1` (kittens squished and head-on a frame, in play and per part of the win, bowl kittens on their way and kittens in a bowl too) and `daily=1` (the sixty daily treats instead, first = 1 is 10001); `TIER=mid` or `high` in the environment for the game's full crowd at the win (up to 300; LOW 120) | `node --import ./tools/headless.mjs tools/bonk_probe.ts [nth level] [tap gap] [first level] [extras]` |
| Serve the last build without rebuilding (launch entry `crumbkins-built`); a second dev server for checks while the owner plays: launch entry `crumbkins-check` (port 8097, `--base http://localhost:8097/` for shots) | `npm run preview` |

Node 24 runs the `.ts` files in `src/sim`, `tools` and `tests` directly: keep them to strippable syntax and write
imports with the `.ts` extension.

## Owner's rules

- **No subagents and no Fable** (owner, 2026-11-28: "remember no subagents or fable now"). The session does all the
  work itself, creative and asset work included, at the detail Fable gave (specs go in `docs/09_JUICE_CHECKLIST.md`
  as before). This replaces the 2026-11-27 rule that one Fable agent had the say on anything creative or asset.
- **PC runs are silent and off screen.** Headless Chrome with `--mute-audio`; the lab never plays sound without a
  click. Phones keep their sound.
- **Testing on the PC** (owner, 2026-11-28): when the owner's 12R is not available, test the APK on the PC's Android
  emulator yourself (AVD Papermarch_API35, gone from this PC by 2026-12-22, `-no-window -no-audio -gpu host -read-only`: the Radeon draws, the game picks
  the mid tier); the WebView can be driven through its debugger (`adb forward` to `webview_devtools_remote_<pid>`,
  `window.__game`). Never Chrome or web builds on the PC (they have crashed it). Test the 12R only when the owner says so.
- **Shared phones.** Other sessions use the same devices (serials in the owner's notes, not in this public repository):
  a Motorola One 5G Ace (the 60 fps reference), a OnePlus 12R, a Galaxy Tab A11+, a Galaxy S25 Ultra (pass `--user 0`
  to `pm` and `adb install` there). Always `adb -s <serial>`; never `adb kill-server`, reboot, `logcat -c`, or change settings; check the
  foreground app before taking the screen; touch only `dev.crumbkins.game` (and `.dev`). Pairing codes are the owner's
  to type.
- **Ask first** for anything that downloads (including `npm install` of a new package and a JDK), publishes, pushes,
  or changes system settings. Remote (owner, 2026-11-27: "publish to github pages"): the public repository
  `rockenrooster/kitten-snacks`; `node tools/publish.mjs` publishes master (its own one-commit-per-publish history, a
  check for personal details first) and GitHub builds the web app at https://rockenrooster.github.io/kitten-snacks/.
  Never push master itself: its old commits hold phone serials and paths. The APK and the web app go out together
  (owner, 2026-11-27: "apk and github pages should always be pushed together"): a new APK for the owner's phone is
  published to Pages at the same time, without asking again.
- **Addresses for the owner**: the PC's LAN address (the `http://192.168...` one `run.cmd` prints), never `localhost`. Ports
  8080, 8091, 8092, 8093 belong to the other games; this one is 8094.
- **An original game**: no other game's name, characters, pictures, interface or sound; no branded foods.
- Never edit or build inside the sibling game folders (`..\Raveform`, `..\Glowtide`, `..\Papermarch`, `..\Lightwell`);
  reading them for working patterns is fine.

## Conventions

- `src/sim` imports nothing outside itself and uses no clock and no `Math.random`. `src/assets` imports three.js and
  never `src/game`. `src/game` imports both.
- Asset ids (`src/assets/registry.ts`) are never renamed. `src/lab/beauty.ts` shows how to stage a level with the kit.
- 500 levels in 25 chapters (five worlds taking turns), plus 60 daily treats (`daily.json`, numbers 10001..), built by `src/assets/levels/campaign.ts` from the 140 hand-drawn
  pictures in `pictures.ts` (100) and `pictures_more.ts` (40, shown from chapter 6 on); the game reads only `levels.json` and `daily.json`. The last five must keep exactly one winning order
  (`unique: true`; `npm test` proves it).
- A change in the behaviour of `src/sim/rules.ts` needs `npm run levels -- --all` and a note in `docs/PROGRESS.md`.
- Kittens change clips through `src/game/pose.ts` (or the crowd's own fades in `stage.ts`), never by a cut: it joins one
  way to be with another (`kittenClips.ts transitionClip`). Every clip asked for must exist (`tests/clips.test.ts`).
- A change to the look of the table (`ground.ts`) or its light must hold painted and in full (`docs/05` section 6.5).
- Shaders: GLSL ES 3.00; no variable-indexed arrays in fragment shaders; no loops with non-constant bounds.
- No allocation per frame in `update` paths.
- Scripts that edit files are written with the Write tool, not shell heredocs.
- Update `docs/PROGRESS.md` at the end of every work session.
