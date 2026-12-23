# KITTEN SNACKS — Audio Bible and Sound List

Nothing is recorded. Every sound is synthesised by code in `tools/audio/` (plain TypeScript maths, no browser needed),
written to OGG files in `public/audio/` by `npm run audio`, and listed in `src/assets/audio/manifest.ts`. The game only
decodes and plays files, so a sound can be replaced by a recording by dropping in a file with the same name.

## 1. Principles

1. **Small, close and soft.** ASMR-adjacent: short sounds with soft attacks, lots of mouth-sized detail, nothing
   harsh between 3 and 4 kHz, nothing boomy.
2. **Everything is in key.** Each world has a key. Every pitched sound is authored at C and shifted to that key when
   played; unpitched sounds are tuned so their strongest resonance sits on a scale note.
3. **Many sounds become one texture.** A swarm of forty kittens must sound like pleasant munching, not like forty
   samples. Limits and a "munch bed" enforce that (section 6).
4. **Built for a phone speaker.** Phone speakers reproduce little below 300 Hz. Bass notes carry strong 2nd and 3rd
   harmonics so they are heard anyway; the master bus removes what the speaker would only turn into distortion.
5. **Voices are heard, never wallpaper.** The kittens are the stars: a mew about every 5 to 10 seconds of play
   (owner, 2026-11-27: "Not hearing a lot of mews"), but never a chorus: two kitten voices at once, a short mew at
   most every 0.6 s.

## 2. Toolkit (`tools/audio/synth.ts`)

44.1 kHz mono buffers. Oscillators (sine, triangle, band-limited saw and pulse), white and pink noise, envelope
generators (ADSR, exponential, break-point curves), biquad filters with moving parameters (low, high, band, peak,
shelf), a three-band formant filter, two-operator FM, modal resonators (sums of decaying sines), grain scatterer, soft
clipper, bit reducer, tape wobble, small-room reverb, loop wrapper (the tail is folded onto the start), normaliser,
loudness meter, WAV writer, spectrogram-to-PNG.

## 3. Keys and tempo

| World | Key | Tempo | Lead instrument | Shift applied to pitched effects |
|---|---|---|---|---|
| 1 Sunny Bakery | C major | 84 bpm | music box | 0 semitones |
| 2 Orchard Picnic | G major | 92 bpm | kalimba | -5 |
| 3 Rainy Tea Room | F major | 76 bpm | soft piano | +5 |
| 4 Starlight Sweet Shop | E flat major | 72 bpm | lo-fi electric piano | +3 |
| 5 Snowy Cocoa Cabin | D major | 80 bpm | glockenspiel | +2 |

**Streak scale**: the major pentatonic of the key over two octaves: 0, 2, 4, 7, 9, 12, 14, 16, 19, 21 semitones. Each
bite in one settle plays `sfx.pop` one step higher (10 steps, then it stays on top with a sparkle). The streak ends
with the settle.

## 4. Kitten voices: the risky asset

### 4.1 What a kitten voice is (reworked 2026-11-27)

The owner's ears, twice: first "too low", then, after a plain 5-semitone lift, "most of the meows still do NOT sound
like tiny kittens". Pitch was not the fault. The first recipe (a saw-and-pulse buzz through three band-pass filters)
put most of its energy into harmonics 2 to 6 and rang for 0.3 s in a room: a synthesiser saying "mwah" in a hall. It
remains only for Mama and `sfx.nom` (`voice` in `tools/audio/voices.ts`).

A tiny kitten is five things, and `kitten()` in `voices.ts` builds exactly these:

1. **High.** The fundamental sits at 1.1 to 2.0 kHz for mews (chirps and squeaks to 2.7 kHz), with next to nothing
   below 1 kHz.
2. **Nearly pure.** A weak little larynx: the fundamental carries the voice, the 2nd harmonic is 9 to 19 dB below it,
   the rest falls away steeply. No buzz.
3. **A small mouth that opens and closes.** A 3 cm vocal tract resonates at about 1.5 kHz closed and 3 kHz open (second
   resonance 5 to 6.4 kHz). Closed, only the fundamental passes ("m", "u"); open, the 2nd harmonic lights up ("ee").
   That sweep, with a pitch arch over it, is the word "mew".
