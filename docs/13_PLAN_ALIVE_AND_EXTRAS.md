# 13 — Mama alive, livelier scenes, and eight additions (plan)

Owner, 2026-11-28: "All good ideas yes make a detailed plan and implement. Also Mama needs a ton more polish and stuff
still looks really stiff and lifeless." The eight ideas: your kittens in the levels, picture collection rewards, a
cardboard box, favourite snacks, photo stickers and frames, a music box, a daily treat, chapter goals from Mama.

Done in five phases, each one tested (unit tests, the headless probes, the PC emulator) and published as its own
GitHub build, so the phone can follow along. No subagents, no Fable (owner's rule): the session draws, animates and
synthesises everything itself, at the level of detail of `09_JUICE_CHECKLIST.md`.

## Why Mama looks stiff (what was measured)

- She lies far back (LAYOUT.mama, z -11.6) and is drawn 2.5x: her head sways of 0.03 to 0.07 radians, ear flicks of
  0.06 s and a breathing of 5% are lost at that distance.
- Her body never moves (her heading changes by 0.12 at most) and she never changes posture.
- Something happens every 6 to 11 s (an ear flick, a tail swish, a glance, a yawn every 40 s): long, still stretches.
- She hardly answers the game: a perk at the start, a nod for a full basket, worry at a jam, nothing for bonks, a
  quiet player, a big moment, or a finger on her.

## Phase 1 — Mama alive, and life in the scene (done 2026-11-28, build 28; see PROGRESS.md "Mama alive")

0. **Her model** (owner, during the work: "Mamas model needs lots of work too"): reworked (a bread-loaf body with
   shoulders and a bib, a bigger head on a neck, bigger ears, a round muzzle, oval paws, one smooth tail), and moved
   right and nearer so the jar counter no longer covers her face.

1. **Readable motion.** Breathing, head sway and tail motion of the rest pose about twice as large; her body turns
   toward the action up to 0.35 radians and eases back; her instance breathes in size (about 1%).
2. **New things she does** (procedural clips, kittenClips.ts, in the style of the existing ones):
   - `groom`: lifts a front paw, licks it three times, wipes it over her ear and face twice, puts it down (3.4 s).
   - `slow_blink`: faces the camera, closes her eyes slowly and opens them (a cat kiss, 2.2 s).
   - `stretch`: reaches both front paws forward, lifts her head and chest, a wide yawn, settles back (2.6 s).
   - `head_tilt`: a curious tilt to one side, ears forward (1.5 s); the other side by mirror.
   - `tail_thump`: the tail lifts and thumps twice (1.3 s).
   - `sniff`: head forward and down, nose twitching (1.6 s).
   - `sneeze`: a scrunch, a sneeze that jolts her head, a shake (1.2 s), with the sneeze puff.
   - `doze`: a loop: head lowered on her paws, eyes closed, slow deep breaths (she nods off when nobody plays).
3. **An idle scheduler** instead of the one coin toss: something every 2.5 to 5 s, weighted, never the same twice in a
   row; looks at what moves (kittens running, the tapped lane) in between.
4. **A butterfly** (removed 2026-11-29, owner: "get rid of the bug that flies around randomly"; one, pastel, wings flapping by a vertex shader) flutters about the table on a smooth wandering
   path, rests on things (a basket rim, a block, the table), and now and then flies to Mama: her head follows it, it
   lands on her nose, her eyes go wide and cross, she sneezes and it flies off. Kittens in their bowls look up at it
   as it passes.
5. **Answers to the game:** a stretch as a level opens; a head tilt and a little chuckle (nod) at a head bonk; purring
   after three full baskets in a row; dozing off after 15 s without a tap (a Z now and then), waking with a perk at
   the next tap; a slow blink and a purr at the win; a tap on Mama: she purrs and slow-blinks (a heart).
6. **Kittens waiting in bowls:** more variety among the sleepers and sitters (one stretches, one yawns, one flicks an
   ear, one peeks over the rim at the board), changed one at a time with a cross-fade.

Check: the stage played headless (Mama's clip changes per minute, no pops), screenshots on the emulator of each new
clip, the butterfly's landing on her nose.

## Phase 2 — Your kittens in the levels (done 2026-11-28, build 29; see PROGRESS.md)

- The level's kittens come from the Playroom's pool of 300: a kitten of flavour c (basket colour) is the pool's kitten
  of the same colour picked by its basket and seat, so it wears what that kitten wears.
- A named kitten that jumps out of its bowl shows its name tag over it for a moment (fading).
- Kittens in the win's zoomies and heap keep their outfits.
- Check: a headless level run counting dressed kittens drawn; emulator shots.

## Phase 3 — Two Playroom toys (done 2026-11-28, build 30; see PROGRESS.md)

- **Cardboard box** (toy tray): like a basket, square, with open flaps; kittens hop in, sit with only their heads
  showing, peek over the edge, and now and then one pounces out at a kitten walking by. Saved with the room. Since
  2026-11-29 a kitten jumps in and out over the corner of its seat's quarter (the flaps lean out over the sides).
- **Music box** (toy tray): a small wooden box with a crank and a tiny figure on top. A tap winds it: a lullaby plays
  (baked, a music-box comb, about 14 s), the crank turns and the figure spins; kittens near it sway, some curl up and
  doze. A tap on it stops it. Since 2026-11-29 (owner: "I can't seem to get rid of the music box"): put down, it
  plays; a tap on it while it plays puts it away; a tap once it has run down winds it again.
- Check: tests in playroom.test.ts, emulator shots.

## Phase 4 — Favourite snacks, photo stickers and frames (done 2026-11-28, build 31; see PROGRESS.md)

- **Favourite snack** for each kitten of the pool (fixed by its place in the pool): the name card shows it with its
  picture; when a kitten eats its favourite, a happy dance (a hop and a spin) with hearts and a trill.
- **Decorate a photo** in the album: stickers (heart, paw, star, fish, bow, crown, flower, sparkle; tap to place, drag
  to move, tap again to remove) and frames (gingham, hearts, polaroid, snowflakes, candy stripes, gold); saved over
  the photo.

## Phase 5 — Collections, Mama's goals, the daily treat (done 2026-11-28, build 32; see PROGRESS.md)

- **Picture collection:** the album shows each world's 28 subjects (a silhouette until a level with it is finished);
  a full world gives a reward: its own basket and bowl in the Playroom (the world's colours) and three stickers.
- **Mama's chapter goals:** three small goals per chapter on the map (stars on some levels, a win without boosters,
  three stars on the chapter's last level, ...); each met gives a sticker and a jar bonus, and Mama purrs.
- **Daily treat:** sixty extra levels made by the level tool (remixes of the 140 subjects); the title shows today's,
  once a day it gives a sticker and a jar bonus; a streak count.

## Order and builds

Phase 1 first (the owner's emphasis), then 2 to 5. Each phase: code, `npm test`, the probes, the emulator, commit,
`node tools/publish.mjs`, the direct link to the build. Notes in `PROGRESS.md` as each lands.
