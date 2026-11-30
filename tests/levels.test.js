import { test, expect } from 'vitest';
import { LEVELS } from '../src/levels.js';

test('9段階で2階から始まり月が最後', () => {
  expect(LEVELS).toHaveLength(9);
  expect(LEVELS.map((l) => l.name)).toEqual([
    '2階', '学校の屋上', 'ビル', '東京タワー', 'スカイツリー', '富士山', '飛行機', '宇宙ステーション', '月',
  ]);
});

test('落下時間は高くなるほど長い', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    expect(LEVELS[i].fallSec).toBeGreaterThan(LEVELS[i - 1].fallSec);
  }
  expect(LEVELS[0].fallSec).toBe(1.6);
  expect(LEVELS[8].fallSec).toBe(3.8);
});
