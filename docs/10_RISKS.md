# KITTEN SNACKS — Risks, Mitigations, and What to Cut First

## 1. Risks

| # | Risk | Chance | Cost if it happens | Mitigation | Early warning |
|---|---|---|---|---|---|
| 1 | **Synthesised kitten voices sound fake.** Formant synthesis can land in "toy" rather than "kitten". | high | the cutest character has the weakest voice | Voices are few and short; spectrograms are checked against the recipe; fallback 1 is a deliberate plush-toy style (one flag), fallback 2 is recordings with the same file names (audio bible 4.3). | The owner's first listen in the lab or at milestone 2. |
| 2 | **The WebView cannot hold 60 fps at MID on the Adreno 619** with bloom, tilt-shift, shadows and 300 kittens. | medium | the showpiece has to be dimmed | Three tiers and dynamic resolution from the start; LOW has no post passes and is designed to be charming on its own; the fixed camera lets tilt-shift run without a depth pass; all crowds are instanced. Cut list below. | Milestone 2, acceptance 5: measured on the phone, not guessed. |
| 3 | **Tiny kittens do not read as cute** on 20+ column pictures. | medium | pillar 1 fails exactly where the game is biggest | The rules in art bible 3.1 (taller than food, big-head bean, fuzzy rim, exaggerated motion), Mama and the hero moments (3.2), a hard limit of 26 columns. If it still fails: limit pictures to 20 columns (the tool regenerates). | Lab screenshot at true phone scale; owner at milestone 2. |
| 4 | **Difficulty scores do not match how people feel.** The score comes from bots. | medium | levels feel flat or unfair | Difficulty is one number per level and one command to apply; peek and the solver-backed hint keep even hard levels fair; milestone 3 and 5 ask the owner level by level. | Owner's notes after milestone 1 (graybox is enough to judge). |
| 5 | **The simulation runs ahead of the animation** and the player gets confused about what is taken. | medium | "it didn't eat what I expected" | Claimed blocks are marked; peek shows the truth (catch-up removed 2026-11-27: kittens queue instead). Fallback: buffer one tap and apply it when the settle ends (director change only). | Milestone 1 owner review. |
| 6 | **Code-made art looks procedural.** | medium | not a showpiece | Per-block variation, soft normals across kitten parts, fur shells and rim light, strong post grade; the asset lab exists so every asset is judged alone before it is used. Any asset can be swapped for a hand-made one through the registry. | The lab's beauty shot. |
| 7 | **Capacitor 8 needs a newer JDK** than the PC has. | medium | half a day | Decide in milestone 4: ask the owner for the download or use Capacitor 6. Nothing before milestone 4 depends on it. | `npx cap add android` fails. |
| 8 | **Shader bugs on one GPU family** (precision, half-float targets, shadow samplers). | medium | wrong picture on some phones | Conventions in tech spec 11; fall back to RGBA8 targets; test on Adreno, Mali (tablet) and the S25 early in milestone 2, not at the end. | Any device screenshot that differs from the PC's. |
| 9 | **Audio latency or crackle in the WebView.** | low | taps feel late | Short pre-decoded buffers, no decoding during play, limiter instead of clipping, `latencyHint: 'interactive'`. | Tap-to-sound measured by recording at milestone 2. |
| 10 | **The game is confused with an existing one.** | low | has to be renamed or reworked | Original name, characters, pictures, interface and sound; only the genre idea is shared. Generic foods only. | The owner's answer to question 2 in the vision. |
| 11 | **Shared test phones**: another session's app is in front or a run is disturbed. | medium | wrong measurements | The adb rules in `CLAUDE.md`; a benchmark that lost focus is thrown away. | Foreground check before every run. |
| 12 | **Long levels drag.** The largest levels have up to 36 baskets and 1 596 blocks; one basket eats up to 107. | low | boredom | 2x. Frenzy and catch-up were removed (owner, 2026-11-27: kittens never faster than a kitten); tapping every 0.5 s, playback runs 120 s median, 242 s at the 90th percentile, 451 s for the longest level (`node tools/settles.ts`; kittens also keep their distance from one another). If it drags: fewer, larger baskets (`baskets` per level). | Owner at milestone 3. |
| 13 | **The five one-order finales feel cruel.** One wrong tap in about 25 loses. | medium | players stop at level 496 | It is the owner's wish, so it stays. Peek shows what a basket will do, Mama's hint warns when the state is lost, Yarn Rewind undoes a tap, and after three fails Mama lends a cushion (which breaks the single order on purpose). | Owner at milestone 3. |
| 14 | **Nobody has heard the sound or played on a phone yet.** Everything so far was checked on the PC by screenshots and numbers. | certain | surprises at milestone 2 | The lab's Sound tab is the owner's first listen; milestone 2 puts one finished level on the phone before any more content is wired. | - |
| 15 | **400 of the 500 levels are remixes** of the 100 hand-drawn subjects (larger, shaded, paired, mirrored, on backgrounds). | certain | a long-time player meets the same donut five times | Each return is in a new form and another world's light. The campaign is one file of rules, so every new hand-drawn subject gives five levels. More unique art is a Fable drawing pass. | Owner at milestone 3. |
| 16 | **1.6 mm blocks on 40x40 pictures are hard to read**, and colour-blind symbols cannot be drawn that small. | medium | late levels strain the eyes | Kittens stay at 2.9 mm; baskets and badges carry the symbols. If it is too small on the phone: lower `MAX_SIZE` in `campaign.ts` (one number) and regenerate. | Owner at milestone 1 with level 380. |
| 17 | **1 600 blocks at once on the low tier.** The picture alone is 144 000 triangles and 1 600 animated instances. | medium | the Tab A11+ drops below 60 fps on the largest levels | The block mesh is already the light one above 800 blocks. Next cuts: no bevel on LOW (12 triangles a block), then a lower `MAX_SIZE`. Measured at milestone 1 (graybox, level 380). | Engineer at milestone 1. |

