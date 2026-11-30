import { test, expect } from 'vitest';
import { heroAltitude, approachSec, APPROACH_M, heroStateAt, rollDurSec } from '../src/scene/timeline.js';
import { LEVELS } from '../src/levels.js';
import { slamGapMs } from '../src/judge.js';

test('落下の始めはその段階の高さ、着地の瞬間は0', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const f = LEVELS[i].fallSec;
    expect(heroAltitude(-f, i).visual).toBeGreaterThan(5);
    expect(heroAltitude(0, i).visual).toBeCloseTo(0);
    expect(heroAltitude(0, i).real).toBeCloseTo(0);
  }
});

test('高さはずっと下がり続ける（上に戻らない）', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const f = LEVELS[i].fallSec;
    let prev = Infinity;
    for (let s = -f; s <= 0.0001; s += 0.01) {
      const a = heroAltitude(s, i);
      expect(a.visual).toBeLessThanOrEqual(prev + 1e-9);
      prev = a.visual;
    }
  }
});

test('高い段階は、最後の8mを見える速さで落ちる', () => {
  expect(APPROACH_M).toBe(8);
  expect(approachSec(3)).toBeGreaterThan(approachSec(8));
  // 着地の approachSec 前に 8m
  expect(heroAltitude(-approachSec(5), 5).visual).toBeCloseTo(8);
  // 最後の 0.3 秒で動く距離は 8m 以内（画面で追える）
  for (const i of [3, 5, 8]) {
    expect(heroAltitude(-0.3, i).visual).toBeLessThan(8);
  }
});

test('本当の高さの表示は、その段階の高さから始まる', () => {
  expect(heroAltitude(-LEVELS[3].fallSec, 3).real).toBeCloseTo(333);
  expect(heroAltitude(-LEVELS[8].fallSec, 8).real).toBeCloseTo(384400000);
});

test('着地前は落下中、着地後は受け身', () => {
  expect(heroStateAt(-0.5, 'perfect', 0).pose).toBe('fall');
  const r = heroStateAt(0.1, 'perfect', 0);
  expect(r.pose).toBe('roll');
  expect(r.t).toBeCloseTo(0.1 / rollDurSec(0));
});

test('受け身の長さは、床を打つのが t=0.8 になる長さ', () => {
  expect(rollDurSec(0) * 0.8).toBeCloseTo(slamGapMs(0) / 1000);
});

test('受け身のあとは、完璧なら決めポーズ、成功ならよろける', () => {
  expect(heroStateAt(rollDurSec(0) + 0.2, 'perfect', 0).pose).toBe('heroPose');
  expect(heroStateAt(rollDurSec(0) + 0.2, 'good', 0).pose).toBe('stagger');
});

test('失敗は着地からべちゃっ', () => {
  expect(heroStateAt(0.05, 'miss', 0).pose).toBe('splat');
  expect(heroStateAt(-0.05, 'miss', 0).pose).toBe('fall');
});

test('1万mより下は、画面の高さと表示の高さが同じ（雲の高さで何万kmと出ない）', () => {
  for (const i of [6, 7, 8]) {
    const f = LEVELS[i].fallSec;
    for (let s = -f; s <= 0; s += 0.01) {
      const a = heroAltitude(s, i);
      if (a.visual <= 10000) expect(a.real).toBeCloseTo(a.visual, 3);
      else expect(a.real).toBeGreaterThanOrEqual(a.visual - 1e-6);
    }
  }
});

test('途中で減速しない（建物の横を落ちる間、速さは上がり続ける）', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const f = LEVELS[i].fallSec;
    const a = approachSec(i);
    const dt = 0.005;
    let prevDrop = 0;
    for (let s = -f; s < -a - dt; s += dt) {
      const drop = heroAltitude(s, i).visual - heroAltitude(s + dt, i).visual;
      expect(drop, `level ${i} s=${s.toFixed(3)}`).toBeGreaterThanOrEqual(prevDrop - 1e-9);
      prevDrop = drop;
    }
  }
});

test('地面が見える画面に切り替わった直後も速いまま（秒速12m以上）', () => {
  for (let i = 2; i < LEVELS.length; i++) {
    const a = approachSec(i);
    const dt = 0.005;
    const v = (heroAltitude(-a, i).visual - heroAltitude(-a + dt, i).visual) / dt;
    expect(v, `level ${i}`).toBeGreaterThanOrEqual(12);
  }
});

test('最後の8mは 0.35〜0.55 秒で落ちきる', () => {
  for (let i = 2; i < LEVELS.length; i++) {
    expect(approachSec(i)).toBeGreaterThanOrEqual(0.35);
    expect(approachSec(i)).toBeLessThanOrEqual(0.55);
  }
});
