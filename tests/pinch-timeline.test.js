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

const after = (i) => PINCH[i].fly + rollDurSec(i); // 吹っ飛んで、受け身1回が終わる時刻

test('ぶつかる前は受け身に入っていない、ぶつかったら横に吹っ飛んでから前回り受け身1回', () => {
  const i = idx('bull');
  expect(pinchHeroAt(-0.5, 'good', i).pose).not.toBe('roll');
  const fly = pinchHeroAt(PINCH[i].fly / 2, 'good', i);
  expect(fly.pose).toBe('trip');
  expect(fly.y).toBeGreaterThan(0.3);
  expect(pinchHeroAt(PINCH[i].fly + 0.05, 'good', i).pose).toBe('roll');
  expect(pinchHeroAt(PINCH[i].fly + rollDurSec(i) * 1.5, 'good', i).pose).not.toBe('roll'); // 2回目はない
});

test('自分で転ぶときは、その場ですぐ受け身', () => {
  const i = idx('banana');
  expect(pinchHeroAt(0.05, 'good', i).pose).toBe('roll');
});

test('余計な横回転はしない：前から来たら受け身しやすい向きへ半回転だけ、後ろから・自分で転ぶときは回らない', () => {
  const spin = (id) => {
    const i = idx(id);
    let lo = Infinity, hi = -Infinity;
    for (let s = -0.001; s <= PINCH[i].fly + rollDurSec(i); s += 0.005) {
      const y = pinchHeroAt(s, 'good', i).yaw; lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    return hi - lo;
  };
  for (const id of ['bull', 'slap', 'robot']) expect(spin(id), id).toBeCloseTo(Math.PI, 2);
  for (const id of ['train', 'truck', 'trolley', 'banana', 'stairs', 'exam']) expect(spin(id), id).toBeLessThan(0.01);
  const i = idx('bull');
  expect(Math.cos(pinchHeroAt(PINCH[i].fly + 0.01, 'good', i).yaw)).toBeCloseTo(-1, 3); // 押される向き（-Z）
});

test('大きいものほど遠くへ吹っ飛ぶ。受け身のあとは立つ', () => {
  const far = (id) => Math.abs(pinchHeroAt(after(idx(id)) + 0.1, 'good', idx(id)).worldZ);
  expect(far('robot')).toBeGreaterThan(far('bike'));
  expect(far('bike')).toBeGreaterThan(far('banana'));
  const i = idx('robot');
  expect(pinchHeroAt(after(i) + 0.2, 'good', i).pose).toBe('stagger');
  expect(pinchHeroAt(after(i) + 0.2, 'perfect', i).pose).toBe('heroPose');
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

test('倒れかけた勢いのまま受け身に入る（いったん直立に戻らない）', () => {
  for (const id of ['banana', 'manhole', 'bull']) {
    const i = idx(id);
    const enter = pinchHeroAt(PINCH[i].fly + 0.001, 'good', i);
    expect(enter.pose, id).toBe('roll');
    expect(enter.t, id).toBeGreaterThan(0.1); // 直立（t=0）からではなく、前に倒れたところから
    const before = pinchHeroAt(PINCH[i].fly - 0.001, 'good', i);
    expect(['trip', 'slip'], id).toContain(before.pose); // 直前は前へ倒れかけている（吹っ飛ぶときも前のめり）
  }
  // 床を打つ瞬間（t=0.8）は、今までどおり受け身に入ってから slamGap 後
  const i = idx('banana');
  expect(pinchHeroAt(rollDurSec(i) * 0.8, 'good', i).t).toBeCloseTo(0.8, 3);
});

test('巨大ロボはロケットパンチ：拳は腕の先についていて、発射されるとだんだん速く飛んでくる', async () => {
  const { ROBOT } = await import('../src/scene/pinch-timeline.js');
  const i = idx('robot');
  const armed = pinchObjectAt(-3, i);
  expect(armed.armed).toBe(true);
  expect([armed.x, armed.y, armed.z].map((v) => +v.toFixed(3))).toEqual(ROBOT.launch.map((v) => +v.toFixed(3)));
  const f1 = pinchObjectAt(-ROBOT.flySec * 0.9, i), f2 = pinchObjectAt(-ROBOT.flySec * 0.5, i), f3 = pinchObjectAt(-ROBOT.flySec * 0.1, i);
  expect(f2.flying).toBe(true);
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  expect(d(f2, f3)).toBeGreaterThan(d(f1, f2)); // 加速
  const hit = pinchObjectAt(0, i);
  expect(hit.y).toBeCloseTo(1.2, 3);
});

test('マンホール：蓋のない穴へ歩いていき、まっすぐ下へ落ちて、底で前回り受け身', async () => {
  const { MANHOLE_DEPTH } = await import('../src/scene/pinch-timeline.js');
  const i = idx('manhole');
  expect(MANHOLE_DEPTH).toBeGreaterThan(2);
  expect(pinchHeroAt(-1.5, 'good', i).pose).toBe('walk');
  const mid = pinchHeroAt(-0.3, 'good', i);
  expect(mid.y).toBeLessThan(-0.3); // 穴の中を落ちている
  expect(mid.z).toBeCloseTo(pinchHeroAt(-0.1, 'good', i).z, 3); // まっすぐ下へ
  // 底でそのまま受け身（底の高さで転がる）。影も底に
  const roll = pinchHeroAt(0.1, 'good', i);
  expect(roll.pose).toBe('roll');
  expect(roll.y).toBeCloseTo(-MANHOLE_DEPTH, 3);
  expect(roll.groundY).toBeCloseTo(-MANHOLE_DEPTH, 3);
  expect(pinchHeroAt(3, 'perfect', i).y).toBeCloseTo(-MANHOLE_DEPTH, 3);
  expect(pinchHeroAt(0.1, 'miss', i).y).toBeCloseTo(-MANHOLE_DEPTH, 3);
});
