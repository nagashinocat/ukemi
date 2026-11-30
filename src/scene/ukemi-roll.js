import * as THREE from 'three';
import { lerpBones, smooth } from './pose.js';

// 右前回り受け身
// 参考：鹿屋体育大学紀要 第61号「前回り受身シート」（右手小指→右肘外側→右肩→背中→左腰、顎を左肩、左手で打つ）
//       パルクールのショルダーロール（片方の肩から反対の腰へ背中を斜めに転がる、つま先から着地して沈み込む）
//
// 体を右へ ROLL_TILT_DEG 傾けて「右肩→左腰」の線を進む向きにそろえ、地面と平行な軸で前へ1回転する。

export const ROLL_TILT_DEG = 40;
export const STAND = { RightArm: [0, 0, 75], LeftArm: [0, 0, -75] };

const CURL = {
  Spine: [15, 0, -5], Spine1: [15, 0, -8], Spine2: [15, 0, -20],
  Neck: [45, 40, -30], Head: [20, 35, -32],
};

// alpha: 前への回転角、tilt: 体の傾き（右肩を前へ）
const KEYS = [
  // つま先から着地、膝と股関節を曲げて沈み込み始める
  { t: 0, alpha: 0, tilt: 0, bones: {
    Spine: [8, 0, 0], Spine1: [5, 0, 0],
    RightUpLeg: [-35, 0, 0], LeftUpLeg: [-35, 0, 0], RightLeg: [55, 0, 0], LeftLeg: [55, 0, 0],
    RightFoot: [25, 0, 0], LeftFoot: [25, 0, 0],
    RightArm: [0, 40, 40], LeftArm: [0, -40, -40],
  } },
  // 前に倒れ込み、右腕で輪を作って右手小指から床へ。左手も床へ。顎を左肩へ
  { t: 0.15, alpha: 60, tilt: 20, bones: {
    ...CURL,
    RightUpLeg: [-60, 0, 0], LeftUpLeg: [-60, 0, 0], RightLeg: [70, 0, 0], LeftLeg: [70, 0, 0],
    RightArm: [0, 80, -30], RightForeArm: [0, 30, 0], RightHand: [0, 0, 20],
    LeftArm: [0, -80, -10], LeftForeArm: [0, -10, 0],
  } },
  // 右肘の外側 → 右肩が床へ。体は右肩の方向に斜め
  { t: 0.3, alpha: 125, tilt: ROLL_TILT_DEG, bones: {
    ...CURL,
    RightUpLeg: [-90, 0, 0], LeftUpLeg: [-90, 0, 0], RightLeg: [110, 0, 0], LeftLeg: [110, 0, 0],
    RightArm: [0, 80, -30], RightForeArm: [0, 40, 0],
    LeftArm: [0, -80, -50], LeftForeArm: [0, -40, 0],
  } },
  // 右肩 → 左腰の対角線で背中を転がる。背中は丸く、脚は抱え込む
  { t: 0.5, alpha: 215, tilt: ROLL_TILT_DEG, bones: {
    ...CURL,
    RightUpLeg: [-120, 0, 0], LeftUpLeg: [-110, 0, 0], RightLeg: [130, 0, 0], LeftLeg: [130, 0, 0],
    RightArm: [0, 80, 40], RightForeArm: [0, 30, 0],
    LeftArm: [0, -60, -50], LeftForeArm: [0, -20, 0],
  } },
  // 左腰が床へ。左脚を尻の下へ折りたたみ、右足は膝を立てる
  { t: 0.7, alpha: 305, tilt: ROLL_TILT_DEG, bones: {
    ...CURL,
    RightUpLeg: [-110, 0, 0], RightLeg: [110, 0, 0],
    LeftUpLeg: [-90, 0, 10], LeftLeg: [60, 0, 0],
    RightArm: [0, 60, 50], LeftArm: [0, -30, 10], LeftForeArm: [0, -40, 0],
  } },
  // 左手で床を打つ
  { t: 0.8, alpha: 315, tilt: 45, bones: {
    Spine: [10, 0, -10], Spine1: [10, 0, -10], Neck: [25, 15, -10], Head: [10, 15, -10],
    RightUpLeg: [-100, 0, 0], RightLeg: [100, 0, 0],
    LeftUpLeg: [-50, 0, 40], LeftLeg: [150, 0, 0], LeftFoot: [30, 0, 0],
    RightArm: [0, 50, 50], LeftArm: [0, 40, -30], LeftForeArm: [0, 0, -10], LeftHand: [0, 0, -30],
  } },
  // 片膝立ちから立ち上がる
  { t: 1, alpha: 360, tilt: 0, bones: { ...STAND } },
];

export const ROLL_KEY_TIMES = KEYS.map((k) => k.t);

const RX = new THREE.Quaternion();
const RZ = new THREE.Quaternion();
const AX = new THREE.Vector3(1, 0, 0);
const AZ = new THREE.Vector3(0, 0, 1);

export function rollKeys(t) {
  const tt = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < KEYS.length - 2 && tt > KEYS[i + 1].t) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const k = smooth((tt - a.t) / (b.t - a.t));
  const alpha = a.alpha + (b.alpha - a.alpha) * k;
  const tilt = a.tilt + (b.tilt - a.tilt) * k;
  RX.setFromAxisAngle(AX, alpha * Math.PI / 180);
  RZ.setFromAxisAngle(AZ, -tilt * Math.PI / 180);
  return {
    bones: lerpBones(a.bones, b.bones, k),
    rootQuat: RX.clone().multiply(RZ),
    rootPos: [0, 0, (alpha * Math.PI / 180) * 0.3],
  };
}
