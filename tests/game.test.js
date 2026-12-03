import { test, expect, beforeEach } from 'vitest';
import { createGame } from '../src/game.js';
import { windowFor } from '../src/judge.js';
import { LEVELS } from '../src/levels.js';

let clock;
let game;
beforeEach(() => {
  clock = 0;
  game = createGame({ now: () => clock });
});

const toReplay = () => { game.startReplay(); };

test('タイトルから始めると2階を落下中', () => {
  expect(game.state).toBe('title');
  game.start();
  expect(game.state).toBe('falling');
  expect(game.levelIndex).toBe(0);
  expect(game.impactMs()).toBe(1600);
});

test('2回ともぴったりで完璧、次の段階へ', () => {
  game.start();
  game.tap(game.impactMs());
  expect(game.state).toBe('rolling');
  game.tap(game.slamMs());
  expect(game.lastJudge).toBe('perfect');
  expect(game.state).toBe('landed');
  toReplay();
  game.finishReplay();
  expect(game.levelIndex).toBe(1);
  expect(game.state).toBe('falling');
});

test('2回目を押さないと成功', () => {
  game.start();
  game.tap(game.impactMs());
  clock = game.slamMs() + windowFor(0).slamMs + 1;
  game.update();
  expect(game.lastJudge).toBe('good');
  expect(game.state).toBe('landed');
});

test('2回目がずれると成功', () => {
  game.start();
  game.tap(game.impactMs());
  game.tap(game.slamMs() + 200);
  expect(game.lastJudge).toBe('good');
});

test('1回目を押さないと失敗', () => {
  game.start();
  clock = game.impactMs() + windowFor(0).landingMs + 1;
  game.update();
  expect(game.lastJudge).toBe('miss');
  expect(game.state).toBe('landed');
});

test('1回目を外すと、そのあとのタップでは取り返せない', () => {
  game.start();
  game.tap(game.impactMs() - 500);
  expect(game.lastJudge).toBe('miss');
  game.tap(game.slamMs());
  expect(game.lastJudge).toBe('miss');
});

test('受け身中の2回目のあとのタップは判定を変えない', () => {
  game.start();
  game.tap(game.impactMs());
  game.tap(game.slamMs());
  game.tap(game.slamMs() + 300);
  expect(game.lastJudge).toBe('perfect');
});

test('落下前のタップは無視', () => {
  game.tap(0);
  expect(game.state).toBe('title');
});

test('リプレイ中のタップでスキップ', () => {
  game.start();
  game.tap(game.impactMs());
  game.tap(game.slamMs());
  toReplay();
  game.tap(99999);
  expect(game.state).toBe('falling');
  expect(game.levelIndex).toBe(1);
});

test('失敗したら結果画面、次は2階から', () => {
  game.start();
  game.tap(game.impactMs());
  game.tap(game.slamMs());
  toReplay(); game.finishReplay();
  expect(game.state).toBe('falling');
  expect(game.levelIndex).toBe(1);
  // 1段目は押さずに失敗
  clock = game.impactMs() + 1000;
  game.update();
  toReplay(); game.finishReplay();
  expect(game.state).toBe('result');
  game.start();
  expect(game.levelIndex).toBe(0);
  expect(game.state).toBe('falling');
});

test('一時停止した時間は判定に入らない', () => {
  game.start();
  clock = 500;
  game.pause();
  clock = 10500;
  game.update();
  expect(game.state).toBe('falling');
  game.resume();
  expect(game.impactMs()).toBe(11600);
  game.tap(11600);
  expect(game.state).toBe('rolling');
});

test('落下の進み具合は0から1', () => {
  game.start();
  expect(game.fallProgress()).toBe(0);
  clock = 800;
  expect(game.fallProgress()).toBeCloseTo(0.5);
  clock = 5000;
  expect(game.fallProgress()).toBe(1);
});

test('月で成功するとクリア', () => {
  game.start();
  for (let i = 0; i < LEVELS.length; i++) {
    expect(game.levelIndex).toBe(i);
    game.tap(game.impactMs());
    game.tap(game.slamMs());
    toReplay(); game.finishReplay();
  }
  expect(game.state).toBe('clear');
  expect(game.bestIndex).toBe(LEVELS.length - 1);
});

test('最高到達地点を覚える（失敗した段階まで到達）', () => {
  game.start();
  for (let i = 0; i < 3; i++) {
    game.tap(game.impactMs());
    game.tap(game.slamMs());
    toReplay(); game.finishReplay();
  }
  game.tap(game.impactMs() - 1000);
  toReplay(); game.finishReplay();
  expect(game.bestIndex).toBe(3);
});

test('段階を指定して始められる（確認用）', () => {
  game.start(3);
  expect(game.levelIndex).toBe(3);
  expect(game.state).toBe('falling');
});

test('落下が始まった直後(0.3秒以内)のタップは無視する（連打で即失敗しない）', () => {
  game.start();
  game.tap(100);
  expect(game.state).toBe('falling');
  game.tap(game.impactMs());
  expect(game.state).toBe('rolling');
});

test('リプレイを飛ばした直後の2回目のタップでも失敗しない', () => {
  game.start();
  game.tap(game.impactMs());
  game.tap(game.slamMs());
  game.startReplay();
  clock = 5000;
  game.tap(5000);
  expect(game.state).toBe('falling');
  game.tap(5050);
  expect(game.state).toBe('falling');
  expect(game.lastJudge).toBe(null);
});

test('最後にクリアした段階を覚える（動画に使う）', () => {
  game.start();
  expect(game.lastCleared).toBe(null);
  game.tap(game.impactMs());
  game.tap(game.slamMs());
  expect(game.lastCleared).toEqual({ levelIndex: 0, judge: 'perfect' });
  game.startReplay(); game.finishReplay();
  game.tap(game.impactMs());
  clock = game.slamMs() + 1000; game.update();
  expect(game.lastCleared).toEqual({ levelIndex: 1, judge: 'good' });
  game.startReplay(); game.finishReplay();
  game.tap(game.impactMs() - 1000); // 失敗
  expect(game.lastCleared).toEqual({ levelIndex: 1, judge: 'good' });
  game.start();
  expect(game.lastCleared).toBe(null);
});

test('結果画面からタイトルに戻れる（モードを選び直す）', () => {
  game.start();
  game.tap(game.impactMs() - 1000);
  game.startReplay(); game.finishReplay();
  expect(game.state).toBe('result');
  game.toTitle();
  expect(game.state).toBe('title');
  game.tap(0);
  expect(game.state).toBe('title');
});

test('人生のピンチ編で吹っ飛ぶ段階は、床を打つタイミングも吹っ飛ぶ時間だけ遅い（見た目の床打ちと合う）', async () => {
  const { setMode } = await import('../src/mode.js');
  const { PINCH } = await import('../src/pinch.js');
  const { slamGapMs } = await import('../src/judge.js');
  setMode('pinch');
  try {
    const i = PINCH.findIndex((p) => p.id === 'bull');
    game.start(i);
    expect(game.slamMs() - game.impactMs()).toBeCloseTo(PINCH[i].fly * 1000 + slamGapMs(i), 3);
  } finally { setMode('fall'); }
});