## 2. Honest limits of code-made assets

- **Kitten voices** will be stylised, not realistic. A recorded mew is better than any synthesis; the registry makes
  that swap a file copy.
- **Fur** is short plush (shells), not groomed long fur. It reads as fluffy at game size and on close-ups; it will not
  survive a nose-to-screen inspection the way a film character does.
- **Pixel pictures** are drawn as data by an AI and checked on a contact sheet. They are clean and readable; a pixel
  artist would give them more wit. Replace `rows` and rerun the tool.
- **Music** is three pleasant loops, not a soundtrack. They are built to sit under play for a long time without
  annoying; they will not be hummed.

## 3. If the phone cannot keep up: cut in this order

Each step is a switch in the look pipeline or a tier value. Stop at the first one that restores 60 fps. The earlier a
cut, the less it is missed.

1. Film grain (HIGH).
2. Fur shells on kittens in baskets (keep them on Mama and on close-ups).
3. Reflections on blocks (`refl` in the food table) down to zero.
4. Shadow map resolution 2048 -> 1024 -> 512, then 9-tap -> 4-tap filtering.
5. Multisampling 4x -> 2x -> off (the render scale then does the smoothing).
6. Render scale down to the tier's floor.
7. Bloom chain one level shorter.
8. Particle counts halved (crumbs first, confetti last).
9. Tilt-shift blur: only the top band.
10. Grass blades and air particles in the sets.
11. Kitten shadows from the shadow map: blobs only.
12. Block shadows from the shadow map: analytic contact shade only (this is the LOW tier).
13. Bean kittens to 180 triangles; blocks to the chamfered mesh.
14. Animation sampling: blend between clips off (hard switches).

Never cut: the fuzzy rim, blob shadows, squash and stretch, the pop of an eaten block, the colour grade, sound. Those
carry the charm and cost almost nothing.
