// 宣伝・遊び方動画の撮影（?film=1）。ゲームの描画を1コマずつ進めて、720×1280 のキャンバスに字幕つきで描く
import * as THREE from 'three';
import { LEVELS } from './levels.js';
import { slamGapMs } from './judge.js';
import { rollDurSec } from './scene/timeline.js';
import { sideCamera, snapSideCamera, replayCamera, shake, applyShake } from './scene/camera.js';
import { dust, shockwave, burn, updateEffects, clearEffects } from './scene/effects.js';
import { metalText, rays, loadOverlayAssets, getLogo, drawOverlay } from './overlay.js';
import { formatMeters } from './format.js';

const W = 720, H = 1280, FPS = 30, DT = 1 / FPS;
const FONT = '"Dela Gothic One", "Hiragino Sans", "Noto Sans JP", sans-serif';
const INK = '#141729';
const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
const back = (k) => { k = Math.min(1, Math.max(0, k)); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

export function setupFilm(api) {
  const { renderer, scene, camera, hero, ensureStage, renderHero, visualTime } = api;
  api.stop();
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  cv.style.cssText = 'position:fixed;left:0;top:0;width:720px;height:1280px;z-index:10';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const sub = document.createElement('canvas'); // 共有場面の「動画の中身」用
  sub.width = W; sub.height = H;
  const subCtx = sub.getContext('2d');
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  const tmp = new THREE.Vector3();
  const events = []; // 音の出る瞬間 { t, kind, name }
  let sceneStart = 0;
  let prevS = -Infinity;
  const ev = (t, kind, name) => events.push({ t: +(sceneStart + t).toFixed(3), kind, name });

  // ---- 共通：ある瞬間のゲーム画面を描く ----
  function sim(L, outcome, s, t, { cam = 'side', cut = 'side', offset = -0.12, sfx = true } = {}) {
    const vs = visualTime(s, outcome, L);
    const alt = renderHero(vs, outcome, L);
    burn(hero, LEVELS[L].id === 'moon' && alt.real < 150000 && alt.real > 20000, DT);
    const slam = slamGapMs(L) / 1000;
    if (prevS < 0 && s >= 0) {
      if (outcome === 'miss') { dust(new THREE.Vector3(0, 0, 0.6), 0.6); shake(camera, 0.5); if (sfx) ev(t, 'sfx', 'splat'); }
      else { dust(new THREE.Vector3(0, 0, 0.4), 0.15); if (sfx) ev(t, 'sfx', 'land'); }
    }
    if (outcome === 'perfect' && prevS < slam && s >= slam) {
      shockwave(hero.leftHand(tmp)); shake(camera, cam === 'side' ? 0.35 : 0.15);
      if (sfx) ev(t, 'sfx', 'slam');
    }
    prevS = s;
    if (cam === 'side') {
      camera.setViewOffset(W, H, 0, H * offset, W, H);
      sideCamera(camera, Math.max(0, hero.root.position.y), hero.root.position.z, s < 0 ? 'fall' : 'ground', DT);
    } else if (cam === 'replay') {
      camera.clearViewOffset();
      replayCamera(camera, cut, hero.center(tmp));
    } else if (cam === 'front') {
      camera.clearViewOffset();
      hero.center(tmp);
      camera.position.set(tmp.x - 3.0, tmp.y + 0.35, tmp.z + 0.7);
      camera.lookAt(tmp.x, tmp.y + 0.15, tmp.z);
    }
    updateEffects(DT);
    api.getStage()?.update(DT);
    applyShake(camera, DT);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return alt;
  }
  const blit = (c = ctx) => c.drawImage(renderer.domElement, 0, 0, W, H);
  const start = (L) => { ensureStage(L); clearEffects(); prevS = -Infinity; };

  // ---- 字幕など ----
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

  // ---- 場面 ----
  const MOON = LEVELS.length - 1;
  const scenes = [
    // 1. つかみ：月から落ちて、大気圏で燃えて、完璧！
    { name: 'hook', sec: 3.4, draw(t, i) {
      if (i === 0) { start(MOON); }
      const s = -0.85 + t;
      const alt = sim(MOON, 'perfect', s, t, { offset: -0.1 });
      if (i === 0) snapSideCamera(camera, hero.root.position.y, 0);
      blit();
      const slam = slamGapMs(MOON) / 1000;
      if (s < 0) {
        metalText(ctx, '月から落ちても', W / 2, 200, 74, 'silver');
        metalText(ctx, formatMeters(alt.real), W / 2, 1080, 96, 'silver');
      }
      if (s >= slam) {
        const k = popIn(t, 0.85 + slam, 0.3);
        rays(ctx, W / 2, 420, 420, t);
        scaled(k, W / 2, 420, () => metalText(ctx, '完璧！', W / 2, 420, 150, 'red'));
        flash(0.8 * (1 - Math.min(1, (t - 0.85 - slam) / 0.15)));
      }
      if (t > 2.15) scaled(popIn(t, 2.15), W / 2, 1090, () => metalText(ctx, '受け身で無傷！', W / 2, 1090, 84, 'red'));
      if (i === 0) { ev(0, 'bgm', 'fall'); }
      if (Math.abs(t - (0.85 + slam)) < DT / 2) ev(t, 'jingle', 'perfect');
    } },
    // 2. ロゴ
    { name: 'logo', sec: 2.4, draw(t, i) {
      if (i === 0) { start(0); ev(0, 'bgm', 'title'); }
      hero.setPose('heroPose', 1, 0, 0);
      sim(0, 'perfect', 5, t, { cam: 'front', sfx: false });
      blit(); dim(0.45);
      const k = ease(t / 0.45);
      logo(W / 2, 560, 680, 1.8 - 0.8 * back(t / 0.45), -0.1 * (1 - k));
      flash(0.7 * (1 - Math.min(1, t / 0.18)));
      if (t > 0.7) plain('スマホのブラウザで すぐ遊べる！', W / 2, 860, 38, { alpha: ease((t - 0.7) / 0.3) });
    } },
    // 3. 遊び方（スロー）
    { name: 'howto', sec: 5.2, draw(t, i) {
      const L = 0, rate = 0.55, s = -1.25 + t * rate;
      if (i === 0) start(L);
      sim(L, 'perfect', s, t, { offset: -0.1 });
      if (i === 0) snapSideCamera(camera, hero.root.position.y, 0);
      blit();
      chip('あそびかた', 120);
      const tImpact = 1.25 / rate, tSlam = tImpact + slamGapMs(L) / 1000 / rate;
      if (t < tImpact + 0.35) {
        plain('① 地面につく瞬間に', W / 2, 230, 48);
        scaled(popIn(t, 0.1), W / 2, 310, () => metalText(ctx, 'タップ！', W / 2, 310, 92, 'red'));
      } else {
        plain('② 手で床を打つ瞬間に', W / 2, 230, 48);
        scaled(popIn(t, tImpact + 0.35), W / 2, 310, () => metalText(ctx, 'もう一度タップ！', W / 2, 310, 80, 'red'));
      }
      const [hx, hy] = heroScreen();
      tapMark(hx, hy + 40, t - tImpact);
      tapMark(hx, hy + 40, t - tSlam);
      if (t >= tSlam) {
        rays(ctx, W / 2, 560, 330, t);
        scaled(popIn(t, tSlam), W / 2, 560, () => metalText(ctx, '完璧！', W / 2, 560, 120, 'red'));
      }
      plain('※ スロー', W - 30, H - 50, 28, { align: 'right', alpha: 0.8 });
      if (Math.abs(t - tSlam) < DT / 2) ev(t, 'jingle', 'perfect');
    } },
    // 4. 失敗するとべちゃっ
    { name: 'miss', sec: 2.4, draw(t, i) {
      const L = 4, s = -0.7 + t * 0.8;
      if (i === 0) start(L);
      sim(L, 'miss', s, t, { offset: -0.1 });
      if (i === 0) snapSideCamera(camera, hero.root.position.y, 0);
      blit();
      const tImp = 0.7 / 0.8;
      if (t < tImp) plain('タイミングを外すと…', W / 2, 260, 52);
      else scaled(popIn(t, tImp, 0.25), W / 2, 330, () => metalText(ctx, 'べちゃっ！', W / 2, 330, 104, 'silver'));
      if (Math.abs(t - tImp) < DT / 2) ev(t, 'jingle', 'miss');
    } },
    // 5. 段階のモンタージュ
    { name: 'stages', sec: 6.8, draw(t, i) {
      const list = [2, 5, 6, 8, 11, 14, 19, MOON];
      const per = 6.8 / list.length;
      const j = Math.min(list.length - 1, Math.floor(t / per));
      const L = list[j], tc = t - j * per;
      const changed = i === 0 || j !== this.lastJ;
      this.lastJ = j;
      if (changed) { start(L); }
      const s = -LEVELS[L].fallSec * 0.62 + tc;
      sim(L, 'good', s, tc, { offset: -0.04, sfx: false });
      if (changed) snapSideCamera(camera, hero.root.position.y, 0);
      blit();
      chip('2階から月まで 全22段階！', 120, '#ffffff');
      scaled(popIn(tc, 0, 0.22), W / 2, 1010, () => metalText(ctx, LEVELS[L].name, W / 2, 1010, Math.min(96, 640 / LEVELS[L].name.length), 'red'));
      plain(LEVELS[L].heightLabel, W / 2, 1110, 46);
      flash(0.35 * (1 - Math.min(1, tc / 0.08)));
      if (changed) ev(t, 'sfx', 'whoosh');
    } },
    // 6. 4つの角度のリプレイ
    { name: 'replay', sec: 3.6, draw(t, i) {
      const L = 9, cuts = ['side', 'top', 'head', 'feet'], per = 0.9;
      const j = Math.min(3, Math.floor(t / per)), tc = t - j * per;
      if (i === 0 || j !== this.lastJ) { start(L); }
      this.lastJ = j;
      const roll = rollDurSec(L);
      const s = -0.15 + (tc / per) * (roll + 0.3);
      sim(L, 'perfect', s, t, { cam: 'replay', cut: cuts[j] });
      blit();
      chip('着地は4つの角度でリプレイ', 120, '#ffffff');
      plain(['横', '上', '頭側', '脚側'][j], W / 2, H - 120, 56, { color: '#ffd23f' });
      ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(60, H - 120, 14, 0, Math.PI * 2); ctx.fill();
    } },
    // 7. 結果は動画でシェア
    { name: 'share', sec: 2.8, draw(t, i) {
      const L = 2;
      if (i === 0) start(L);
      const s = -0.9 + t;
      sim(L, 'perfect', s, t, { offset: -0.17, sfx: false });
      if (i === 0) snapSideCamera(camera, hero.root.position.y, 0);
      subCtx.drawImage(renderer.domElement, 0, 0, W, H);
      const slam = slamGapMs(L) / 1000;
      drawOverlay(subCtx, W, H, { levelIndex: L, altitude: s < 0 ? Math.max(0, -s * 60) : null, judge: 'perfect', judgeShown: s >= slam, s });
      ctx.fillStyle = '#10142a'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,214,90,.08)';
      for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.moveTo(W / 2, 560); ctx.arc(W / 2, 560, 900, k * 0.45 + t * 0.2, k * 0.45 + 0.2 + t * 0.2); ctx.fill(); }
      const cw = 300, ch = 533, cx = (W - cw) / 2, cy = 260;
      const k = back(t / 0.35);
      ctx.save(); ctx.translate(W / 2, cy + ch / 2); ctx.scale(k, k); ctx.translate(-W / 2, -(cy + ch / 2));
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(cx - 8, cy - 8, cw + 16, ch + 16, 22); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 16); ctx.clip();
      ctx.drawImage(sub, cx, cy, cw, ch); ctx.restore();
      ctx.restore();
      metalText(ctx, '結果は動画でシェア！', W / 2, 150, 70, 'red');
      const btn = (y, label, bg, fg) => {
        ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(W / 2 - 200, y, 400, 76, 38); ctx.fill();
        ctx.font = `34px ${FONT}`; ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, W / 2, y + 40);
      };
      if (t > 0.35) btn(860, '動画を保存', '#d71a10', '#fff');
      if (t > 0.5) btn(960, 'Xに投稿', '#111', '#fff');
      if (t > 1.6) tapMark(W / 2 + 120, 1000, t - 1.6);
    } },
    // 8. 締め
    { name: 'end', sec: 3.4, draw(t, i) {
      if (i === 0) { start(0); ev(0, 'bgm', 'clear'); }
      hero.setPose('heroPose', 1, 0, 0);
      sim(0, 'perfect', 5, t, { cam: 'front', sfx: false });
      blit(); dim(0.5);
      logo(W / 2, 470, 680, back(t / 0.4));
      if (t > 0.45) plain('スマホのブラウザで 今すぐ遊べる！', W / 2, 760, 40, { alpha: ease((t - 0.45) / 0.3) });
      if (t > 0.7) {
        const a = ease((t - 0.7) / 0.3);
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(40, 830, W - 80, 90, 45); ctx.fill();
        ctx.font = `31px ${FONT}`; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('nagashinocat.github.io/ukemi', W / 2, 877);
        ctx.restore();
      }
      if (t > 1.0) plain('#前回り受け身マン', W / 2, 1010, 46, { color: '#ffd23f', alpha: ease((t - 1.0) / 0.3) });
    } },
  ];

  let starts = [];
  window.__film = {
    W, H, FPS,
    async init() {
      await loadOverlayAssets();
      starts = []; let acc = 0;
      for (const sc of scenes) { starts.push(acc); acc += Math.round(sc.sec * FPS) / FPS; }
      return scenes.map((sc, k) => ({ name: sc.name, frames: Math.round(sc.sec * FPS), start: starts[k] }));
    },
    // k番目の場面の i コマ目を描く（同じ場面は 0 から順に呼ぶこと）
    frame(k, i) {
      sceneStart = starts[k];
      scenes[k].draw(i / FPS, i);
    },
    events: () => events,
  };
}
