import { rollDurSec, preRollSec } from './scene/timeline.js';

export const REPLAY_CUTS = ['side', 'top', 'head', 'feet'];

// 受け身の一連の動き（着地の少し前 → 立ち上がるまで）を、4つの角度でまるごと4回見せる
export function replayPlan(judge, levelIndex) {
  const startSec = -0.3;
  const endSec = judge === 'miss' ? 0.8 : preRollSec(levelIndex) + rollDurSec(levelIndex) + 0.25;
  const timeScale = judge === 'perfect' ? 0.5 : 0.7;
  const cutSec = (endSec - startSec) / timeScale;
  return { startSec, endSec, timeScale, cutSec, totalSec: cutSec * REPLAY_CUTS.length };
}

export function cutAt(elapsedSec, plan) {
  if (elapsedSec > plan.totalSec) return null;
  const e = Math.max(0, elapsedSec);
  const i = Math.min(REPLAY_CUTS.length - 1, Math.floor(e / plan.cutSec));
  const inCut = Math.min(plan.cutSec, e - i * plan.cutSec);
  return { cut: REPLAY_CUTS[i], sceneTimeSec: plan.startSec + inCut * plan.timeScale };
}
