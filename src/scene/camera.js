import * as THREE from 'three';

const target = new THREE.Vector3();
const desired = new THREE.Vector3();
const look = new THREE.Vector3();
let shakeAmt = 0;
let lastPhase = null;

// 遊んでいる間の真横カメラ（主人公の右側 = -X から見る。主人公は画面右へ進む）
// heroY: 画面上の高さ、phase: 'sky' | 'approach' | 'ground'
export function sideCamera(camera, heroY, heroZ, phase, dt) {
  if (phase === 'sky') {
    desired.set(-14, heroY + 1, heroZ);
    look.set(0, heroY, heroZ);
  } else {
    // 地面と主人公が両方入るように
    const dist = 9 + Math.min(heroY, 8) * 0.25;
    const cy = Math.max(1.1, heroY * 0.5 + 0.9, heroY - 1.2); // 8mより高い所では主人公を追う
    desired.set(-dist, cy + 0.6, heroZ + 0.6);
    look.set(0, cy, heroZ + 0.6);
  }
  // 空から地面の画面に変わる瞬間はカットで切り替える（なめらかに寄せると減速して見える）
  const cut = phase !== lastPhase;
  lastPhase = phase;
  const k = phase === 'sky' || cut ? 1 : 1 - Math.exp(-dt * 10);
  camera.position.lerp(desired, k);
  target.lerp(look, k);
  camera.lookAt(target);
}

export function snapSideCamera(camera, heroY, heroZ) {
  lastPhase = null;
  camera.position.set(-14, heroY + 1, heroZ);
  target.set(0, heroY, heroZ);
  camera.lookAt(target);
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
