import { test, expect, beforeAll, afterAll } from 'vitest';
import { setMode } from '../src/mode.js';
import { PINCH } from '../src/pinch.js';
import { pinchHeroAt, pinchObjectAt, pushSign } from '../src/scene/pinch-timeline.js';
import { rollDurSec } from '../src/scene/timeline.js';

beforeAll(() => setMode('pinch'));
afterAll(() => setMode('fall'));
const idx = (id) => PINCH.findIndex((p) => p.id === id);

test('押される向き：前から来たら後ろ（-Z）へ、それ以外は前（+Z）へ転がる', () => {
  expect(pushSign(idx('bull'))).toBe(-1);
  expect(pushSign(idx('truck'))).toBe(1);
  expect(pushSign(idx('banana'))).toBe(1);
  expect(pushSign(idx('meteor'))).toBe(1);
});

test('ぶつかる前は受け身に入っていない、ぶつかった瞬間から前回り受け身', () => {
  const i = idx('bull');
  expect(pinchHeroAt(-0.5, 'good', i).pose).not.toBe('roll');
  const r = pinchHeroAt(0.05, 'good', i);
  expect(r.pose).toBe('roll');
});

test('なぜか回転して、押される向きを向く（前から来たら半回転以上して後ろ向き）', () => {
  const i = idx('bull');
  const before = pinchHeroAt(-0.3, 'good', i).yaw;
  const after = pinchHeroAt(rollDurSec(i) * 0.5, 'good', i).yaw;
  expect(before).toBeCloseTo(0);
  expect(Math.cos(after)).toBeCloseTo(-1, 3); // 後ろ（-Z）向き
  // 途中では1回転以上まわっている
  const spun = pinchHeroAt(0.001, 'good', i).yaw - after;
  expect(Math.abs(spun)).toBeGreaterThan(Math.PI);
});

test('大きいものほど何回も転がり、遠くまで行く', () => {
  const far = (id) => {
    const i = idx(id);
    const p = pinchHeroAt(rollDurSec(i) * PINCH[i].rolls + 0.1, 'good', i);
    return Math.abs(p.worldZ);
  };
  expect(far('slap')).toBeGreaterThan(far('robot'));
  expect(far('robot')).toBeGreaterThan(far('banana'));
  // 転がっている最中は roll、転がり終わったら立つ
  const i = idx('robot');
  expect(pinchHeroAt(rollDurSec(i) * 3.5, 'good', i).pose).toBe('roll');
  expect(pinchHeroAt(rollDurSec(i) * PINCH[i].rolls + 0.2, 'good', i).pose).toBe('stagger');
  expect(pinchHeroAt(rollDurSec(i) * PINCH[i].rolls + 0.2, 'perfect', i).pose).toBe('heroPose');
});

test('外すと押される向きに吹っ飛んで、べちゃっ', () => {
  const i = idx('truck');
  const fly = pinchHeroAt(0.2, 'miss', i);
  expect(fly.pose).toBe('fall');
  expect(fly.y).toBeGreaterThan(0.2);
  const end = pinchHeroAt(1.2, 'miss', i);
  expect(end.pose).toBe('splat');
  expect(end.worldZ).toBeGreaterThan(2); // 後ろから来たトラックに前へ飛ばされる
});

test('ぶつかってくるものは、遠くから来てぶつかる瞬間に主人公のところにいる', () => {
  for (const p of PINCH) {
    if (p.from === 'self') continue;
    const i = idx(p.id);
    const start = pinchObjectAt(-p.fallSec, i);
    const hit = pinchObjectAt(0, i);
    const dStart = Math.hypot(start.z, start.y - 1);
    const dHit = Math.hypot(hit.z, hit.y - 1);
    expect(dHit, p.id).toBeLessThan(2.5);
    expect(dStart, p.id).toBeGreaterThan(dHit);
  }
});

test('階段は上から転げ落ちて、ぶつかる瞬間に地面', () => {
  const i = idx('stairs');
  expect(pinchHeroAt(-1.0, 'good', i).y).toBeGreaterThan(1);
  expect(pinchHeroAt(0, 'good', i).y).toBeCloseTo(0, 2);
});
