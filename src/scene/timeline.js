import { LEVELS } from '../levels.js';
import { slamGapMs } from '../judge.js';
import { stages, modeId } from '../mode.js';

const ROLL_END_Z = 2 * Math.PI * 0.3; // 受け身1回転で前に進む距離（ukemi-roll.js と同じ）


// 着地（ぶつかる瞬間）から、手で床を打つまでの秒（吹っ飛ぶ時間も入れる）
export function slamSec(levelIndex) {
  return preRollSec(levelIndex) + slamGapMs(levelIndex) / 1000;
}

// ぶつかってから受け身に入るまで（人生のピンチ編で吹っ飛んでいる秒）
export function preRollSec(levelIndex) {
  return modeId() === 'pinch' ? stages()[levelIndex].fly : 0;
}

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
  const top = LEVELS[levelIndex].visualTop;
  const ss = Math.min(0, Math.max(-f, s));
  const u = (ss + f) / f;
  const visual = top * (1 - u * u);
  return { visual, real: realFromVisual(visual, top, LEVELS[levelIndex].realM), phase: 'fall' };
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
