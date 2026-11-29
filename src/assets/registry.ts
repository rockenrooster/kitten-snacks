/**
 * The asset registry (tech spec section 5): one place that names every asset by a stable id.
 * The game asks for ids here and never imports an asset module directly, so any asset can be
 * replaced by a hand-made or licensed one by changing one entry. Ids are never renamed.
 *
 *   import { ASSETS } from './assets/registry.ts';
 *   const look = ASSETS['sys.look'](renderer, 'mid');
 *   const blocks = ASSETS['sys.blocks'](look);
 */
import type * as THREE from 'three';
import { MUSIC, SOUNDS, STREAK_SCALE } from './audio/manifest.ts';
import { createBlockField, roundedBlockGeometry } from './art/blocks.ts';
import { buildCritterGeometry, createCritters } from './art/critters.ts';
import { DIGIT_PATHS, SYMBOL_PATHS, glyphAtlas, numberSvg, symbolSvg } from './art/glyphs.ts';
import { createGround } from './art/ground.ts';
import { KITTEN_CLIPS, MAMA_CLIPS } from './art/kittenClips.ts';
import { LAYOUT } from './art/layout.ts';
import { RIGS, type Tier } from './art/lighting.ts';
import { type Look, createLook } from './art/look.ts';
import { createBadges, createBaskets, createCushions } from './art/props.ts';
import { createSet } from './art/sets.ts';
import { createToys } from './art/toys.ts';
import { type FxId, createVfx } from './art/vfx.ts';
import levels from './levels/levels.json';
import daily from './levels/daily.json';
import { PICTURES } from './levels/pictures.ts';
import { FLAVOURS, UI } from './palette.ts';
import { ICONS, icon } from './ui/icons.ts';

export const ASSETS = {
  // ---- systems: objects with object3d, their own methods, and dispose() ----
  'sys.look': (renderer: THREE.WebGLRenderer, tier: Tier) => createLook(renderer, tier),
  'sys.blocks': (look: Look) => createBlockField(look),
  'sys.kittens.bean': (look: Look, capacity = 320) => createCritters(look, 'bean', capacity),
  'sys.kittens.hero': (look: Look, capacity = 16) => createCritters(look, 'hero', capacity),
  'sys.mama': (look: Look) => createCritters(look, 'mama', 1),
  'sys.baskets': (look: Look, capacity = 64) => createBaskets(look, capacity),
  'sys.cushions': (look: Look) => createCushions(look),
  /** the Playroom's yarn ball (docs/12_PLAYROOM.md) */
  'sys.toys': (look: Look) => createToys(look),
  'sys.badges': () => createBadges(),
  'sys.ground': (look: Look) => createGround(look),
  'sys.vfx': (look: Look) => createVfx(look),
  'set.world': (look: Look, world: number) => createSet(look, world),
  // ---- geometry builders (the mesh contracts are in the art bible, 5.2 and 6.1) ----
  'geo.block': roundedBlockGeometry,
  'geo.critter': buildCritterGeometry,
  // ---- data ----
  'pal.flavours': FLAVOURS,
  'pal.ui': UI,
  'rig.worlds': RIGS,
  'layout': LAYOUT,
  'clip.kitten': KITTEN_CLIPS,
  'clip.mama': MAMA_CLIPS,
  'tex.glyphs': glyphAtlas,
  'font.digits': { paths: DIGIT_PATHS, svg: numberSvg },
  'icon.symbols': { paths: SYMBOL_PATHS, svg: symbolSvg },
  'icon.ui': { paths: ICONS, svg: icon },
  /** the 100 hand-drawn subjects; the 500-level campaign is derived from them by levels/campaign.ts (tools only) */
  'level.pictures': PICTURES,
  /** the 500 generated, solver-proven levels the game plays */
  'level.data': levels,
  /** the sixty daily treats (campaign.ts buildDaily, levelgen.ts --daily), level numbers 10001.. */
  'level.daily': daily,
  'audio.sounds': SOUNDS,
  'audio.music': MUSIC,
  'audio.streak': STREAK_SCALE,
} as const;

export type AssetId = keyof typeof ASSETS;

/** Every effect preset of sys.vfx (art bible section 10). */
export const FX_IDS: FxId[] = ['fx.crumbs', 'fx.sugar', 'fx.popring', 'fx.splat', 'fx.sparkle', 'fx.heart', 'fx.sneeze', 'fx.zzz', 'fx.note', 'fx.land', 'fx.fullglow', 'fx.confetti', 'fx.shimmer', 'fx.starburst', 'fx.pawtrail', 'fx.whistle', 'fx.poof', 'fx.tap', 'fx.bonk'];

/** A flat list of everything, for the lab and for checks: id and what it is. */
export function listAssets(): { id: string; kind: string }[] {
  const out: { id: string; kind: string }[] = Object.keys(ASSETS).map((id) => ({ id, kind: id.split('.')[0] }));
  for (const c of KITTEN_CLIPS) out.push({ id: `clip.kitten.${c.id}`, kind: 'clip' });
  for (const c of MAMA_CLIPS) out.push({ id: `clip.mama.${c.id}`, kind: 'clip' });
  for (const f of FX_IDS) out.push({ id: f, kind: 'fx' });
  for (const s of SOUNDS) out.push({ id: s.id, kind: 'sound' });
  for (const m of MUSIC) out.push({ id: m.id, kind: 'music' });
  for (const k of Object.keys(ICONS)) out.push({ id: `icon.${k}`, kind: 'icon' });
  for (const l of levels as { id: string }[]) out.push({ id: `level.${l.id}`, kind: 'level' });
  return out;
}