4. **Short and unsteady.** A short mew is 0.15 to 0.21 s, a long one under 0.55 s. Pitch and loudness wobble a little
   (jitter, a 9 to 13 Hz tremble of 0.8%, shimmer), and there is a little breath through the same mouth.
5. **Close and dry.** A tenth of the old room: a long tail made a small voice sound like a big one far away.

```
voice   = sum over harmonics h = 1..8 (below 12 kHz) of sin(h * phase) * h^-1.6 * tract(h * f0)
tract   = resonance at F1 (1 500 Hz closed -> 3 000 Hz open, Q 3.5) + 0.45 * resonance at F2 (5 000 -> 6 400 Hz, Q 4)
          the sum is held at constant power, then scaled by (0.5 + 0.5 * mouth): a closed mouth is quieter
f0      = contour(t) in real Hz * (1 + jitter + tremble); a flutter ("brrrp") dips pitch and loudness together
breath  = white noise through a band-pass at 2 600 -> 5 000 Hz that follows the mouth, 9% by default
amp     = 22 ms attack, loudest at 35% of the length, 70 ms release
room    = reverb wet 0.06, size 0.3 (Mama keeps wet 0.12, size 0.6)
```

A mew is the mouth path closed -> open at 25% -> closing, under a pitch arch that jumps up in the first 12%, peaks at
26 to 40% and falls back to where it began. Mama keeps the first recipe: 380 to 520 Hz, formants scaled by 0.6. The
kittens' purr beats as fast as Mama's (27 against 22 pulses per second) from a much smaller chest: body resonance at
430 Hz instead of 300.

Measured from the baked files (fundamental over all variants, length above -20 dB of the peak, loudness, share of the
energy below 1 kHz):

| Id | Fundamental | 2nd harmonic | Length | File with tail | Loudness | Below 1 kHz |
|---|---|---|---|---|---|---|
| `vox.mew.short` | 1 240 to 1 960 Hz | -10 dB | 0.15 to 0.21 s | 0.39 s | -17 dB | -38 dB |
| `vox.mew.long` | 1 170 to 1 790 Hz | -9 dB | 0.43 to 0.52 s | 0.70 s | -18 dB | -37 dB |
| `vox.chirp` | 1 550 to 2 550 Hz | -17 dB | 0.06 to 0.09 s | 0.25 s | -19 dB | -40 dB |
| `vox.trill` | 1 000 to 1 610 Hz, 27 Hz flutter | -14 dB | 0.25 to 0.32 s | 0.49 s | -18 dB | -25 dB |
| `vox.squeak` | 1 980 to 2 700 Hz | -19 dB | 0.05 to 0.06 s | 0.20 s | -21 dB | -41 dB |
| `vox.yawn` | 930 to 1 580 Hz, mostly breath | -6 dB | 0.51 s | 0.74 s | -20 dB | -31 dB |
| `vox.mrrp.sad` | 1 370 falling to 910 Hz | -12 dB | 0.29 to 0.31 s | 0.47 s | -19 dB | -20 dB |
| `vox.sneeze` | noise at 3.8 and 6.8 kHz; voiced part 1 240 to 2 090 Hz | | 0.14 s | 0.30 s | -18 dB | -34 dB |
| `vox.purr` | 27 and 28 pulses per second, centroid 405 Hz | | 2.0 s loop | 2.0 s | -28 dB | |

Before the rework the short mew measured 820 to 1 620 Hz, 0.66 s with its tail, -18 dB below 1 kHz. Levels were
raised 3 dB the same evening (owner: "Not hearing a lot of mews, maybe they are quiet???"; sneeze +1, sad mrrp and
purr +2): a short mew is now -17 dB against the music's lead at -20 and the eating sounds at -22 to -29, and the music
still ducks 4 dB under every voice. Highest peak of any kitten file: -5.3 dBFS (the sneeze; short mew -6.4).

### 4.2 How it is checked without ears

