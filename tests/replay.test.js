import { test, expect } from 'vitest';
import { REPLAY_CUTS, replayPlan, cutAt } from '../src/replay.js';
import { slamGapMs } from '../src/judge.js';

test('カットは 横 → 上 → 頭側 → 脚側', () => {
  expect(REPLAY_CUTS).toEqual(['side', 'top', 'head', 'feet']);
});

test('着地の少し前から、床を打って立つまでを映す', () => {
  const p = replayPlan('good', 0);
  expect(p.startSec).toBe(-0.4);
  expect(p.endSec).toBeCloseTo(slamGapMs(0) / 1000 + 0.4);
  expect(p.totalSec).toBeCloseTo((p.endSec - p.startSec) / p.timeScale);
  expect(p.cutSec).toBeCloseTo(p.totalSec / 4);
});

test('完璧のときはさらにスロー', () => {
  expect(replayPlan('perfect', 0).timeScale).toBeLessThan(replayPlan('good', 0).timeScale);
  expect(replayPlan('perfect', 0).totalSec).toBeGreaterThan(replayPlan('good', 0).totalSec);
});

test('各カットは 0.5〜1秒くらい', () => {
  for (const j of ['perfect', 'good', 'miss']) {
    for (const lv of [0, 8]) {
      const c = replayPlan(j, lv).cutSec;
      expect(c).toBeGreaterThanOrEqual(0.45);
      expect(c).toBeLessThanOrEqual(1.1);
    }
  }
});

test('経過時間からカットと場面の時刻を出す', () => {
  const p = replayPlan('good', 0);
  expect(cutAt(0, p)).toEqual({ cut: 'side', sceneTimeSec: -0.4 });
  expect(cutAt(p.cutSec + 0.01, p).cut).toBe('top');
  expect(cutAt(p.cutSec * 3 + 0.01, p).cut).toBe('feet');
  expect(cutAt(p.totalSec * 0.5, p).sceneTimeSec).toBeCloseTo((p.startSec + p.endSec) / 2);
  expect(cutAt(p.totalSec + 0.01, p)).toBeNull();
});

test('失敗はべちゃっのあとまで映す', () => {
  const p = replayPlan('miss', 0);
  expect(p.startSec).toBe(-0.4);
  expect(p.endSec).toBe(0.9);
});

test('始まる直前（経過時間がわずかにマイナス）でも最初のカット', () => {
  const p = replayPlan('good', 0);
  expect(cutAt(-0.01, p)).toEqual({ cut: 'side', sceneTimeSec: -0.4 });
});
