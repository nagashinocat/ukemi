import { stages } from './mode.js';

// 今のモードの中での進み具合（最初の段階 0 → 最後の段階 1）で決める
const lerp = (a, b, levelIndex) => Math.round(a + (b - a) * (levelIndex / (stages().length - 1)));

export function windowFor(levelIndex) {
  return { landingMs: lerp(180, 70, levelIndex), slamMs: lerp(80, 35, levelIndex) };
}

export function slamGapMs(levelIndex) {
  return lerp(720, 500, levelIndex);
}

// 1回目：着地の瞬間
export function judgeLanding(tapMs, impactMs, levelIndex) {
  return Math.abs(tapMs - impactMs) <= windowFor(levelIndex).landingMs ? 'hit' : 'miss';
}

// 2回目：床を打つ瞬間
export function judgeSlam(tapMs, slamMs, levelIndex) {
  return Math.abs(tapMs - slamMs) <= windowFor(levelIndex).slamMs ? 'perfect' : 'good';
}
