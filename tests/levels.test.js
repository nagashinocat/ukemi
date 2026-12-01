import { test, expect } from 'vitest';
import { LEVELS } from '../src/levels.js';

test('22段階で2階から始まり月が最後', () => {
  expect(LEVELS.map((l) => l.name)).toEqual([
    '2階', '学校の屋上', 'ナイアガラの滝', 'ピサの斜塔', 'ビル', '自由の女神', 'ビッグ・ベン',
    'ギザの大ピラミッド', 'エッフェル塔', '東京タワー', 'エンパイア・ステート・ビル', 'スカイツリー',
    'ブルジュ・ハリファ', 'エンジェルフォール', '富士山', 'エベレスト', '飛行機', '成層圏',
    '宇宙の入口', '宇宙ステーション', '静止衛星', '月',
  ]);
});

test('本当の高さも画面の高さも、だんだん高くなる', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    expect(LEVELS[i].realM).toBeGreaterThan(LEVELS[i - 1].realM);
    expect(LEVELS[i].visualTop).toBeGreaterThan(LEVELS[i - 1].visualTop);
  }
  expect(LEVELS.find((l) => l.id === 'niagara').realM).toBe(51);
  expect(LEVELS.at(-1).realM).toBe(384400000);
});

test('1万mまでは画面の高さ＝本当の高さ', () => {
  for (const l of LEVELS) if (l.realM <= 10000) expect(l.visualTop).toBe(l.realM);
});

test('落下時間は高くなるほど長く、2階1.6秒〜月4.0秒', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    expect(LEVELS[i].fallSec).toBeGreaterThan(LEVELS[i - 1].fallSec);
  }
  expect(LEVELS[0].fallSec).toBe(1.6);
  expect(LEVELS.at(-1).fallSec).toBe(4);
});

test('id は重ならない', () => {
  expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
});
