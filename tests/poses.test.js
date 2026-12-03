import { test, expect } from 'vitest';
import * as THREE from 'three';
import { POSES } from '../src/scene/poses.js';

test('決めポーズはこっち（カメラのある -X 側）を向く', () => {
  const q = POSES.heroPose(1).rootQuat;
  const face = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  expect(face.x).toBeCloseTo(-1, 3);
  expect(face.z).toBeCloseTo(0, 3);
});

test('振り向きは始めはまだ進む向き', () => {
  const face = new THREE.Vector3(0, 0, 1).applyQuaternion(POSES.heroPose(0).rootQuat);
  expect(face.z).toBeCloseTo(1, 3);
});

test('後ろ向きに転がったあと（外側で半回転）でも、決めポーズはこっち（-X）を向く', () => {
  const outer = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const q = outer.multiply(POSES.heroPose(1, { worldYaw: Math.PI }).rootQuat);
  const face = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  expect(face.x).toBeCloseTo(-1, 3);
});

test('歩く・すべる・つまずくのポーズがある', () => {
  for (const n of ['walk', 'slip', 'trip', 'stand']) {
    const p = POSES[n](0.5);
    expect(p.bones).toBeTruthy();
  }
  // すべっても、つまずいても前へ倒れる（そのまま前回り受け身へ）
  const slip = new THREE.Vector3(0, 1, 0).applyQuaternion(POSES.slip(1).rootQuat);
  const fwd = new THREE.Vector3(0, 1, 0).applyQuaternion(POSES.trip(1).rootQuat);
  expect(slip.z).toBeGreaterThan(0.3);
  expect(fwd.z).toBeGreaterThan(0.3);
});
