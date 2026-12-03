import { test, expect, afterEach } from 'vitest';
import { PINCH } from '../src/pinch.js';
import { setMode, stages, modeId } from '../src/mode.js';
import { LEVELS } from '../src/levels.js';
import { windowFor, slamGapMs } from '../src/judge.js';
import { createGame } from '../src/game.js';
import { loadBest, saveBest } from '../src/record.js';
import { shareText } from '../src/share.js';

afterEach(() => setMode('fall'));

test('人生のピンチ編は15段階、最後は彼女のビンタ', () => {
  expect(PINCH.map((p) => p.name)).toEqual([
    'バナナの皮', '凍った道', 'マンホール', '階段', '満員電車の急ブレーキ', '合格発表', 'サッカーボール',
    '自転車', '牛', '力士', 'トラック', '暴走トロッコ', '隕石', '巨大ロボ', '彼女のビンタ',
  ]);
});

test('ピンチが来るまでの時間は少しずつ長く、ぶつかられたら吹っ飛ぶ（自分で転ぶときは飛ばない）', () => {
  for (let i = 1; i < PINCH.length; i++) expect(PINCH[i].fallSec).toBeGreaterThan(PINCH[i - 1].fallSec);
  for (const p of PINCH) {
    expect(['self', 'front', 'back', 'above']).toContain(p.from);
    expect('rolls' in p).toBe(false); // 受け身はいつも1回
    if (p.from === 'self') { expect(p.blow, p.id).toBe(0); expect(p.fly, p.id).toBe(0); }
    else { expect(p.blow, p.id).toBeGreaterThan(0); expect(p.fly, p.id).toBeGreaterThan(0); }
  }
});

test('決めぜりふ', () => {
  const by = Object.fromEntries(PINCH.map((p) => [p.id, p]));
  expect(by.truck.successLine).toBeUndefined();
  expect(by.exam.beforeLine).toContain('落ちた');
  expect(by.exam.successLine).toBeUndefined();
  expect(by.slap.beforeLine).toContain('記念日');
});

test('モードを切り替えると段階の一覧が変わる', () => {
  expect(modeId()).toBe('fall');
  expect(stages()).toBe(LEVELS);
  setMode('pinch');
  expect(modeId()).toBe('pinch');
  expect(stages()).toBe(PINCH);
});

test('判定の幅と間隔は、そのモードの最後の段階で一番きびしい', () => {
  setMode('pinch');
  expect(windowFor(PINCH.length - 1)).toEqual({ landingMs: 70, slamMs: 35 });
  expect(slamGapMs(PINCH.length - 1)).toBe(500);
  expect(windowFor(0)).toEqual({ landingMs: 180, slamMs: 80 });
});

test('ゲームの進行も、そのモードの段階を使う', () => {
  setMode('pinch');
  let clock = 0;
  const g = createGame({ now: () => clock });
  g.start();
  expect(g.impactMs()).toBe(PINCH[0].fallSec * 1000);
});

test('最高記録はモードごとに分かれる（落下編は今までの記録をそのまま使う）', () => {
  const m = new Map();
  const st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  saveBest(st, 5);
  expect(m.get('ukemi.best')).toBe('5');
  setMode('pinch');
  expect(loadBest(st)).toBe(-1);
  saveBest(st, 3);
  expect(m.get('ukemi.best.pinch')).toBe('3');
});

test('人生のピンチ編の投稿文', () => {
  setMode('pinch');
  const t = shareText(8, false);
  expect(t).toContain('牛');
  expect(t).toContain('人生のピンチ');
  expect(shareText(PINCH.length - 1, true)).toContain('完全制覇');
});
