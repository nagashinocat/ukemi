// 動画に描き込む文字とロゴ（画面の文字はHTMLなので録画に入らないため、2Dキャンバスに描く）
import { stages } from './mode.js';
import { formatMeters } from './format.js';

const FONT = '"Dela Gothic One", "Hiragino Sans", "Noto Sans JP", sans-serif';
const INK = '#141729';

let logo = null;
export const getLogo = () => logo;
export function loadOverlayAssets() {
  if (logo) return Promise.resolve();
  logo = new Image();
  logo.src = './logo.webp';
  return Promise.all([
    logo.decode().catch(() => {}),
    document.fonts?.load(`64px ${FONT}`).catch(() => {}),
  ]);
}

// ロゴと同じ「赤い金属」「銀」の文字
export function metalText(ctx, text, x, y, size, kind) {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, -0.14, 1, 0, 0); // 斜め
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
  if (kind === 'red') {
    [[0, '#ff8a6a'], [0.3, '#ff2a1a'], [0.52, '#c80d08'], [0.56, '#8e0603'], [0.8, '#e3271a'], [1, '#ff6b4a']].forEach(([o, c]) => g.addColorStop(o, c));
  } else {
    [[0, '#ffffff'], [0.35, '#e9edf2'], [0.52, '#9aa5b3'], [0.56, '#6c7684'], [0.85, '#d7dde5'], [1, '#ffffff']].forEach(([o, c]) => g.addColorStop(o, c));
  }
  // 影 → 濃紺のふち → 白（赤）/濃紺（銀）のふち → 本体
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = size * 0.2;
  ctx.strokeText(text, 0, size * 0.08);
  ctx.fillText(text, 0, size * 0.08);
  if (kind === 'red') {
    ctx.shadowColor = 'rgba(255,176,32,.7)';
    ctx.shadowBlur = size * 0.35;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = size * 0.09;
    ctx.strokeText(text, 0, 0);
    ctx.shadowBlur = 0;
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = size * 0.14;
    ctx.strokeText(text, 0, 0);
  }
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

export function rays(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.8);
  const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  grad.addColorStop(0, 'rgba(255,214,90,.85)');
  grad.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.fillStyle = grad;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, a, a + 0.11);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// s: 着地からの秒、alt: 表示する高さ(m)、judge: 'perfect' | 'good'、judgeShown: 判定を出すか
export function drawOverlay(ctx, W, H, { levelIndex, altitude, label = null, judge, judgeShown, s }) {
  const l = stages()[levelIndex];
  if (logo?.complete && logo.naturalWidth) {
    const w = W * 0.72;
    const h = (w * logo.naturalHeight) / logo.naturalWidth;
    ctx.drawImage(logo, (W - w) / 2, H * 0.025, w, h);
  }
  ctx.save();
  ctx.font = `${Math.round(W * 0.03)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.shadowColor = INK; ctx.shadowOffsetY = 3;
  ctx.fillText(`STAGE ${levelIndex + 1} / ${stages().length}`, W / 2, H * 0.215);
  ctx.restore();
  metalText(ctx, l.name, W / 2, H * 0.26, Math.min(W * 0.085, (W * 0.9) / Math.max(4, l.name.length)), 'silver');

  if (altitude !== null) metalText(ctx, formatMeters(altitude), W / 2, H * 0.87, W * 0.11, 'silver');
  if (label) metalText(ctx, label, W / 2, H * 0.9, Math.min(W * 0.1, (W * 0.9) / Math.max(4, label.length)), 'silver');

  if (judgeShown) {
    if (judge === 'perfect') rays(ctx, W / 2, H * 0.36, W * 0.55, s);
    metalText(ctx, judge === 'perfect' ? '完璧！' : '成功！', W / 2, H * 0.36, W * (judge === 'perfect' ? 0.17 : 0.14), judge === 'perfect' ? 'red' : 'silver');
  }

  ctx.save();
  ctx.font = `${Math.round(W * 0.035)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.shadowColor = INK; ctx.shadowOffsetY = 3;
  ctx.fillText('#前回り受け身マン', W / 2, H * 0.965);
  ctx.restore();
}