`npm run audio` writes a spectrogram PNG for every voice into `captures/audio/` (a sheet of two variants per voice is
kept as `docs/img/voices_spectrogram.png`, 0 to 8 kHz, 400 pixels per second). A good kitten mew shows: one bright
line at the bottom (the fundamental) bending up then down like an arch, between 1 and 2 kHz; two or three fainter
copies above it, the first of them brightest in the middle (the open mouth); black below the bright line; a soft
start; almost no smear after the end; no vertical lines (clicks). Mama shows a dense stack from 400 Hz up: that
difference is the point. The manifest also stores peak level, loudness and spectral centroid (mews 2.0 kHz, squeak
2.5 kHz, Mama 1.1 to 1.2 kHz).
The final judge is the owner's ear on the phone: the lab's soundboard plays every voice.

### 4.3 Fallback, in this order

1. **Plush-toy style.** If the mews sound synthetic rather than cute, set `TOY = true` in `tools/audio/voices.ts`:
   the kittens' harmonics fall away twice as steeply (almost a pure whistle with the same pitch and mouth shapes). It
   no longer pretends to be a cat; it is a squeaky toy kitten, which fits the look.
2. **Recordings.** Replace the files `vox_*.ogg` with public-domain (CC0) recordings or the owner's own cat. Same file
   names, no code change. Needs the owner's yes because it is a download.

## 5. Sound list

"Var" = files baked; at play time every one-shot also gets a random pitch of +-6% (pitched sounds: none), +-1.5 dB, a
start jitter of up to 12 ms, and a pan from the screen position (-0.5 to 0.5). Level = loudness of the baked file.

### 5.1 Eating (bus `sfx`)

| Id | Trigger | Recipe | Var | Level |
|---|---|---|---|---|
| `sfx.eat.frosting` | bite of frosting | squish: noise through a band-pass sliding 1.8 kHz -> 600 Hz, 90 ms, 8 ms attack; plus a wet blip 220 -> 140 Hz | 6 | -24 dB |
| `sfx.eat.jelly` | jelly | boing: sine wobbling 320 -> 520 -> 380 Hz, 120 ms; plus wet noise at 1.2 kHz, 50 ms | 6 | -24 |
| `sfx.eat.sponge` | sponge | soft crumble: 5 to 7 grains of 3 to 8 ms noise at 2.5 to 4 kHz over 80 ms; soft thud at 180 Hz | 6 | -25 |
| `sfx.eat.glaze` | glazed fruit | juicy crunch: 6 ms crisp transient above 3 kHz, 4 crunch grains, wet tail sliding 2 kHz -> 900 Hz | 6 | -23 |
| `sfx.eat.crust` | crust, biscuit | dry crunch: transient and 8 to 10 sharp grains at 2 to 5 kHz over 90 ms, a little 700 Hz body | 6 | -23 |
| `sfx.eat.chocolate` | chocolate | snap: 2 ms click through a narrow 2.2 kHz filter, then a "tok" 420 -> 300 Hz | 6 | -22 |
| `sfx.eat.cream` | cream | poof: low-passed noise puff, 100 ms, 20 ms attack, a thread of air at 6 kHz | 6 | -27 |
| `sfx.eat.candy` | hard candy | tick: two glassy partials at 2.6 and 4.1 kHz ringing 60 ms, a click, one crunch grain | 6 | -23 |
| `sfx.nom` | under every second bite | a 50 ms voiced "nyam": 600 Hz source, low-pass closing 2 kHz -> 500 Hz | 6 | -30 |
| `sfx.munch.bed` | more than 10 bites per second | 2 s loop of 40 mixed soft grains per second, 0.8 to 4 kHz; its gain follows the bite rate (80 ms up, 300 ms down) | 1 | -26 |
| `sfx.pop` (pitched, root C6) | a block vanishes | sine blip rising the last 20% of its pitch in 15 ms, 70 ms decay; follows the streak scale | 1 | -22 |

### 5.2 Kitten voices (bus `vox`)

