// 宣伝動画（film.js / film-pinch.js）で使う字幕・ロゴ・タップの印など
import * as THREE from 'three';
import { getLogo } from './overlay.js';

export const FONT = '"Dela Gothic One", "Hiragino Sans", "Noto Sans JP", sans-serif';
export const INK = '#141729';
export const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
export const back = (k) => { k = Math.min(1, Math.max(0, k)); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

export function filmKit({ ctx, camera, hero, W, H }) {
  const tmp = new THREE.Vector3();
  function plain(text, x, y, size, { color = '#fff', alpha = 1, align = 'center' } = {}) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = size * 0.22;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }
  function popIn(t, t0, dur = 0.28) { return back((t - t0) / dur); }
  function chip(text, y, color = '#ffd23f') {
    ctx.save();
    ctx.font = `30px ${FONT}`;
    const w = ctx.measureText(text).width + 48;
    ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect((W - w) / 2, y - 28, w, 56, 28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, y + 1);
    ctx.restore();
  }
  function scaled(k, x, y, fn) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); fn(); ctx.restore();
  }
  // タップの印（広がる輪と指）
  function tapMark(x, y, age) {
    if (age < 0 || age > 0.7) return;
    const k = age / 0.7;
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 10 * (1 - k) + 2;
    ctx.beginPath(); ctx.arc(x, y, 30 + 120 * ease(k), 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(x, y, 26 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (age < 0.5) plain('TAP!', x + 120, y - 70, 54, { color: '#ffd23f' });
  }
  function heroScreen() {
    hero.root.getWorldPosition(tmp);
    tmp.y += 0.3;
    tmp.project(camera);
    return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H];
  }
  function logo(cx, cy, w, k = 1, rot = 0) {
    const img = getLogo();
    if (!img?.naturalWidth) return;
    const h = (w * img.naturalHeight) / img.naturalWidth;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(k, k);
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function dim(a) { ctx.fillStyle = `rgba(8,10,22,${a})`; ctx.fillRect(0, 0, W, H); }
  function flash(a) { if (a > 0) { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(0, 0, W, H); } }

  return { plain, popIn, chip, scaled, tapMark, heroScreen, logo, dim, flash };
}
