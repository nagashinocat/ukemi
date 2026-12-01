import { LEVELS } from './levels.js';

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
const replay = el('replay', '<span class="rec">●</span> REPLAY <span class="cut"></span>');

const CUT_LABEL = { side: '横', top: '上', head: '頭側', feet: '脚側' };

import { formatMeters } from './format.js';
export { formatMeters };

function clear() {
  top.innerHTML = ''; altSpan.textContent = ''; center.innerHTML = ''; bottom.innerHTML = '';
  judge.className = 'judge';
  judgeTxt.textContent = '';
  replay.classList.remove('on');
}

// ready: 音が出せる状態（1回タップ済み）か
export function showTitle(bestIndex, ready) {
  clear();
  center.innerHTML = `
    <img class="logo" src="./logo.webp" alt="回れ！前回り受け身マン！" />
    <div class="howto">① 地面につく瞬間に <b>タップ</b><br>② 床を打つ瞬間に <b>もう一度タップ</b></div>
    ${bestIndex >= 0 ? `<div class="best">最高記録：${LEVELS[bestIndex].name}</div>` : ''}
    <div class="blink">${ready ? 'タップでスタート' : '♪ タップしてはじめる'}</div>`;
}

export function showFall(levelIndex) {
  clear();
  const l = LEVELS[levelIndex];
  top.innerHTML = `<div class="stage">STAGE ${levelIndex + 1} / ${LEVELS.length}</div><div class="lvname silver-metal">${l.name}</div><div class="lvh">${l.heightLabel}</div>`;
  if (levelIndex === 0) bottom.innerHTML = '地面につく瞬間にタップ！';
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
    <button class="btn" data-act="again">もう一度（2階から）</button>
  </div>`;
}

export function showResult(levelIndex, bestIndex, { canVideo, clearedName }) {
  clear();
  center.innerHTML = `
    <div class="result-label">到達</div>
    <div class="result red-metal">${LEVELS[levelIndex].name}</div>
    <div class="best">最高記録：${LEVELS[Math.max(0, bestIndex)].name}</div>
    ${canVideo ? `<div class="note">動画は最後にクリアした「${clearedName}」</div>` : ''}
    ${actionsHtml(canVideo)}`;
}

export function showClear({ canVideo }) {
  clear();
  center.innerHTML = `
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