| Id | Trigger | Recipe (section 4) | Var | Level |
|---|---|---|---|---|
| `vox.mew.short` | tumbling out (1 kitten in 3), petting, title | 0.17 to 0.25 s, arch 1 250 -> 1 750 -> 1 250 Hz (each variant within 2 semitones of that) | 6 | -17 |
| `vox.mew.long` | a basket starts waiting; peek | 0.42 to 0.58 s, 1 200 -> 1 720 Hz, a slow fall to 1 150 Hz as the mouth closes: a small plea | 4 | -18 |
| `vox.chirp` | pounce (1 in 5), streak of 5 | 0.07 to 0.10 s, 1 500 -> 2 450 Hz, straight up | 5 | -19 |
| `vox.trill` | basket full, win | 0.26 to 0.36 s, 1 050 -> 1 600 Hz with a 27 Hz flutter, mouth shut until the end ("brrrp!") | 4 | -18 |
| `vox.sneeze` | sneeze clip | thin inhale 50 ms, gap 30 ms, noise burst at 3.8 and 6.8 kHz, a tiny voiced "chu" 2 000 -> 1 250 Hz | 4 | -18 |
| `vox.squeak` | tumble impact | 60 ms blip 2 050 -> 2 450 Hz | 3 | -21 |
| `vox.yawn` | curling up (1 in 4) | 0.6 s, 1 150 -> 1 480 -> 900 Hz, wide open, a third of it breath | 2 | -20 |
| `vox.mrrp.sad` | jam, once | 0.34 s, 1 350 -> 950 Hz, shallow 21 Hz flutter, mouth nearly shut, slow attack | 3 | -19 |
| `vox.purr` (loop) | sleeping baskets near the front, album, win pile | 2.0 s seamless: 27 pulses per second, each a damped burst of noise and a 150 Hz saw under 1 150 Hz (in-breath 2 150 Hz), body resonance 430 Hz; in-breath brighter than out-breath | 2 | -28 |
| `vox.mama.mrow` | level start (sometimes), fail comfort | adult mew, 380 -> 520 -> 340 Hz, 0.5 s | 3 | -20 |
| `vox.mama.trill` | answering the sad mew, greeting | 0.45 s, 300 -> 420 Hz, 22 Hz flutter | 3 | -20 |
| `vox.mama.purr` (loop) | win, album | as `vox.purr`, 22 pulses per second, 82 Hz, body resonance 300 Hz: deeper | 1 | -28 |

### 5.3 Game events (bus `sfx`)

| Id | Trigger | Recipe | Var | Level |
|---|---|---|---|---|
| `sfx.basket.pick` | basket tapped | boop (sine 520 -> 440 Hz, 60 ms) and a wicker rustle (grains at 1.5 kHz) | 3 | -20 |
| `sfx.basket.land` | basket lands on a cushion | pillow thud (sine 160 -> 90 Hz with harmonics, 80 ms), a short creak, a soft "pf" | 3 | -20 |
| `sfx.tumble` | kittens spill out | three soft rolling thumps | 3 | -24 |
| `sfx.bonk` | two kittens bonk heads | "bo-ink": a hollow knock (sine 523 -> 392 Hz, 70 ms, a felt thump under 900 Hz), then a springy note up and back (330 -> 560 -> 440 Hz, 150 ms) | 3 | -16 |
| `sfx.pounce` | pounce | tiny whoosh, noise sliding 1 -> 3 kHz, 70 ms | 3 | -30 |
| `sfx.full` (pitched, root G4) | a kitten is full | warm wooden note, 200 ms | 1 | -24 |
| `sfx.basket.full` (pitched) | basket complete | three rising notes C5 E5 G5 in the world's lead timbre, with sparkle | 5 (one per world) | -18 |
| `sfx.basket.leave` | basket leaves | soft whoosh and a chime tail | 2 | -24 |
| `sfx.wait` (pitched) | basket must wait | two mellow notes A4 -> G4 ("hm-hm") | 1 | -22 |
| `sfx.warn` | one cushion left | two soft wooden ticks, never an alarm | 1 | -22 |
| `sfx.jam` (pitched) | tray jammed | three falling pad notes G4 E4 C4, slow | 1 | -20 |
| `sfx.win` (pitched) | picture cleared | 2.2 s jingle up I-IV-V-I in the world's lead timbre with bells and a final sparkle | 5 (one per world) | -14 |
| `sfx.level.start` (pitched) | level opens | three quick rising notes | 5 (one per world) | -20 |
| `sfx.shimmer` (pitched) | clear shimmer | harp-like run up the pentatonic, 0.8 s, with airy noise | 1 | -20 |
| `sfx.confetti` | confetti | soft cork pops | 5 | -24 |
| `sfx.reveal` | new blocks become reachable | faint glassy glint | 3 | -30 |
| `sfx.peek` | peek starts | "hm?": sine 600 -> 800 Hz, 80 ms | 1 | -26 |
| `sfx.booster.rewind` | Yarn Rewind | tape zip backwards, 300 ms | 1 | -20 |
| `sfx.booster.cushion` | Spare Cushion | poof and a soft boing | 1 | -20 |
| `sfx.booster.whistle` | Treat Whistle | two breathy whistle notes G6 -> C7 and sparkle | 1 | -18 |
| `sfx.treat` (pitched) | a treat drops into the jar | glassy tink, one scale step higher per treat | 1 | -22 |
| `sfx.unlock` (pitched) | a world opens | 1.5 s small fanfare | 1 | -16 |

