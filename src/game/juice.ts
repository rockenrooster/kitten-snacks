/**
 * The juice table (docs/09_JUICE_CHECKLIST.md): one place from game event to effect ids, sound ids and haptics.
 * Row numbers in the comments are the checklist's.
 */
import type { AudioEngine, Haptics } from './audio.ts';
import type { Controller } from './controller.ts';
import type { DirEvent, Director } from './director.ts';
import { type LevelData, materialOf } from './levels.ts';
import type { Stage } from './stage.ts';

export interface JuiceCtx {
  stage: Stage;
  audio: AudioEngine;
  haptics: Haptics;
  level: LevelData;
  ctrl: Controller;
  dir: Director;
  reducedMotion: boolean;
  /** blocks at the start, for the music's progress */
  total: number;
}

let sneezeAt = -10;
let bitten = false;
let bites = 0;
/** full baskets close together (a third one: Mama purrs) */
let fullRun = 0;
let fullAt = -100;

export function resetJuice(): void {
  bitten = false;
  bites = 0;
  fullRun = 0;
  fullAt = -100;
}

const chance = (p: number) => Math.random() < p;

export function juice(e: DirEvent, c: JuiceCtx): void {
  const { stage, audio, haptics } = c;
  switch (e.type) {
    case 'tap': // 5
      audio.play('sfx.basket.pick');
      stage.mamaNotice();
      haptics.pulse(8);
      break;
    case 'land': // 7
      audio.play('sfx.basket.land');
      stage.fxAtBasket('fx.land', e.basket, 0xffffff, 1);
      haptics.pulse(15);
      if (c.ctrl.free === 1 && c.ctrl.status === 'playing') {
        // 27: one cushion left
        audio.play('sfx.warn', { delay: 0.15 });
        haptics.pulse([10, 90, 10]);
        stage.mamaSays('worry');
      }
      break;
    case 'tumble': // 8
      audio.play('sfx.tumble');
      if (chance(0.55)) audio.play('vox.mew.short', { delay: 0.12 });
      else if (chance(0.35)) audio.play('vox.squeak', { delay: 0.1 });
      break;
    case 'spill': // 25
      audio.play(chance(0.5) ? 'vox.mew.short' : 'vox.chirp');
      break;
    case 'whistle': // 44
      stage.fxAtBasket('fx.whistle', e.basket);
      audio.play('sfx.booster.whistle');
      audio.play('vox.trill', { delay: 0.3 });
      haptics.pulse(20);
      break;
    case 'pounce': // 11
      audio.play('sfx.pounce');
      if (chance(0.2)) audio.play('vox.chirp');
      else if (chance(0.08)) audio.play('vox.mew.short');
      break;
    case 'bite': // 12
      audio.play(`sfx.eat.${materialOf(c.level, e.color)}`);
      if (++bites % 2 === 0) audio.play('sfx.nom', { gain: 0.8 });
      audio.bite();
      haptics.bite();
      break;
    case 'pop': {
      // 13, 14, 16
      const mat = materialOf(c.level, e.color);
      stage.pop(e.x, e.y, e.color, mat, e.magic);
      stage.badgeBump(e.basket.id);
      audio.play('sfx.pop', { step: Math.min(e.streak, 9) });
      if (e.streak >= 10 && e.streak % 3 === 1) stage.fxAtCell('fx.sparkle', e.x, e.y, 0xffffff);
      // 17: streaks of 5 and 10
      if (e.streak === 4 || e.streak === 9) {
        stage.fxAtBasket('fx.note', e.basket);
        stage.mamaSays('perk');
        audio.play('vox.chirp', { delay: 0.05 });
        haptics.pulse(10);
      }
      // 18: one bite in six ends in a sneeze
      if (chance(1 / 6) && stage.time - sneezeAt > 1.5 && !c.reducedMotion) {
        sneezeAt = stage.time;
        stage.sneeze(e.basket.id, e.kitten);
        stage.fxAtKitten('fx.sneeze', e.basket, e.kitten);
        audio.play('vox.sneeze', { delay: 0.05 });
        if (chance(0.4)) stage.mamaSays('ear_flick', 0.2, true); // Mama's ear flicks at it
      }
      // 20: a kitten is full
      if (e.kittenDone) {
        stage.fxAtKitten('fx.heart', e.basket, e.kitten, 0xff7fb0);
        audio.play('sfx.full', { delay: 0.04 });
        if (chance(0.12)) audio.play('vox.mew.short', { delay: 0.15 });
      }
      if (!bitten) bitten = true;
      const cleared = 1 - c.dir.viewBlocks / Math.max(1, c.total);
      audio.progress(cleared, bitten, c.ctrl.free === 1);
      break;
    }
    case 'reveal': // 15
      stage.fxAtCell('fx.sparkle', e.x, e.y, 0xffffff, 0.6);
      if (chance(0.3)) audio.play('sfx.reveal');
      break;
    case 'full': // 22
      audio.play('sfx.basket.full');
      audio.play('vox.trill', { delay: 0.15 });
      stage.fxAtBasket('fx.fullglow', e.basket);
      // Mama nods, just after the trill; the third full basket in a row (12 s apart at most): she purrs
      fullRun = stage.time - fullAt < 12 ? fullRun + 1 : 1;
      fullAt = stage.time;
      if (fullRun >= 3) {
        fullRun = 0;
        stage.mamaPurr();
        audio.play('vox.mama.purr', { delay: 0.4, gain: 0.8 });
      } else stage.mamaSays('nod', 0.35);
      haptics.pulse(20);
      break;
    case 'home': // 21
      if (e.basket.full && chance(0.25)) audio.play('vox.yawn', { delay: 0.2 });
      if (e.basket.full) stage.fxAtBasket('fx.zzz', e.basket, 0xffffff, 0.8);
      break;
    case 'leave': // 23
      // at a win the bowls stay on the table (docs/09 "Bowl kittens join the pile")
      if (!stage.staysAtWin(e.basket)) audio.play('sfx.basket.leave');
      break;
    case 'wait': // 24
      audio.play('sfx.wait');
      if (chance(0.7)) audio.play('vox.mew.long', { delay: 0.25 });
      break;
    case 'clear':
    case 'jam':
      break; // the win and fail sequences live in main.ts
  }
}

