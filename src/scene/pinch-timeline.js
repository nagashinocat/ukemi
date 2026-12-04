// 人生のピンチ編：ある瞬間の主人公と「ぶつかってくるもの」の位置・ポーズ（プレイ・リプレイ・動画で共通）
// s: ぶつかる瞬間からの秒（ぶつかる前は負）。主人公はぶつかる瞬間に原点（z=0）にいる。
import { PINCH } from '../pinch.js';
import { rollDurSec } from './timeline.js';
import { rollKeys } from './ukemi-roll.js';
import { TACHIAI_SEC } from './creatures.js';

// 巨大ロボ：右肩から主人公へ腕をまっすぐ向け、その先から拳を発射する
const ROBOT_SHOULDER = [10, 25.5, 70]; // 全身が見えるように遠くに立つ
const ROBOT_TARGET = [0, 1.2, 0.9];
const ROBOT_ARM = 13; // 肩から拳の付け根まで（m）
export const ROBOT = (() => {
  const d = ROBOT_TARGET.map((v, k) => v - ROBOT_SHOULDER[k]);
  const len = Math.hypot(...d);
  const dir = d.map((v) => v / len);
  return { shoulder: ROBOT_SHOULDER, target: ROBOT_TARGET, dir, armLen: ROBOT_ARM, launch: ROBOT_SHOULDER.map((v, k) => v + dir[k] * ROBOT_ARM), flySec: 1.6 };
})();

const BULL_CHARGE_SEC = 1.1; // 地面をかいてから突進するまで（突進は1.1秒）

export const STAIRS_TOP_Z = -3.2;
const ROLL_END_Z = 2 * Math.PI * 0.3; // 受け身1回で前に進む距離（ukemi-roll.js と同じ）
const SPIN_SEC = 0.18; // なぜか回って受け身しやすい向きを向く時間
// 受け身は、前へ倒れかけた形（体が前に50度ほど傾いたところ）から入る。いったん直立に戻らないように
const ENTRY_T = 0.12;
const ENTRY_Z = rollKeys(ENTRY_T).rootPos[2];
// 受け身の進み具合 u（0〜1）→ 受け身の形の t。入りを飛ばした分を床を打つ（t=0.8）までに詰める
const rollT = (u) => (u < 0.8 ? ENTRY_T + (u * (0.8 - ENTRY_T)) / 0.8 : u);
const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
const P = (i) => PINCH[i];

// 押されて転がる向き：前（+Z）から来たら -Z、それ以外は +Z
export const pushSign = (i) => (P(i).from === 'front' ? -1 : 1);

// マンホール：穴の深さ（m）と、穴の縁から底まで落ちる秒（自由落下）
export const MANHOLE_DEPTH = 3.4;
const MANHOLE_FALL_SEC = Math.sqrt((2 * MANHOLE_DEPTH) / 9.8);

// ぶつかる前の向き。合格発表だけ掲示板（+X）を見ていて、「落ちた…」と崩れながら前（+Z）へ向き直る
const preYaw = (i, s = 0) => {
  if (P(i).id !== 'exam') return 0;
  const k = Math.min(1, Math.max(0, (s + 0.5) / 0.5));
  return (Math.PI / 2) * (1 - k * k * (3 - 2 * k));
};