### 5.4 Interface (bus `ui`)

| Id | Trigger | Recipe | Level |
|---|---|---|---|
| `ui.tap` | any button | soft boop 520 -> 440 Hz, 60 ms | -22 |
| `ui.back` | back, close | boop 440 -> 350 Hz | -22 |
| `ui.toggle.on`, `ui.toggle.off` | switches | two notes up E5 A5 / down | -22 |
| `ui.open`, `ui.close` | cards and sheets | soft whoosh up (noise 400 -> 1 600 Hz, 180 ms) with a pop / the reverse | -24 |
| `ui.slider` | slider step | 3 ms tick | -28 |
| `ui.locked` | locked level, illegal tap | muted bonk: triangle at 200 Hz, 80 ms | -22 |
| `ui.star.1`, `.2`, `.3` | stars on the win card | bell notes C6, E6, G6 | -18 |
| `ui.gift` | the Treat Jar pays out | sparkle arpeggio C E G C, 0.5 s | -18 |

### 5.5 Music (bus `music`)

One 16-bar loop per world, four mono stems each, bar-aligned, seamless (the tail of the loop is folded onto its
start). A small room reverb is baked into every stem and every voice, so the game needs no reverb of its own.

**Two parts and four melodies a world (2026-12-22).** The loop described here is the theme (part A). Part B has other
chords, melodies, broken-chord and twinkle patterns in the same key and time, and each part has a second melody over it
(a softer voice under its long notes): `MusicDef.parts` a, a2, b, b2, about three minutes a world instead of 45 seconds.
A level begins with the theme; past the middle of a part the next one is fetched (at random, never the same twice
running) and takes over on the last bar line with a 40 ms cross-fade, each stem as loud as it was. B's chords: world 1
`Fmaj7 G Em7 Am7 | Dm7 G7 C Gsus`; world 2 `Em7 Cmaj7 G D/F# | Em7 Cmaj7 Am7 D7`; world 3 `Gm7 C7 Fmaj7 Dm7 | Gm7 C7
Am7 Dm7`; world 4 `Abmaj7 Gm7 Fm7 Ebmaj7 | Abmaj7 Gm7 Fm7 Bb9`; world 5 `Bm G D A | Bm G Em7 Asus`. The melodies use
eight more shapes (G to N). Files: `w1_lead2.ogg`, `w1b_bed.ogg` ... (30 new ones, 6.4 MB; the old ones are untouched).
Baked with `node tools/audio/bake.ts --missing`. **Unheard**, like all of it before the owner played it.

**Memory.** Only the part that plays and the one that comes next are kept decoded, at 32 kHz (`audio.ts`): every world
once visited used to stay, 35 MB each, 184 MB after five.

| Stem | Enters at | What it holds |
|---|---|---|
| `bed` | level start | slow pad chords and a bass note with strong harmonics; world 3 adds rain, world 4 vinyl crackle, tape wobble and 12-bit grit |
| `lead` | from the first bite, full at 20% cleared | the melody in the world's lead instrument |
| `counter` | 35% cleared | broken chords in eighths in a second instrument; world 4: soft kick, brushed snare, swung hats |
| `sparkle` | 70% cleared | sparse high twinkles; world 2 adds a shaker, world 4 extra hats |

