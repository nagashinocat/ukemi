import { slamGapMs } from './judge.js';

export const REPLAY_CUTS = ['side', 'top', 'head', 'feet'];

// 着地(0秒)の少し前から、床を打って立つまでの一連の動きを、4つの角度でつないで見せる
export function replayPlan(judge, levelIndex) {
  const startSec = -0.4;
  const endSec = judge === 'miss' ? 0.9 : slamGapMs(levelIndex) / 1000 + 0.4;
  const timeScale = judge === 'perfect' ? 0.4 : 0.6;
  const totalSec = (endSec - startSec) / timeScale;
  return { startSec, endSec, timeScale, totalSec, cutSec: totalSec / REPLAY_CUTS.length };
}

export function cutAt(elapsedSec, plan) {
  if (elapsedSec > plan.totalSec) return null;
  elapsedSec = Math.max(0, elapsedSec);
  const i = Math.min(REPLAY_CUTS.length - 1, Math.floor(elapsedSec / plan.cutSec));
  return { cut: REPLAY_CUTS[i], sceneTimeSec: plan.startSec + elapsedSec * plan.timeScale };
}
