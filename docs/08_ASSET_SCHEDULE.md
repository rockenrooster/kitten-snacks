# KITTEN SNACKS — Asset Production Schedule (Fable)

Owner's rule: **all Fable work is done first; Opus comes second.** So this is not a schedule that runs beside the
engineer's milestones. Every asset is delivered before milestone 1, and the engineer is never blocked on Fable.

## 1. Order of work (Fable phases)

| Phase | Work | Output | Checked by |
|---|---|---|---|
| F1 | Rules, generator, solver | `src/sim`, `tests/sim.test.ts` | `npm test` |
| F2 | The plan | `docs/01` to `docs/11`, `CLAUDE.md` | - |
| F3 | 100 hand-drawn pictures, the 500-level campaign built from them, generated levels | `src/assets/levels/pictures.ts`, `campaign.ts`, `levels.json`, `docs/LEVEL_REPORT.md`, contact sheet | the gates of the level pipeline, the contact sheet |
| F4 | Art kit | `src/assets/art`, `src/assets/ui`, `src/assets/palette.ts`, `src/assets/registry.ts` | lab screenshots against the art bible |
| F5 | Audio | `tools/audio`, `public/audio`, `src/assets/audio/manifest.ts` | loudness numbers, spectrograms |
| F6 | Asset lab and reconciliation | `lab.html`, as-built notes in `docs/PROGRESS.md`, corrected values in the bibles | - |

The state of each phase at handover is in `docs/PROGRESS.md`.

## 2. Which milestone needs what (all of it exists at milestone 1)

| Asset group | First needed | Engineer can start with |
|---|---|---|
| Rules, solver, levels | milestone 1 | the real thing |
| Registry | milestone 1 | the real thing |
| Look pipeline, blocks, kittens, clips, props, world 1 set, Mama, effects | milestone 2 | the real thing |
| Eating sounds, voices, game sounds, world 1 music | milestone 2 | the real thing |
| Worlds 2 to 5 sets and music, UI kit, icons, digits, all 500 levels | milestone 3 | the real thing |
| Tier variants of every asset | milestone 4 | the real thing |
| App icon scene | milestone 4 | the lab's icon tab |

## 3. After the handover

Fable returns only when the owner asks. The expected moments:

| When | Trigger | Likely work |
|---|---|---|
| After milestone 2 (owner gate) | "the kittens / the food / the sound should be more ..." | one revision pass on the named assets; the registry ids stay, so nothing in the game changes |
| After milestone 3 | a picture is ugly or a level feels wrong | redraw `rows`; retargeting is the engineer's (one number) |
| After milestone 5 | more worlds | 20 pictures, one set, one music loop per world |

## 4. What the engineer may change without Fable, and what not

**May:** every number the kit exposes as an option or uniform (light strengths, grade, bloom, particle counts, clip
speeds, gains, voice limits); the timing of when a clip or sound plays; tier thresholds; level `target`, `slots`,
`lanes`, `baskets`.

**Write down for a revision pass instead:** a shape that looks wrong (kitten, block, prop), a clip that reads badly, a
sound that is unpleasant, a picture that is not recognisable. Put it under "For Fable" in `docs/PROGRESS.md` with a
screenshot or the sound id. Do not rebuild the asset.

## 5. Swapping an asset for a hand-made or licensed one

1. Produce a replacement with the same contract (tech spec section 5; mesh attributes in art bible 5.2; file names in
   the audio manifest).
2. Change that one entry in `src/assets/registry.ts` (or overwrite the OGG file).
3. Run the lab tab for that asset and `npm test`.