Chords, two bars each: world 1 `C Am7 Fmaj7 G | C Em7 Fmaj7 Gsus`; world 2 `G D/F# Em7 Cmaj7 | G Bm7 Cmaj7 Dsus`;
world 3 `Fmaj7 Dm7 Bbmaj7 C | Am7 Dm7 Gm7 C7`; world 4 `Ebmaj7 Cm7 Abmaj7 Bb9 | Gm7 Cm7 Fm7 Bb7`; world 5
`D Bm G A | D F#m G Asus`. Melodies are built from six two-bar shapes on the key's pentatonic ladder, anchored on each
chord's root, in a fixed order per world (`tools/audio/music.ts`).

Loop lengths: 45.71 s, 41.74 s, 50.53 s, 53.33 s, 48.00 s. Stem loudness: bed -22 dB, lead -20, counter -24,
sparkle -27.

Stems fade in over two bars, starting on a bar line. On a jam the music is low-passed to 800 Hz and drops 6 dB. On a
win it ducks under the jingle and returns as `bed` + `lead` for the win card. Menus play `bed` + `lead` of the world
last visited.

Instruments: music box = sine plus an inharmonic partial at 6.27 times the pitch and a tiny click; kalimba =
fundamental plus a short-lived partial at 5.4 times and a thumbnail tick; piano = five harmonics, each dying faster
than the one below; electric piano = FM with a 14:1 tine and tremolo; glockenspiel = partials at 1, 2.76, 5.4, 8.93;
pad = detuned triangles through a low-pass; bass = sine with 2nd and 3rd harmonics.

**As built:** 176 files, 5.6 MB in `public/audio/` (52 sound ids, 5 music loops of 4 stems), baked in 33 s by
`npm run audio`. Every file is already at its target loudness: play it at gain 1 on its bus. **Nobody has heard any
of it yet**: it was checked by numbers and spectrograms only. The owner's ears are the first test (lab, Sound tab).
The kitten voices of section 4 were rebuilt on 2026-11-27 (33 files); the file count is the same.

## 6. Mix plan

```
eat, game ──► sfx ──┐
voices ──────► vox ──┼──► master: high-pass 120 Hz ─► shelf -1.5 dB above 9 kHz ─► limiter ─► out
buttons ─────► ui ───┤                                (threshold -4 dB, ratio 12, 3 ms / 120 ms)
stems ───────► music ─► duck ─┘        (room reverb is already baked into voices and stems)
```

| Rule | Value |
|---|---|
| Output ceiling | -1 dBFS after the limiter |
| Eating voices at once | 6; same material at least 35 ms apart; 12 starts per second overall |
| Above 10 bites per second | single bites drop 6 dB and the munch bed carries the texture |
| Kitten voices at once | 2, plus Mama; at least 250 ms between starts of one id (`vox.mew.short`: 600 ms) |
| Sneezes | at most one per 1.5 s |
| Music ducking | -4 dB under any voice (30 ms down, 350 ms back); -9 dB under the win jingle |
| Sliders | Music, Effects (sfx + vox + ui); loudness follows the square of the slider |
| Background | audio context suspended |
| PC test runs | muted (`--mute-audio`); the lab plays only on a click |

Loudness of the full mix at default sliders: about -18 LUFS, so it sits comfortably under other apps' media volume.

## 7. Haptics

Capacitor Haptics in the app, `navigator.vibrate` in the browser. One switch turns all of it off.

| Event | Pattern |
|---|---|
| Button, basket tap | light tick, 8 ms |
| Basket lands | medium, 15 ms |
| Bite | very light, 4 ms, at most 12 per second, off above 20 bites per second |
| Streak reaches 5 and 10 | light, 10 ms |
| Basket full | medium, 20 ms |
| One cushion left | two light ticks 90 ms apart |
| Jam | two soft pulses of 30 ms, 120 ms apart |
| Win | 30, pause 60, 30, pause 60, 60, pause 120, 90 ms |
| Star on the win card | 12 ms each |
| Petting a kitten (album) | 5 ms purr ticks at 26 per second while touching |
