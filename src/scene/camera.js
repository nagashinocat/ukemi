import * as THREE from 'three';

const target = new THREE.Vector3();
const desired = new THREE.Vector3();
const look = new THREE.Vector3();
let shakeAmt = 0;
let lastPhase = null;

// 遊んでいる間の真横カメラ（主人公の右側 = -X から見る。主人公は画面右へ進む）
// heroY: 画面上の高さ、phase: 'fall' | 'ground'
export function sideCamera(camera, heroY, heroZ, phase, dt) {
  // 着地した瞬間：空の上に残ったカメラが遅れて降りてこないよう、まず地面の高さの「落下中の構図」にそろえる
  if (phase === 'ground' && lastPhase !== 'ground') {
    lastPhase = 'ground';
    sideCamera(camera, 0, heroZ, 'fall', 0);
    lastPhase = 'ground';
  }
  lastPhase = phase;
  if (phase === 'fall') {
    // 主人公にぴったりついていく（少し見下ろして、地面が少しでも早く見えるように）
    const cy = Math.max(1.4, heroY + 0.4);
    desired.set(-12, cy + 2.2, heroZ + 0.4);
    look.set(0, cy - 1.2, heroZ + 0.4);
  } else {
    // 着地のあと：受け身が見やすいように寄る
    desired.set(-7.5, 1.8, heroZ + 0.6);
    look.set(0, 1.2, heroZ + 0.6);
  }
  const k = phase === 'fall' ? 1 : 1 - Math.exp(-dt * 6);
  camera.position.lerp(desired, k);
  target.lerp(look, k);
  camera.lookAt(target);
}

export function snapSideCamera(camera, heroY, heroZ) {
  sideCamera(camera, heroY, heroZ, 'fall', 0);
}

// リプレイ：横 → 上 → 頭側 → 脚側
const OFFSETS = {
  side: new THREE.Vector3(-3.6, 0.6, 0.2),
  top: new THREE.Vector3(0.01, 4.2, 0.3),
  head: new THREE.Vector3(0.4, 0.5, 3.6),
  feet: new THREE.Vector3(-0.4, 0.5, -3.6),
};
export function replayCamera(camera, cut, center) {
  camera.position.copy(center).add(OFFSETS[cut]);
  target.copy(center);
  camera.lookAt(center);
}

export function shake(camera, strength) {
  shakeAmt = Math.max(shakeAmt, strength);
}

export function applyShake(camera, dt) {
  if (shakeAmt <= 0.001) return;
  camera.position.x += (Math.random() - 0.5) * shakeAmt;
  camera.position.y += (Math.random() - 0.5) * shakeAmt;
  camera.position.z += (Math.random() - 0.5) * shakeAmt;
  shakeAmt *= Math.exp(-dt * 9);
}
