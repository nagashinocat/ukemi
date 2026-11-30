import { test, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { loadSkeleton } from './helpers/skeleton.js';
import { createRig, applyPose, contactHeights } from '../src/scene/pose.js';
import { rollKeys, ROLL_KEY_TIMES, ROLL_TILT_DEG } from '../src/scene/ukemi-roll.js';

let rig;
beforeAll(() => {
  const { root } = loadSkeleton();
  const holder = new THREE.Group();
  holder.add(root);
  rig = createRig(holder, root);
});

const at = (t) => {
  applyPose(rig, rollKeys(t), { ground: true });
  return contactHeights(rig);
};

test('調べた7つの瞬間がキーになっている', () => {
  expect(ROLL_KEY_TIMES).toEqual([0, 0.15, 0.3, 0.5, 0.7, 0.8, 1]);
});

test('回転軸は体の左右軸から斜めに傾いている（右肩→左腰）', () => {
  expect(ROLL_TILT_DEG).toBeGreaterThanOrEqual(25);
  // 回転の途中、体の右側（-X）が左側より先に下がっている＝右肩から入る
  applyPose(rig, rollKeys(0.3), { ground: true });
  const h = contactHeights(rig);
  expect(h.rightShoulder).toBeLessThan(h.leftShoulder);
});

test('受け身の間、頭は一度も床につかない', () => {
  for (let t = 0; t <= 1.0001; t += 0.02) {
    expect(at(t).head, `t=${t.toFixed(2)}`).toBeGreaterThan(0.05);
  }
});

test('つま先から着地する', () => {
  const h = at(0);
  expect(Math.min(h.rightFoot, h.leftFoot)).toBeLessThan(0.02);
  expect(h.rightHand).toBeGreaterThan(0.1);
});

test('接地する部位が 右手→右前腕→右肩→背中→左腰 の順に移る', () => {
  const order = ['rightHand', 'rightForeArm', 'rightShoulder', 'back', 'leftHip'];
  const seq = [];
  for (let t = 0.1; t <= 0.76; t += 0.01) {
    const h = at(t);
    const lowest = order.reduce((a, b) => (h[a] <= h[b] ? a : b));
    if (h[lowest] < 0.03 && seq[seq.length - 1] !== lowest) seq.push(lowest);
  }
  expect(seq).toEqual(order);
});

test('床を打つ瞬間(t=0.8)は左手が床にある', () => {
  expect(at(0.8).leftHand).toBeLessThan(0.03);
});

test('最後は立っている', () => {
  const h = at(1);
  expect(h.head).toBeGreaterThan(1.35);
  expect(Math.min(h.rightFoot, h.leftFoot)).toBeLessThan(0.03);
});