/** 31 to 34: the win. */
export function juiceWin(c: Pick<JuiceCtx, 'stage' | 'audio' | 'haptics' | 'reducedMotion'>): void {
  const { stage, audio, haptics } = c;
  stage.shimmer();
  stage.mamaSays('slow_blink', 1.0);
  audio.play('sfx.shimmer');
  audio.duck(-9, 0.05, 1.2, 2.2);
  // (a quick player is in the next level by the time some of this is due: only while this win is still on)
  const on = () => stage.mode === 'win';
  setTimeout(() => {
    if (!on()) return;
    audio.play('sfx.win');
    haptics.pulse([30, 60, 30, 60, 60, 120, 90]);
    for (let i = 0; i < 4; i++) audio.play(i % 2 ? 'vox.mew.short' : 'vox.chirp', { delay: 0.2 + i * 0.35 });
  }, 600);
  if (c.reducedMotion) {
    // the camera cuts in at 2.8 s: a soft cross-fade covers the cut
    setTimeout(() => {
      if (!on()) return;
      const ui = document.getElementById('ui');
      ui?.classList.remove('xfade');
      void ui?.offsetWidth;
      ui?.classList.add('xfade');
    }, 2700);
  }
  setTimeout(() => {
    if (!on()) return;
    if (c.reducedMotion) {
      stage.fxAt('fx.sparkle', -3, 2, 0, 0xffffff, 3);
      stage.fxAt('fx.sparkle', 3, 2, 0, 0xffffff, 3);
    } else {
      stage.fxAt('fx.confetti', -5, 1, 2);
      stage.fxAt('fx.confetti', 5, 1, 2);
    }
    audio.play('sfx.confetti');
    stage.mamaSays('purr');
    audio.play('vox.mama.purr');
  }, 2600);
  // the cuddle pile (docs/09 "Cuddle pile"): one yawn as the first kittens curl up, then the heap purrs
  if (!c.reducedMotion) {
    setTimeout(() => on() && audio.play('vox.yawn'), 3600);
    setTimeout(() => on() && audio.play('vox.purr'), 4300);
  }
}

/** 38, 39: the jam. */
export function juiceJam(c: Pick<JuiceCtx, 'stage' | 'audio' | 'haptics'>): void {
  const { stage, audio, haptics } = c;
  audio.play('sfx.jam');
  audio.setJam(true);
  audio.play('vox.mrrp.sad', { delay: 0.35 });
  audio.play('vox.mama.trill', { delay: 0.95 });
  haptics.pulse([30, 120, 30]);
  stage.pickSad();
  stage.mamaSays('comfort');
}