function before(s, i) {
  const id = P(i).id;
  if (id === 'stairs') {
    // 階段の上を歩いて、踏み外して転げ落ちる
    // 階段（13段・高さ3m）は z=-3.2 の上の段から z=0 の下まで続く
    if (s < -0.6) return { pose: 'walk', t: s, y: 3, z: STAIRS_TOP_Z + (s + 0.6) * 1.2 };
    const u = (s + 0.6) / 0.6;
    return { pose: 'fall', t: s, y: 3 * (1 - u * u), z: STAIRS_TOP_Z * (1 - u) };
  }
  if (id === 'banana' || id === 'ice') {
    if (s > -0.3) return { pose: 'slip', t: 1 + s / 0.3, y: 0, z: s * 1.2 };
    return { pose: 'walk', t: s, y: 0, z: s * 1.2 };
  }
  if (id === 'manhole') {
    // 蓋のないマンホールへ歩いていき、踏み外して、まっすぐ下へ落ちる（自由落下）
    if (s < -MANHOLE_FALL_SEC) return { pose: 'walk', t: s, y: 0, z: (s + MANHOLE_FALL_SEC) * 1.2 - 1.0 };
    const u = (s + MANHOLE_FALL_SEC) / MANHOLE_FALL_SEC;
    return { pose: 'trip', t: Math.min(1, u * 1.5), y: -MANHOLE_DEPTH * u * u, z: -1.0, groundY: -MANHOLE_DEPTH }; // 前へ傾くので、足は穴の手前寄り // 前のめりのまま落ちて、底で受け身へ
  }
  if (id === 'exam') {
    // 番号を探して…落ちた…と崩れ落ちる
    if (s > -0.5) return { pose: 'trip', t: 1 + s / 0.5, y: 0, z: 0 };
    return { pose: 'stand', t: 0, y: 0, z: 0 };
  }
  if (P(i).from === 'back') return { pose: 'walk', t: s, y: 0, z: s * 1.0 }; // 後ろから来るのに気づいていない
  return { pose: 'stand', t: 0, y: 0, z: 0 };
}

export function pinchHeroAt(s, outcome, i) {
  const st = heroAt(s, outcome, i);
  // マンホールは穴の底で受け身をとる
  if (P(i).id === 'manhole' && s >= 0) return { ...st, y: st.y - MANHOLE_DEPTH, groundY: -MANHOLE_DEPTH };
  return st;
}

function heroAt(s, outcome, i) {
  const dir = pushSign(i);
  const yaw0 = preYaw(i);
  if (s < 0) {
    const b = before(s, i);
    return { ...b, yaw: preYaw(i, s), worldZ: b.z, opts: {} };
  }
  if (outcome === 'miss') {
    if (P(i).from === 'self') return { pose: 'splat', t: s, y: 0, z: 0, yaw: yaw0, worldZ: 0, opts: {} };
    // 押される向きに吹っ飛んで、べちゃっ
    const dist = 2.5 + P(i).blow;
    const FLY = 0.45;
    if (s < FLY) {
      const u = s / FLY;
      return { pose: 'fall', t: s, y: 1.6 * 4 * u * (1 - u), z: dir * dist * u, yaw: 0, worldZ: dir * dist * u, opts: {} };
    }
    return { pose: 'splat', t: s - FLY, y: 0, z: dir * dist, yaw: 0, worldZ: dir * dist, opts: {} };
  }
  const target = dir > 0 ? 0 : Math.PI;
  const total = target - yaw0; // なぜか受け身しやすい向きへ向く（前から来たら半回転、後ろから・自分で転ぶときは回らない）
  const fly = P(i).fly;
  const blow = P(i).blow;
  if (s < fly) {
    // 横に吹っ飛びながら1回転
    const u = s / fly;
    const yaw = target - total * (1 - ease(u * 1.4));
    // 前のめりに倒れ込みながら飛ぶ
    return { pose: 'trip', t: Math.min(1, u * 1.6), y: (0.5 + 0.12 * blow) * 4 * u * (1 - u), z: 0, yaw, baseZ: dir * blow * u, worldZ: dir * blow * u, opts: {} };
  }
  const r = s - fly;
  const yaw = fly > 0 ? target : target - total * (1 - ease(r / SPIN_SEC));
  const dur = rollDurSec(i);
  if (r < dur) return { pose: 'roll', t: rollT(r / dur), y: 0, z: -ENTRY_Z, yaw, baseZ: dir * blow, worldZ: dir * (blow + (r / dur) * (ROLL_END_Z - ENTRY_Z)), opts: {} };
  const post = r - dur;
  const z = ROLL_END_Z - ENTRY_Z;
  const wz = dir * (blow + z);
  if (outcome === 'perfect') return { pose: 'heroPose', t: post, y: 0, z, yaw: target, worldZ: wz, baseZ: dir * blow, opts: { worldYaw: target } };
  return { pose: 'stagger', t: Math.min(1, post / 0.8), y: 0, z, yaw: target, baseZ: dir * blow, worldZ: wz, opts: {} };
}

