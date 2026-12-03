import { LEVELS } from './levels.js';
import { PINCH } from './pinch.js';
import { stages, modeName } from './mode.js';

const ui = document.getElementById('ui');
const el = (cls, html = '') => {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  ui.appendChild(d);
  return d;
};

const top = el('hud-top');
const alt = el('hud-alt');
const center = el('center');
const judge = el('judge', '<span class="rays"></span><span class="txt"></span>');
const judgeTxt = judge.querySelector('.txt');
const bottom = el('hud-bottom');
const making = el('making', '<div class="making-in">🎬 動画をつくっています…</div>');
const toastEl = el('toast');
const line = el('line');
const replay = el('replay', '<span class="rec">●</span> REPLAY <span class="cut"></span>');

const CUT_LABEL = { side: '横', top: '上', head: '頭側', feet: '脚側' };

import { formatMeters } from './format.js';
export { formatMeters };

function clear() {
  top.innerHTML = ''; altSpan.textContent = ''; center.innerHTML = ''; bottom.innerHTML = '';
  judge.className = 'judge';
  judgeTxt.textContent = '';
  replay.classList.remove('on');
  line.className = 'line';
}

// ready: 音が出せる状態（1回タップ済み）なら、モードを選ぶボタンを出す。bests: { fall, pinch } 各モードの最高記録
export function showTitle(ready, bests = {}) {
  clear();
  const rec = (list, i) => (i >= 0 ? `<span class="rec">最高：${list[i].name}</span>` : '<span class="rec">まだ記録なし</span>');
  center.innerHTML = `
    <img class="logo" src="./logo.webp" alt="回れ！前回り受け身マン！" />
    <div class="howto">① 着地・ぶつかる瞬間に <b>タップ</b><br>② 手で床を打つ瞬間に <b>もう一度タップ</b></div>
    ${ready ? `<div class="actions modes">
      <button class="btn primary mode" data-act="mode-fall"><b>落下編</b>${rec(LEVELS, bests.fall ?? -1)}</button>
      <button class="btn primary mode pinch" data-act="mode-pinch"><b>人生のピンチ編</b>${rec(PINCH, bests.pinch ?? -1)}</button>
    </div>` : '<div class="blink">♪ タップしてはじめる</div>'}`;
}

// 決めぜりふ・「シュバッ！」など（kind: before / success / swish）
export function showLine(text, kind) {
  line.textContent = text;
  line.className = `line ${kind} on`;
  clearTimeout(line._t);
  line._t = setTimeout(() => line.classList.remove('on'), kind === 'swish' ? 700 : 1800);
}

export function showFall(levelIndex) {
  clear();
  const l = stages()[levelIndex];
  top.innerHTML = `<div class="stage">${modeName()}　STAGE ${levelIndex + 1} / ${stages().length}</div><div class="lvname silver-metal">${l.name}</div><div class="lvh">${l.heightLabel}</div>`;
  if (levelIndex === 0) bottom.innerHTML = modeName() === '人生のピンチ編' ? 'ぶつかる瞬間にタップ！' : '地面につく瞬間にタップ！';
}

const altSpan = document.createElement('span');
altSpan.className = 'silver-metal';
alt.appendChild(altSpan);
export function setAltitude(m) {
  altSpan.textContent = formatMeters(m);
}

export function showJudge(j) {
  bottom.innerHTML = '';
  altSpan.textContent = '';
  judgeTxt.textContent = { perfect: '完璧！', good: '成功！', miss: '失敗…' }[j];
  judgeTxt.className = 'txt ' + ({ perfect: 'red-metal', good: 'silver-metal', miss: '' }[j]);
  judge.className = `judge on ${j}`;
}

export function showRolling() {
  bottom.innerHTML = '';
  altSpan.textContent = '';
}

export function showReplay(cut) {
  judge.className = 'judge small ' + judge.className.split(' ').filter((c) => ['perfect', 'good', 'miss'].includes(c)).join(' ');
  replay.classList.add('on');
  replay.querySelector('.cut').textContent = CUT_LABEL[cut] ?? '';
}

// 結果画面のボタン。canVideo: 動画を作れるか
function actionsHtml(canVideo) {
  return `<div class="actions">
    ${canVideo ? '<button class="btn primary" data-act="video">🎬 動画をつくる</button>' : ''}
    <a class="btn x" data-act="x" target="_blank" rel="noopener">Xに投稿</a>
    <button class="btn" data-act="again">もう一度（はじめから）</button>
    <button class="btn" data-act="title">モードを選ぶ</button>
  </div>`;
}

export function showResult(levelIndex, bestIndex, { canVideo, clearedName }) {
  clear();
  center.innerHTML = `
    <div class="result-label">到達</div>
    <div class="result red-metal">${stages()[levelIndex].name}</div>
    <div class="best">最高記録：${stages()[Math.max(0, bestIndex)].name}</div>
    ${canVideo ? `<div class="note">動画は最後にクリアした「${clearedName}」</div>` : ''}
    ${actionsHtml(canVideo)}`;
}

export function showClear({ canVideo, pinch = false }) {
  clear();
  center.innerHTML = pinch ? `
    <div class="title-sub">彼女のビンタまで受け身で無傷</div>
    <div class="title red-metal">完全制覇！</div>
    <div class="best">人生のピンチは<br>すべて前回り受け身で乗りこえた</div>
    ${actionsHtml(canVideo)}` : `
    <div class="title-sub">月から落ちても無傷</div>
    <div class="title red-metal">完全制覇！</div>
    <div class="best">前回り受け身マンは<br>地球に帰ってきた</div>
    ${actionsHtml(canVideo)}`;
}

export function setXLink(href) {
  const a = center.querySelector('[data-act="x"]');
  if (a) a.href = href;
}

// 動画をつくっている間
export function showMaking(on) {
  making.classList.toggle('on', on);
}

// できた動画を見せて、共有・保存のボタンを出す
export function showVideoReady(url, { canShare, canSave }) {
  const box = center.querySelector('.actions');
  if (!box) return;
  const v = document.createElement('video');
  v.className = 'clip';
  v.src = url; v.autoplay = true; v.loop = true; v.muted = true; v.playsInline = true;
  v.setAttribute('playsinline', '');
  box.querySelector('[data-act="video"]')?.remove();
  const btns = [];
  if (canShare) btns.push('<button class="btn primary" data-act="share">共有する</button>');
  if (canSave) btns.push('<button class="btn primary" data-act="save">動画を保存</button>');
  box.insertAdjacentHTML('afterbegin', btns.join(''));
  box.prepend(v);
}

export function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('on');
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove('on'), 2600);
}
