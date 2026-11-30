import { LEVELS } from '../levels.js';
import { slamGapMs } from '../judge.js';

// 本当の高さ（メーター表示用）と、画面の中で落とす高さ
export const REAL_M = [6, 15, 60, 333, 634, 3776, 10000, 400000, 384400000];
const VISUAL_TOP = [6, 15, 60, 333, 634, 3776, 10000, 30000, 60000];
export const APPROACH_M = 8;
const ROLL_END_Z = 2 * Math.PI * 0.3; // 受け身1回転で前に進む距離（ukemi-roll.js と同じ）

const LAST = LEVELS.length - 1;

// 最後の 8m を落ちる時間。それまでの勢いのまま一気に落ちる。高いほど短い（速い）
export function approachSec(levelIndex) {
  return 0.6 + (0.35 - 0.6) * (levelIndex / LAST);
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
export function heroAltitude(s, levelIndex) {
  const f = LEVELS[levelIndex].fallSec;
  const top = VISUAL_TOP[levelIndex];
  const real = REAL_M[levelIndex];
  const ss = Math.min(0, Math.max(-f, s));
  if (top <= 20) {
    const u = (ss + f) / f;
    const visual = top * (1 - u * u);
    return { visual, real: real * (visual / top), phase: 'approach' };
  }
  const a = approachSec(levelIndex);
  if (ss < -a) {
    // 建物の横を加速しながら一気に落ちる（減速しない。地面が見えるところでカメラを切り替える）
    const u = (ss + f) / (f - a);
    const k = u * u;
    const visual = APPROACH_M + (top - APPROACH_M) * (1 - k);
    return {
      visual,
      real: realFromVisual(visual, top, real),
      phase: 'sky',
      skyProgress: k,
    };
  }
  // 最後の 8m：速いまま入って、さらに加速する
  const q = (ss + a) / a;
  const visual = APPROACH_M * (1 - (0.9 * q + 0.1 * q * q));
  return { visual, real: visual, phase: 'approach' };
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
