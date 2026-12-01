import { test, expect } from 'vitest';
import { judgeLanding, judgeSlam, windowFor, slamGapMs } from '../src/judge.js';

test('幅と間隔は高くなるほど狭い', () => {
  expect(windowFor(0)).toEqual({ landingMs: 180, slamMs: 80 });
  expect(windowFor(21)).toEqual({ landingMs: 70, slamMs: 35 });
  expect(windowFor(10).landingMs).toBeLessThan(180);
  expect(windowFor(10).landingMs).toBeGreaterThan(70);
  expect(slamGapMs(0)).toBe(720);
  expect(slamGapMs(21)).toBe(500);
});

test('1回目：幅の中なら受け身に入れる', () => {
  expect(judgeLanding(1000, 1000, 0)).toBe('hit');
  expect(judgeLanding(820, 1000, 0)).toBe('hit');
  expect(judgeLanding(1180, 1000, 0)).toBe('hit');
  expect(judgeLanding(1181, 1000, 0)).toBe('miss');
  expect(judgeLanding(1100, 1000, 21)).toBe('miss');
});

test('2回目：ぴったりなら完璧、外れたら成功', () => {
  expect(judgeSlam(1720, 1720, 0)).toBe('perfect');
  expect(judgeSlam(1800, 1720, 0)).toBe('perfect');
  expect(judgeSlam(1640, 1720, 0)).toBe('perfect');
  expect(judgeSlam(1801, 1720, 0)).toBe('good');
  expect(judgeSlam(1760, 1720, 21)).toBe('good');
});
