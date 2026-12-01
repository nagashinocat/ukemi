import { test, expect } from 'vitest';
import { pickMimeType, extensionFor, clipRange, shareText, shareTextFail, xIntentUrl } from '../src/share.js';
import { LEVELS } from '../src/levels.js';
import { rollDurSec } from '../src/scene/timeline.js';

test('動画の形式は mp4 を優先し、だめなら webm', () => {
  expect(pickMimeType(() => true)).toMatch(/^video\/mp4/);
  expect(pickMimeType((t) => t.startsWith('video/webm'))).toMatch(/^video\/webm/);
  expect(pickMimeType(() => false)).toBe(null);
  expect(extensionFor('video/mp4;codecs=avc1')).toBe('mp4');
  expect(extensionFor('video/webm;codecs=vp9')).toBe('webm');
});

test('動画は落ち始めから、受け身で立ち上がって少しあとまで', () => {
  const r = clipRange(3, 'perfect');
  expect(r.startSec).toBeCloseTo(-LEVELS[3].fallSec - 0.3);
  expect(r.endSec).toBeGreaterThan(rollDurSec(3) + 0.5);
  expect(r.endSec - r.startSec).toBeLessThan(8);
});

test('投稿文：到達した名所と高さ、ハッシュタグ', () => {
  const t = shareText(9, false);
  expect(t).toContain('回れ！前回り受け身マン！');
  expect(t).toContain('東京タワー');
  expect(t).toContain('333m');
  expect(t).toContain('#前回り受け身マン');
});

test('月をクリアしたら完全制覇の文', () => {
  expect(shareText(LEVELS.length - 1, true)).toContain('完全制覇');
});

test('Xの投稿画面へのリンク（文とURLを入れる）', () => {
  const u = new URL(xIntentUrl('テスト #タグ', 'https://example.com/ukemi/'));
  expect(u.origin + u.pathname).toBe('https://x.com/intent/post');
  expect(u.searchParams.get('text')).toBe('テスト #タグ');
  expect(u.searchParams.get('url')).toBe('https://example.com/ukemi/');
  expect(new URL(xIntentUrl('a', '')).searchParams.has('url')).toBe(false);
});

test('1段もクリアできなかったときの投稿文', () => {
  expect(shareTextFail()).toContain('#前回り受け身マン');
});
