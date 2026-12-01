import { test, expect } from 'vitest';
import * as THREE from 'three';
import { sideCamera, snapSideCamera } from '../src/scene/camera.js';

test('高い所から一気に着地しても、着地の直後にカメラが主人公を映している', () => {
  const cam = new THREE.PerspectiveCamera(45, 0.46, 0.1, 1000);
  snapSideCamera(cam, 300, 0);
  sideCamera(cam, 300, 0, 'fall', 1 / 60);
  sideCamera(cam, 0, 0, 'ground', 1 / 60); // 着地した最初のフレーム
  expect(cam.position.y).toBeLessThan(5);
  // 主人公（原点付近）が画面の中に入っている
  cam.updateMatrixWorld();
  const p = new THREE.Vector3(0, 0.6, 0.3).project(cam);
  expect(Math.abs(p.x)).toBeLessThan(1);
  expect(Math.abs(p.y)).toBeLessThan(1);
});

test('着地のあとは受け身に寄っていくが、急にはとばない', () => {
  const cam = new THREE.PerspectiveCamera(45, 0.46, 0.1, 1000);
  snapSideCamera(cam, 0.5, 0);
  sideCamera(cam, 0, 0, 'fall', 1 / 60);
  const before = cam.position.clone();
  sideCamera(cam, 0, 0, 'ground', 1 / 60);
  expect(cam.position.distanceTo(before)).toBeLessThan(0.6);
});
