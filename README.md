<h1 align="center">Kitten Snacks</h1>

<p align="center">
  <b>Baskets of tiny kittens eat pixel-art food.</b><br>
  A relaxing colour-sort puzzle with 500 levels, in the browser and on Android.
</p>

<p align="center">
  <a href="https://rockenrooster.github.io/kitten-snacks/"><img src="https://img.shields.io/badge/Play-in%20your%20browser-f28cb1?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Play in your browser" height="40"></a>
  &nbsp;
  <a href="https://github.com/rockenrooster/kitten-snacks/releases/latest/download/kitten-snacks.apk"><img src="https://img.shields.io/badge/Download-Android%20APK-6cc070?style=for-the-badge&logo=android&logoColor=white" alt="Download the Android APK" height="40"></a>
</p>

<p align="center">
  <a href="https://github.com/rockenrooster/kitten-snacks/releases/latest"><img src="https://img.shields.io/github/v/release/rockenrooster/kitten-snacks?label=latest%20build&color=f28cb1" alt="Latest build"></a>
</p>

<p align="center">
  <img src="docs/img/level-81.jpg" width="30%" alt="Level 81: a candy cane made of blocks, with baskets of kittens waiting below">
  <img src="docs/img/level-500.jpg" width="30%" alt="Level 500, the finale: a layered cake made of colourful blocks">
  <img src="docs/img/kittens_fur.jpg" width="30%" alt="Six fluffy kittens in different colours looking up">
</p>

## How to play

Each level is a pixel-art food picture made of little blocks. **Tap a basket**: its kittens tumble out and eat every
block of their colour they can reach. There are only a few cushions for baskets that have to wait, so the order of
your taps matters.

500 levels in 25 chapters across five worlds, with pictures that grow from 7x7 to 40x40 blocks, plus sixty daily
treats.

And the **Playroom**: no goal, just kittens. Up to 300 of them on the table; drop the game's pixel snacks and watch the
whole room swarm and nibble them down, roll a ball of yarn, wave a sparkle wand, pet them (they purr and line up for
more), pick one up, and put everyone down for a nap in one big cuddle pile.

Every treat you earn brings the next **friend** closer: thirty special kittens, each with a coat, a name and ways of its
own, knock at the Playroom's door one after another, the last one after level 500.

## Get it

- **In a browser:** https://rockenrooster.github.io/kitten-snacks/ (on a phone the game goes full screen on the first
  touch; on an iPhone, Share, then Add to Home Screen).
- **On Android:** download
  [kitten-snacks.apk](https://github.com/rockenrooster/kitten-snacks/releases/latest/download/kitten-snacks.apk) on the
  phone and open it (Android asks once to allow installs from your browser). It works without internet and updates
  itself: when a newer build is out, the title shows a gold button.

**State: finished and playing** (2026-11-28): the game, its 500 levels, the Playroom, the web app on GitHub Pages and
the Android app with its own updater (`docs/RELEASE_PIPELINE.md`).

<details>
<summary><b>Working on the game</b></summary>

### The asset lab

1. Open a terminal in this folder and run `npm run dev`.
2. On this PC open `http://localhost:8094/lab.html` in Chrome.
3. On the phone (same network as the PC) open `http://<the PC's address>:8094/lab.html`. If the page does not load, the
   Windows firewall is blocking port 8094.

In the lab, the tabs along the top switch between: the **Beauty shot** (what a level will look like), **Kittens**,
**Food**, **Effects**, **Worlds**, **Sound** (tap a button to hear a sound; nothing plays by itself), **Interface**
and **Levels** (all 500 pictures; tap one to see it staged).

### On a phone from this PC

- **In Chrome:** double-click `run.cmd` on the PC, then open the `http://192.168...:8094/` address it prints on the phone
  (phone on the PC's hotspot). Tap Play: the game goes full screen. In Chrome's menu, "Add to Home screen" gives it an
  icon that opens full screen.
- **As a test build:** double-click `build-apk.cmd` (about a minute); it makes `apk\kitten-snacks-debug.apk`. Copy that
  file to the phone and open it to install (allow "install unknown apps" for your file manager once). `low`, `mid`,
  `high` change the graphics quality and `W1` to `W5` the world.

### Build the game

Open `docs/11_KICKOFF_PROMPT.md`, copy everything below the line, and paste it into a new Claude session started in
this folder. `CLAUDE.md` lists every command (tests, level tools, the publish script).

### Where things are

| Folder | What |
|---|---|
| `docs/` | the plan (start with `01_VISION.md`), `PROGRESS.md` (what exists), `LEVEL_REPORT.md` (all 500 levels), `img/` (pictures) |
| `src/sim/` | the rules of the game, the level generator, the solver |
| `src/assets/` | all art (as code), the level pictures, the sound list |
| `public/audio/` | the sound files |
| `src/lab/`, `lab.html` | the asset lab |
| `tools/` | the level tool and the sound synthesiser |

</details>
