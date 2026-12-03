import { stages } from './mode.js';
import { judgeLanding, judgeSlam, windowFor } from './judge.js';
import { slamSec } from './scene/timeline.js';

const IGNORE_AFTER_START_MS = 300;

// 状態: title → falling → (rolling) → landed → replay → falling | result | clear
export function createGame({ now }) {
  let fallStart = 0;
  let pausedAt = null;

  const g = {
    state: 'title',
    levelIndex: 0,
    lastJudge: null,
    bestIndex: -1,
    lastCleared: null, // { levelIndex, judge } 最後にクリアした段階（結果の動画に使う）

    impactMs: () => fallStart + stages()[g.levelIndex].fallSec * 1000,
    slamMs: () => g.impactMs() + slamSec(g.levelIndex) * 1000,
    fallProgress() {
      const t = (pausedAt ?? now()) - fallStart;
      return Math.min(1, Math.max(0, t / (stages()[g.levelIndex].fallSec * 1000)));
    },

    start(fromLevel = 0) {
      g.levelIndex = fromLevel;
      g.lastCleared = null;
      beginFall();
    },

    tap(timeMs) {
      if (pausedAt !== null) return;
      if (g.state === 'falling') {
        // 始まった直後のタップ（連打・2回押し）は無視する
        if (timeMs - fallStart < IGNORE_AFTER_START_MS) return;
        if (judgeLanding(timeMs, g.impactMs(), g.levelIndex) === 'hit') g.state = 'rolling';
        else land('miss');
      } else if (g.state === 'rolling') {
        land(judgeSlam(timeMs, g.slamMs(), g.levelIndex));
      } else if (g.state === 'replay') {
        g.finishReplay();
      }
    },

    update() {
      if (pausedAt !== null) return;
      const t = now();
      const w = windowFor(g.levelIndex);
      if (g.state === 'falling' && t > g.impactMs() + w.landingMs) land('miss');
      else if (g.state === 'rolling' && t > g.slamMs() + w.slamMs) land('good');
    },

    pause() {
      if (pausedAt === null) pausedAt = now();
    },
    resume() {
      if (pausedAt === null) return;
      fallStart += now() - pausedAt;
      pausedAt = null;
    },

    toTitle() {
      g.state = 'title';
      g.lastJudge = null;
    },

    startReplay() {
      if (g.state === 'landed') g.state = 'replay';
    },

    finishReplay() {
      if (g.state !== 'replay') return;
      if (g.lastJudge === 'miss') {
        g.state = 'result';
      } else if (g.levelIndex === stages().length - 1) {
        g.state = 'clear';
      } else {
        g.levelIndex += 1;
        beginFall();
      }
    },
  };

  function beginFall() {
    g.lastJudge = null;
    fallStart = now();
    g.state = 'falling';
  }

  function land(judge) {
    g.lastJudge = judge;
    if (judge !== 'miss') g.lastCleared = { levelIndex: g.levelIndex, judge };
    g.bestIndex = Math.max(g.bestIndex, g.levelIndex);
    g.state = 'landed';
  }

  return g;
}
