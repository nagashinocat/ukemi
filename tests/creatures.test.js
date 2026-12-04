import { test, expect } from 'vitest';
import { gallopLegs, GALLOP_ORDER, bullPose, sumoPose } from '../src/scene/creatures.js';

test('牛の襲歩：後ろ足→後ろ足→前足→前足の順に着地し、4本とも浮く瞬間（空中期）がある', () => {
  // 着地（立脚の始まり）の順番
  const starts = GALLOP_ORDER.map((leg) => gallopLegs(leg.offset + 0.001)[leg.name].stance);
  expect(starts.every(Boolean)).toBe(true);
  expect(GALLOP_ORDER.map((l) => l.name)).toEqual(['rearL', 'rearR', 'frontL', 'frontR']);
  for (let i = 1; i < 4; i++) expect(GALLOP_ORDER[i].offset).toBeGreaterThan(GALLOP_ORDER[i - 1].offset);
  let airborne = false;
  for (let p = 0; p < 1; p += 0.01) {
    const g = gallopLegs(p);
    if (Object.values(g).every((l) => !l.stance)) airborne = true;
  }
  expect(airborne).toBe(true);
});

test('牛：突進前は前足で地面をかき、突進中は頭を下げ、ぶつかる瞬間に角を突き上げる', () => {
  const paw = bullPose(-2, { pawing: true });
  expect(paw.phase).toBe('paw');
  const charge = bullPose(-0.5, { charging: true });
  expect(charge.phase).toBe('gallop');
  expect(charge.bones.neck_01[0]).toBeGreaterThan(20); // 頭を低く
  const hook = bullPose(-0.02, { charging: true });
  expect(hook.bones.neck_01[0]).toBeLessThan(charge.bones.neck_01[0] - 15); // 突き上げ
});

test('力士：仕切り（両手をつく）→ 立ち合いで低く当たる → 押し', () => {
  expect(sumoPose(-2, { shikiri: true }).phase).toBe('shikiri');
  const t = sumoPose(-0.2, { charging: true });
  expect(t.phase).toBe('tachiai');
  expect(sumoPose(0.2, {}).phase).toBe('push');
});

test('ビンタ：にらんで構える → 右手を後ろへ振りかぶる → 体をひねって振り抜く → 顔をそむける', async () => {
  const { slapPose } = await import('../src/scene/creatures.js');
  expect(slapPose(-1.0).phase).toBe('glare');
  const wind = slapPose(-0.25), hit = slapPose(0), follow = slapPose(0.15), after = slapPose(0.9);
  expect(wind.phase).toBe('windup');
  expect(hit.phase).toBe('swing');
  expect(follow.phase).toBe('follow');
  expect(after.phase).toBe('huff');
  // 振りかぶりで上体を右へひねり（右肩が後ろ）、当てるときは左へ
  expect(wind.bones.Spine[1]).toBeLessThan(-10);
  expect(hit.bones.Spine[1]).toBeGreaterThan(10);
  // 腕：振りかぶりは後ろ（Y が負）、当てるときは前（Y が正）
  expect(wind.bones.RightArm[1]).toBeLessThan(-20);
  expect(hit.bones.RightArm[1]).toBeGreaterThan(60);
  // 振り抜きは当てたところより先まで
  expect(follow.bones.RightArm[1]).toBeGreaterThan(hit.bones.RightArm[1]);
});
