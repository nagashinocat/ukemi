import { test, expect } from 'vitest';
import { REPLAY_CUTS, replayPlan, cutAt } from '../src/replay.js';
import { rollDurSec } from '../src/scene/timeline.js';

test('カットは 横 → 上 → 頭側 → 脚側', () => {
  expect(REPLAY_CUTS).toEqual(['side', 'top', 'head', 'feet']);
});

test('1カットで受け身をまるごと映す（着地の少し前から、立ち上がるまで）', () => {
  for (const lv of [0, 21]) {
    const p = replayPlan('good', lv);
    expect(p.startSec).toBeLessThan(0);
    expect(p.endSec).toBeGreaterThanOrEqual(rollDurSec(lv));
    expect(p.cutSec).toBeCloseTo((p.endSec - p.startSec) / p.timeScale);
    expect(p.totalSec).toBeCloseTo(p.cutSec * 4);
  }
});

test('4つの角度それぞれで、同じ受け身を始めから見せ直す', () => {
  const p = replayPlan('good', 0);
  for (let i = 0; i < 4; i++) {
    const begin = cutAt(i * p.cutSec + 0.001, p);
    expect(begin.cut).toBe(REPLAY_CUTS[i]);
    expect(begin.sceneTimeSec).toBeCloseTo(p.startSec, 2);
    const end = cutAt((i + 1) * p.cutSec - 0.001, p);
    expect(end.cut).toBe(REPLAY_CUTS[i]);
    expect(end.sceneTimeSec).toBeCloseTo(p.endSec, 2);
  }
});

test('少しスロー、完璧のときはさらにスロー', () => {
  expect(replayPlan('good', 0).timeScale).toBeLessThan(1);
  expect(replayPlan('perfect', 0).timeScale).toBeLessThan(replayPlan('good', 0).timeScale);
});

test('失敗は、べちゃっとつぶれるまでを4回', () => {
  const p = replayPlan('miss', 0);
  expect(p.startSec).toBeLessThan(0);
  expect(p.endSec).toBeGreaterThan(0.5);
});

test('最後まで見たら終わり', () => {
  const p = replayPlan('good', 0);
  expect(cutAt(p.totalSec + 0.01, p)).toBeNull();
});

test('始まる直前（経過時間がわずかにマイナス）でも最初のカット', () => {
  const p = replayPlan('good', 0);
  expect(cutAt(-0.01, p)).toEqual({ cut: 'side', sceneTimeSec: p.startSec });
});