// ぶつかってくるものの「当たる面（先頭）」の位置（世界の座標）。self の段階はその場に置いてあるだけ
// 形を作る側は、この位置に先頭が来るように置く
export function pinchObjectAt(s, i) {
  const id = P(i).id;
  const a = -s; // ぶつかるまでの残り秒（ぶつかったあとは負）
  switch (id) {
    case 'ball': {
      if (s < -0.5) return { x: 0, y: 0.2, z: 25 };
      if (s < 0) return { x: 0, y: 1.4, z: 0.5 + 24.5 * (a / 0.5) };
      return { x: 0, y: Math.max(0.2, 1.4 + 3 * s - 5 * s * s), z: 0.5 + 6 * s };
    }
    case 'bike': return s < 0 ? { x: 0, y: 0, z: 0.6 + 7 * a } : { x: 0, y: 0, z: 0.6 - 1.5 * (1 - Math.exp(-3 * s)) };
    case 'bull': {
      // 遠くで前足で地面をかいて構え → 頭を下げて突進
      if (s >= 0) return { x: 0, y: 0, z: 0.5 - 1.2 * (1 - Math.exp(-4 * s)) };
      if (a > BULL_CHARGE_SEC) return { x: 0, y: 0, z: 0.5 + 12 * BULL_CHARGE_SEC, pawing: true };
      return { x: 0, y: 0, z: 0.5 + 12 * a, charging: true };
    }
    case 'sumo': {
      // 土俵の上で仕切って、立ち合いで一気に前へ（だんだん速く）
      if (s >= 0) return { x: 0, y: 0, z: 0.6 - 0.6 * (1 - Math.exp(-4 * s)) };
      if (a > TACHIAI_SEC) return { x: 0, y: 0, z: 3.2, shikiri: true };
      return { x: 0, y: 0, z: 0.6 + 2.6 * (1 - Math.pow(1 - a / TACHIAI_SEC, 1.6)), charging: true };
    }
    case 'truck': return s < 0 ? { x: 0, y: 0, z: -0.5 - 20 * a } : { x: 0, y: 0, z: -0.5 + 2.5 * (1 - Math.exp(-3 * s)) };
    case 'trolley': return s < 0 ? { x: 0, y: 0, z: -0.6 - 15 * a } : { x: 0, y: 0, z: -0.6 + 2 * (1 - Math.exp(-4 * s)) };
    case 'train': return s < 0 ? { x: 0, y: 0, z: a > 0.5 ? -4.6 : -0.6 - 8 * a } : { x: 0, y: 0, z: -0.6 + 1.2 * (1 - Math.exp(-4 * s)) };
    case 'meteor': return s <= 0 ? { x: 0, y: 1 + 60 * a, z: 0.5 + 20 * a } : { x: 0, y: -1.5, z: 0.5, gone: true };
    case 'robot': {
      // ロケットパンチ：腕の先についている拳が発射され、だんだん速く飛んでくる（返すのは拳の当たる面）
      if (s >= 0) return { x: 0, y: 1.2, z: 0.9 - 0.8 * (1 - Math.exp(-5 * s)) };
      if (a > ROBOT.flySec) return { x: ROBOT.launch[0], y: ROBOT.launch[1], z: ROBOT.launch[2], armed: true };
      const u = Math.pow(1 - a / ROBOT.flySec, 1.7);
      const [lx, ly, lz] = ROBOT.launch, [tx, ty, tz] = ROBOT.target;
      return { x: lx + (tx - lx) * u, y: ly + (ty - ly) * u, z: lz + (tz - lz) * u, flying: true };
    }
    case 'slap': {
      // 彼女が歩いてきて、止まって、ビンタ
      const f = P(i).fallSec;
      const walkEnd = -1.2;
      if (s < walkEnd) { const u = (s + f) / (f + walkEnd); return { x: 0, y: 0, z: 4 - 3.25 * u, walking: true }; }
      return { x: 0, y: 0, z: 0.75, slap: Math.min(1, Math.max(0, (s + 0.25) / 0.25)) };
    }
    default: return { x: 0, y: 0, z: 0, fixed: true };
  }
}
