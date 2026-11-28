# Kitten Snacks

A relaxing puzzle about feeding baby kittens. Each level is a pixel-art food picture made of little blocks. Tap a
basket: its kittens tumble out and eat every block of their colour they can reach. There are only a few cushions for
baskets that have to wait, so the order of your taps matters. 500 levels in 25 chapters across five worlds, with pictures that grow from
7x7 to 40x40 blocks.

And the **Playroom**: no goal, just kittens. Up to 300 of them on the table; drop the game's pixel snacks and watch
the whole room swarm and nibble them down, roll a ball of yarn, wave a sparkle wand, pet them (they purr and line up
for more), pick one up, and put everyone down for a nap in one big cuddle pile.

**State: finished and playing** (2026-11-28): the game, its 500 levels, the Playroom, the web app on GitHub Pages and
the Android app with its own updater (`docs/RELEASE_PIPELINE.md`). The *asset lab* (`/lab.html`) still shows every
kitten, food, world, effect, button and sound on its own.

## Look at it

1. Open a terminal in this folder and run:

   ```powershell
   npm run dev
   ```

2. On this PC open `http://localhost:8094/lab.html` in Chrome.
3. On the phone (same network as the PC) open `http://<the PC's address>:8094/lab.html`. If the page does not load, the
   Windows firewall is blocking port 8094; ask Claude to set it up.

In the lab, the tabs along the top switch between: the **Beauty shot** (what a level will look like), **Kittens**,
**Food**, **Effects**, **Worlds**, **Sound** (tap a button to hear a sound; nothing plays by itself), **Interface**
and **Levels** (all 500 pictures; tap one to see it staged).

**Anywhere, in a browser:** https://rockenrooster.github.io/kitten-snacks/ (on a phone the game goes full screen on the
first touch; on an iPhone, Share, then Add to Home Screen).

**On the phone in Chrome from this PC:** double-click `run.cmd` on the PC, then open the
`http://192.168...:8094/` address it prints on the phone (phone on the PC's hotspot). Tap Play: the game goes full
screen. In Chrome's menu, "Add to Home screen" gives it an icon that opens full screen.

**On an Android phone, from GitHub:** download
https://github.com/rockenrooster/kitten-snacks/releases/latest/download/kitten-snacks.apk on the phone and open it (once
the first signed release is out: `docs/RELEASE_PIPELINE.md`). It updates itself: when a newer build is out, the title
shows a gold button.

**On the phone as a test build:** double-click `build-apk.cmd` (about a minute); it makes `apk\kitten-snacks-debug.apk`.
Copy that file to the phone and open it to install (allow "install unknown apps" for your file manager once), or ask
Claude to install it over the cable. The app is called Kitten Snacks; it works without internet. `low`, `mid`, `high` change the graphics quality and
`W1` to `W5` the world.

## Build the game

Open `docs/11_KICKOFF_PROMPT.md`, copy everything below the line, and paste it into a new Claude Opus 5.5 session
started in this folder.

## Where things are

| Folder | What |
|---|---|
| `docs/` | the plan (start with `01_VISION.md`), `PROGRESS.md` (what exists), `LEVEL_REPORT.md` (all 500 levels), `img/` (pictures) |
| `src/sim/` | the rules of the game, the level generator, the solver |
| `src/assets/` | all art (as code), the level pictures, the sound list |
| `public/audio/` | the sound files |
| `src/lab/`, `lab.html` | the asset lab |
| `tools/` | the level tool and the sound synthesiser |
