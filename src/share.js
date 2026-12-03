import { stages, modeId } from './mode.js';
import { rollDurSec, preRollSec } from './scene/timeline.js';

// 録画の形式：X に載せやすい mp4 を優先
const MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];
export function pickMimeType(isTypeSupported) {
  return MIME_CANDIDATES.find((t) => { try { return isTypeSupported(t); } catch { return false; } }) ?? null;
}
export const extensionFor = (mime) => (mime.startsWith('video/mp4') ? 'mp4' : 'webm');

// 動画にする範囲（着地からの秒）：落ち始めの少し前 → 受け身で立ち上がって決めるまで
export function clipRange(levelIndex) {
  return { startSec: -stages()[levelIndex].fallSec - 0.3, endSec: preRollSec(levelIndex) + rollDurSec(levelIndex) + 1.4 };
}

export function shareText(levelIndex, cleared) {
  const l = stages()[levelIndex];
  let line;
  if (modeId() === 'pinch') {
    line = cleared
      ? '人生のピンチ、全部受け身で無傷！完全制覇！'
      : `人生のピンチ「${l.name}」も受け身で無傷！`;
  } else {
    line = cleared
      ? '月から落ちても受け身で無傷！完全制覇！'
      : `${l.name}（${l.heightLabel}）から落ちても受け身で無傷！`;
  }
  return `回れ！前回り受け身マン！\n${line}\n#前回り受け身マン`;
}

export function xIntentUrl(text, url) {
  const u = new URL('https://x.com/intent/post');
  u.searchParams.set('text', text);
  if (url) u.searchParams.set('url', url);
  return u.toString();
}

export function shareTextFail() {
  const what = modeId() === 'pinch' ? 'バナナの皮で滑って' : '2階から落ちて';
  return `回れ！前回り受け身マン！\n${what}、べちゃっ…\n#前回り受け身マン`;
}
