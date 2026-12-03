import * as THREE from 'three';

// ポーズの書き方
//   bones: { 'RightArm': [x, y, z] } … 度。立ち姿勢（体の正面が +Z、左手側が +X、上が +Y）を基準にした回転
//     +X: 前に倒す（背骨を丸める / 太ももは後ろへ。太ももを前に上げるのは -X、膝を曲げるのは +X）
//     右腕: +Z で下ろす、+Y で前へ / 左腕: -Z で下ろす、-Y で前へ
//     頭: +X であごを引く、+Y で左を向く、-Z で左肩へ傾ける
//   rootQuat: 体全体の向き（THREE.Quaternion）、rootPos: [x, y, z]

// three.js の GLTFLoader は名前の ':' を消すので、どちらの形にも対応する
const PREFIX = /^mixamorig:?/;
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const V = new THREE.Vector3();
const D2R = Math.PI / 180;

// prefix: 骨の名前の頭（Mixamo なら mixamorig:）。onlyBones: 骨だけを集める（牛など名前に頭がないもの）
export function createRig(holder, model, prefix = PREFIX, onlyBones = false) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const bones = new Map();
  model.traverse((o) => {
    if (!prefix.test(o.name) || (onlyBones && !o.isBone)) return;
    const rel = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const restWorld = new THREE.Quaternion();
    rel.decompose(new THREE.Vector3(), restWorld, new THREE.Vector3());
    bones.set(o.name.replace(prefix, ''), { obj: o, restLocal: o.quaternion.clone(), restWorld });
  });
  return { holder, model, bones };
}

export function applyPose(rig, pose, { ground = false } = {}) {
  for (const [name, b] of rig.bones) {
    const d = pose.bones?.[name];
    if (!d) { b.obj.quaternion.copy(b.restLocal); continue; }
    E.set(d[0] * D2R, d[1] * D2R, d[2] * D2R, 'XYZ');
    Q.setFromEuler(E);
    // 基準姿勢の座標で回す: local = restLocal * (restWorld^-1 * delta * restWorld)
    const conj = b.restWorld.clone().invert().multiply(Q).multiply(b.restWorld);
    b.obj.quaternion.copy(b.restLocal).multiply(conj);
  }
  rig.holder.quaternion.copy(pose.rootQuat ?? Q.identity());
  const p = pose.rootPos ?? [0, 0, 0];
  rig.holder.position.set(p[0], p[1], p[2]);
  const s = pose.rootScale ?? [1, 1, 1];
  rig.holder.scale.set(s[0], s[1], s[2]);
  rig.holder.updateMatrixWorld(true);
  if (ground) {
    const h = contactHeights(rig);
    const min = Math.min(...Object.values(h));
    rig.holder.position.y -= min;
    rig.holder.updateMatrixWorld(true);
  }
}

const pos = (rig, name) => rig.bones.get(name).obj.getWorldPosition(new THREE.Vector3()).clone();
const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
const yOf = (p, r) => p.y - r;

// 体の各部位の「いちばん低い表面」の高さ（関節位置から太さを引いたもの）
export function contactHeights(rig) {
  const P = (n) => pos(rig, n);
  const headC = mid(P('Head'), P('HeadTop_End'));
  return {
    head: yOf(headC, 0.13),
    rightHand: yOf(P('RightHand'), 0.03),
    leftHand: yOf(P('LeftHand'), 0.03),
    rightForeArm: Math.min(yOf(P('RightForeArm'), 0.04), yOf(mid(P('RightForeArm'), P('RightHand')), 0.04)),
    leftForeArm: Math.min(yOf(P('LeftForeArm'), 0.04), yOf(mid(P('LeftForeArm'), P('LeftHand')), 0.04)),
    rightShoulder: yOf(P('RightArm'), 0.07),
    leftShoulder: yOf(P('LeftArm'), 0.07),
    back: Math.min(yOf(P('Spine2'), 0.11), yOf(P('Spine1'), 0.11), yOf(P('Spine'), 0.11)),
    hips: yOf(P('Hips'), 0.11),
    rightHip: yOf(P('RightUpLeg'), 0.09),
    leftHip: yOf(P('LeftUpLeg'), 0.09),
    rightKnee: yOf(P('RightLeg'), 0.05),
    leftKnee: yOf(P('LeftLeg'), 0.05),
    rightFoot: Math.min(yOf(P('RightFoot'), 0.06), yOf(P('RightToeBase'), 0.03)),
    leftFoot: Math.min(yOf(P('LeftFoot'), 0.06), yOf(P('LeftToeBase'), 0.03)),
  };
}

// 2つのポーズの補間
export function lerpBones(a, b, k) {
  const out = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[n] ?? [0, 0, 0];
    const y = b[n] ?? [0, 0, 0];
    out[n] = [0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * k);
  }
  return out;
}

export const smooth = (k) => k * k * (3 - 2 * k);
export { V as _scratch };
