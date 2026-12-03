import * as THREE from 'three';
import { lerpBones, smooth } from './pose.js';
import { STAND } from './ukemi-roll.js';

const q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180));

// 落下中：手足をばたつかせる（t は経過秒をそのまま渡してよい。周期的）
function fall(t) {
  const w = Math.sin(t * Math.PI * 2 * 2.2);
  const w2 = Math.sin(t * Math.PI * 2 * 2.2 + 1.3);
  return {
    bones: {
      Spine: [-8, 0, 0], Neck: [-10, 0, 0], Head: [-10, 0, 0],
      RightArm: [0, 10 * w2, -20 + 25 * w], RightForeArm: [0, 20 + 15 * w2, 0],
      LeftArm: [0, -10 * w, 20 - 25 * w2], LeftForeArm: [0, -20 - 15 * w, 0],
      RightUpLeg: [-15 - 20 * w, 0, -8], RightLeg: [25 + 20 * w, 0, 0],
      LeftUpLeg: [-15 + 20 * w, 0, 8], LeftLeg: [25 - 20 * w, 0, 0],
      RightFoot: [20, 0, 0], LeftFoot: [20, 0, 0],
    },
  };
}

// 完璧のあとの決めポーズ（戦隊の名乗り風）
const HERO = {
  Spine: [-5, -10, 0], Spine2: [-5, -5, 0], Head: [-5, 20, 0],
  RightArm: [0, 15, -40], RightForeArm: [0, 0, 0], RightHand: [0, 0, -10],
  LeftArm: [0, -60, -60], LeftForeArm: [0, -110, 0],
  RightUpLeg: [-10, 0, -18], RightLeg: [15, 0, 0],
  LeftUpLeg: [0, 0, 14], LeftLeg: [0, 0, 0],
};
// 受け身から立ち上がったら、こっち（カメラ側 = -X）へ振り向いてポーズ
// worldYaw: 外側で回っている向き（人生のピンチ編で後ろ向きに転がったときは π）
function heroPose(t, { worldYaw = 0 } = {}) {
  const k = smooth(Math.min(1, t * 2.5));
  let end = -90 - (worldYaw * 180) / Math.PI;
  end = ((end + 540) % 360) - 180; // 近いほうへ回る
  return { bones: lerpBones(STAND, HERO, k), rootQuat: q(0, end * k, 0) };
}

// 歩く（t は秒。周期的）
function walk(t) {
  const w = Math.sin(t * Math.PI * 2 * 1.6);
  return {
    bones: {
      ...STAND,
      Spine: [4, 0, 0],
      RightUpLeg: [-25 * w, 0, 0], LeftUpLeg: [25 * w, 0, 0],
      RightLeg: [20 * Math.max(0, w), 0, 0], LeftLeg: [20 * Math.max(0, -w), 0, 0],
      RightArm: [0, -25 * w, 75], LeftArm: [0, -25 * w, -75],
    },
  };
}

// すべって前へつんのめる（足が後ろへ流れて、上半身が前へ。k: 0〜1）
function slip(k) {
  const e = smooth(Math.min(1, Math.max(0, k)));
  return {
    bones: lerpBones(walk(0).bones, {
      Spine: [30, 0, 0], Spine1: [10, 0, 0], Neck: [-20, 0, 0],
      RightUpLeg: [35, 0, 0], RightLeg: [40, 0, 0], LeftUpLeg: [10, 0, 0], LeftLeg: [20, 0, 0],
      RightArm: [0, 75, 25], LeftArm: [0, -75, -25],
    }, e),
    rootQuat: q(55 * e, 0, 0),
  };
}

// つまずいて前へ倒れかける（k: 0〜1）
function trip(k) {
  const e = smooth(Math.min(1, Math.max(0, k)));
  return {
    bones: lerpBones(walk(0).bones, {
      Spine: [25, 0, 0], Spine1: [10, 0, 0],
      RightUpLeg: [20, 0, 0], LeftUpLeg: [-45, 0, 0], LeftLeg: [50, 0, 0],
      RightArm: [0, 70, 10], LeftArm: [0, -70, -10],
    }, e),
    rootQuat: q(45 * e, 0, 0),
  };
}

// 成功：受け身のあと、前に2歩よろける
function stagger(t) {
  const s = Math.sin(t * Math.PI * 2);
  const k = 1 - t;
  return {
    bones: {
      Spine: [20 * k, 0, 6 * s * k], Spine1: [10 * k, 0, 0],
      RightArm: [0, 30 * k, 40 + 30 * s * k], LeftArm: [0, -30 * k, -40 + 30 * s * k],
      RightUpLeg: [-35 * Math.max(0, s) * k, 0, 0], RightLeg: [40 * Math.max(0, s) * k, 0, 0],
      LeftUpLeg: [-35 * Math.max(0, -s) * k, 0, 0], LeftLeg: [40 * Math.max(0, -s) * k, 0, 0],
    },
    rootPos: [0, 0, 0.6 * smooth(t)],
  };
}

// 失敗：べちゃっとうつ伏せで大の字。t=0 が地面にぶつかった瞬間
const SPLAT = {
  Spine: [-10, 0, 0], Neck: [-25, 20, 0], Head: [-15, 25, 0],
  RightArm: [0, 30, -50], RightForeArm: [0, 20, 0],
  LeftArm: [0, -30, 50], LeftForeArm: [0, -20, 0],
  RightUpLeg: [10, 0, -25], RightLeg: [20, 0, 0],
  LeftUpLeg: [10, 0, 25], LeftLeg: [10, 0, 0],
  RightFoot: [40, 0, 0], LeftFoot: [40, 0, 0],
};
function splat(t) {
  const k = smooth(Math.min(1, t / 0.12));
  // つぶれて少し跳ね返る
  const squash = 1 - 0.18 * Math.exp(-t * 9) * Math.cos(t * 40);
  return {
    bones: lerpBones(fall(0).bones, SPLAT, k),
    rootQuat: q(90 * k, 0, 0),
    rootScale: [1 + (1 - squash) * 0.5, squash, 1],
  };
}

export const POSES = { fall, heroPose, stagger, splat, walk, slip, trip, stand: () => ({ bones: STAND }) };
