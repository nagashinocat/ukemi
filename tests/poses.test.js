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
