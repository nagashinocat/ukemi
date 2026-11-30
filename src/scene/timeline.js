import { LEVELS } from '../levels.js';
import { slamGapMs } from '../judge.js';

// 本当の高さ（メーター表示用）と、画面の中で落とす高さ
export const REAL_M = [6, 15, 60, 333, 634, 3776, 10000, 400000, 384400000];
const VISUAL_TOP = [6, 15, 60, 333, 634, 3776, 10000, 30000, 60000];
const ROLL_END_Z = 2 * Math.PI * 0.3; // 受け身1回転で前に進む距離（ukemi-roll.js と同じ）

const LAST = LEVELS.length - 1;

export function rollDurSec(levelIndex) {
  return slamGapMs(levelIndex) / 1000 / 0.8;
}

// 1万mより下は見た目どおり。それより上は、本当の高さ（宇宙・月）へ指数的につなぐ
const JOIN_M = 10000;
function realFromVisual(visual, top, real) {
  if (real <= top || visual <= JOIN_M) return visual;
  const frac = (visual - JOIN_M) / (top - JOIN_M);
  return JOIN_M * Math.pow(real / JOIN_M, frac);
}

// s: 着地からの秒（落下中は負）。visual: 画面の高さ(m)、real: 表示する本当の高さ(m)
// 落ち始めから 0m まで同じ落ち方（加速し続ける）。途中で速さを変えない
export function heroAltitude(s, levelIndex) {
  const f = LEVELS[levelIndex].fallSec;
  const top = VISUAL_TOP[levelIndex];
  const ss = Math.min(0, Math.max(-f, s));
  const u = (ss + f) / f;
  const visual = top * (1 - u * u);
  return { visual, real: realFromVisual(visual, top, REAL_M[levelIndex]), phase: 'fall' };
}

// その瞬間の主人公のポーズと位置。プレイ中もリプレイも同じものを使う
export function heroStateAt(s, outcome, levelIndex) {
  if (s < 0) return { pose: 'fall', t: s, y: heroAltitude(s, levelIndex).visual, z: 0 };
  if (outcome === 'miss') return { pose: 'splat', t: s, y: 0, z: 0 };
  const dur = rollDurSec(levelIndex);
  if (s < dur) return { pose: 'roll', t: s / dur, y: 0, z: 0 };
  if (outcome === 'perfect') return { pose: 'heroPose', t: s - dur, y: 0, z: ROLL_END_Z };
  return { pose: 'stagger', t: Math.min(1, (s - dur) / 0.8), y: 0, z: ROLL_END_Z };
}
