// 「人生のピンチ編」の宣伝動画（?film=pinch）。film.js と同じく1コマずつ描いて 720×1280 のキャンバスに字幕つきで出す
import * as THREE from 'three';
import { setMode } from './mode.js';
import { PINCH } from './pinch.js';
import { slamSec } from './scene/timeline.js';
import { dust, shockwave, updateEffects, clearEffects } from './scene/effects.js';
import { shake, applyShake } from './scene/camera.js';
import { metalText, rays, loadOverlayAssets } from './overlay.js';
import { filmKit, FONT, INK, ease, back } from './film-kit.js';

const W = 720, H = 1280, FPS = 30, DT = 1 / FPS;
const at = (id) => PINCH.findIndex((p) => p.id === id);

export function setupFilmPinch(api) {
  const { renderer, scene, camera, hero, ensureStage, renderScene, visualTime } = api;
  setMode('pinch');
  api.stop();
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  cv.style.cssText = 'position:fixed;left:0;top:0;width:720px;height:1280px;z-index:10';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
  const tmp = new THREE.Vector3();
  const events = []; // 音の出る瞬間 { t, kind, name }
  let sceneStart = 0;
  let prevS = -Infinity;
  const ev = (t, kind, name) => events.push({ t: +(sceneStart + t).toFixed(3), kind, name });
  const { plain, popIn, chip, scaled, tapMark, heroScreen, logo, dim, flash } = filmKit({ ctx, camera, hero, W, H });

  // ある瞬間のゲーム画面を描く（プレイと同じ renderScene を使う）
  function sim(L, outcome, s, t, { first = false, sfx = true, front = false, sideBefore = false } = {}) {
    // ぶつかったら横からのカメラにパッと切り替え、吹っ飛ぶ主人公にぴったりついていく
    renderScene(visualTime(s, outcome, L), outcome, L, DT, { snap: first || s >= 0 });
    const slam = slamSec(L);
    if (prevS < 0 && s >= 0) {
      dust(hero.worldPos(tmp).clone(), 0.25); shake(camera, 0.25);
      if (sfx) ev(t, 'sfx', 'whoosh');
    }
    if (outcome === 'perfect' && prevS < slam && s >= slam) {
      shockwave(hero.leftHand(tmp)); shake(camera, 0.35);
      if (sfx) ev(t, 'sfx', 'slam');
    }
    prevS = s;
    if (sideBefore && s < 0) {
      // ぶつかる前も横から（彼女と主人公が並んで見えるように）
      hero.worldPos(tmp);
      camera.position.set(-4.4, 1.55, tmp.z + 0.45);
      camera.lookAt(0, 1.15, tmp.z + 0.45);
    }
    if (front) {
      hero.center(tmp);
      camera.position.set(tmp.x - 3.0, tmp.y + 0.35, tmp.z + 0.7);
      camera.lookAt(tmp.x, tmp.y + 0.15, tmp.z);
    }
    updateEffects(DT);
    applyShake(camera, DT);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  const blit = () => ctx.drawImage(renderer.domElement, 0, 0, W, H);
  const start = (L) => { ensureStage(L); clearEffects(); prevS = -Infinity; };
  const ready = () => api.getStage()?.isReady?.() ?? true;
  const kanzen = (t, t0, y = 420) => {
    rays(ctx, W / 2, y, 420, t);
    scaled(popIn(t, t0, 0.3), W / 2, y, () => metalText(ctx, '完璧！', W / 2, y, 150, 'red'));
    flash(0.8 * (1 - Math.min(1, (t - t0) / 0.15)));
  };
  const stageName = (L, tc, y = 1050) => {
    const p = PINCH[L];
    scaled(popIn(tc, 0, 0.22), W / 2, y, () => metalText(ctx, p.name, W / 2, y, Math.min(100, 600 / p.name.length), 'red'));
    plain(p.heightLabel, W / 2, y + 100, 44);
  };

  const scenes = [
    // 1. つかみ：後ろからトラック → 吹っ飛んで1回転 → 前回り受け身で完璧！
    { name: 'hook', sec: 3.4, L: at('truck'), draw(t, i) {
      const L = this.L, s = -1.25 + t;
      if (i === 0) { start(L); ev(0, 'bgm', 'fall'); }
      sim(L, 'perfect', s, t, { first: i === 0 });
      blit();
      const slam = slamSec(L);
      if (s < 0) {
        metalText(ctx, 'トラックが', W / 2, 190, 86, 'silver');
        metalText(ctx, '来ても', W / 2, 290, 86, 'silver');
      }
      if (s >= slam) kanzen(t, 1.25 + slam);
      if (Math.abs(s - slam) < DT / 2) ev(t, 'jingle', 'perfect');
      if (t > 2.6) scaled(popIn(t, 2.6), W / 2, 1090, () => metalText(ctx, '受け身で無傷！', W / 2, 1090, 84, 'red'));
    } },
    // 2. 新モード
    { name: 'newmode', sec: 2.8, L: at('slap'), draw(t, i) {
      const L = this.L;
      if (i === 0) { start(L); ev(0, 'bgm', 'title'); }
      sim(L, 'perfect', 6, t, { sfx: false, front: true, first: i === 0 });
      blit(); dim(0.5);
      logo(W / 2, 250, 560, 1.6 - 0.6 * back(t / 0.4));
      flash(0.7 * (1 - Math.min(1, t / 0.18)));
      if (t > 0.35) {
        const k = popIn(t, 0.35, 0.3);
        scaled(k, W / 2, 610, () => { chip('新モード追加！', 610, '#ffd23f'); });
      }
      if (t > 0.6) {
        const k = popIn(t, 0.6, 0.32);
        rays(ctx, W / 2, 790, 380, t);
        scaled(k, W / 2, 790, () => metalText(ctx, '人生のピンチ編', W / 2, 790, 96, 'red'));
      }
      if (t > 1.3) plain('ころんでも、ぶつかられても', W / 2, 960, 44, { alpha: ease((t - 1.3) / 0.3) });
      if (t > 1.6) plain('前回り受け身で 無傷！', W / 2, 1030, 44, { color: '#ffd23f', alpha: ease((t - 1.6) / 0.3) });
    } },
    // 3. 遊び方（スロー）：バナナの皮
    { name: 'howto', sec: 5.2, L: at('banana'), draw(t, i) {
      const L = this.L, rate = 0.5, s = -1.0 + t * rate;
      if (i === 0) start(L);
      sim(L, 'perfect', s, t, { first: i === 0 });
      blit();
      chip('あそびかた', 120);
      const tImpact = 1.0 / rate, tSlam = tImpact + slamSec(L) / rate;
      if (t < tImpact + 0.35) {
        plain('① ころぶ・ぶつかる瞬間に', W / 2, 230, 46);
        scaled(popIn(t, 0.1), W / 2, 310, () => metalText(ctx, 'タップ！', W / 2, 310, 92, 'red'));
      } else {
        plain('② 手で床を打つ瞬間に', W / 2, 230, 46);
        scaled(popIn(t, tImpact + 0.35), W / 2, 310, () => metalText(ctx, 'もう一度タップ！', W / 2, 310, 80, 'red'));
      }
      const [hx, hy] = heroScreen();
      tapMark(hx, hy + 40, t - tImpact);
      tapMark(hx, hy + 40, t - tSlam);
      if (t >= tSlam) kanzen(t, tSlam, 560);
      plain('※ スロー', W - 30, H - 50, 28, { align: 'right', alpha: 0.8 });
      if (Math.abs(t - tSlam) < DT / 2) ev(t, 'jingle', 'perfect');
    } },
    // 4. いろんなピンチ
    { name: 'stages', sec: 7.8, list: ['train', 'exam', 'bull', 'sumo', 'meteor', 'robot'].map(at),
      pick(t) { const per = this.sec / this.list.length; const j = Math.min(this.list.length - 1, Math.floor(t / per)); return { j, L: this.list[j], tc: t - j * per }; },
      stageFor(t) { return this.pick(t).L; },
      draw(t, i) {
      const { j, L, tc } = this.pick(t);
      const changed = i === 0 || j !== this.lastJ;
      this.lastJ = j;
      if (changed) start(L);
      const s = -0.8 + tc;
      sim(L, 'good', s, tc, { first: changed, sfx: false });
      blit();
      chip('いろんなピンチが 全15ステージ！', 120, '#ffffff');
      stageName(L, tc);
      if (PINCH[L].beforeLine && s < 0.25) plain(PINCH[L].beforeLine, W / 2, 900, 64, { color: '#ffd23f' });
      flash(0.35 * (1 - Math.min(1, tc / 0.08)));
      if (changed) ev(t, 'sfx', 'whoosh');
    } },
    // 5. 最後のピンチ：彼女のビンタ
    { name: 'finale', sec: 4.0, L: at('slap'), draw(t, i) {
      const L = this.L, s = -1.7 + t;
      if (i === 0) start(L);
      sim(L, 'perfect', s, t, { first: i === 0, sideBefore: true });
      blit();
      chip('最後のピンチは…', 120, '#ffffff');
      if (s < -0.1) {
        // 彼女の決めぜりふ（吹き出し）
        const k = popIn(t, 0.25, 0.3);
        scaled(k, W / 2, 300, () => {
          ctx.save();
          ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.roundRect(70, 240, W - 140, 120, 60); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(W / 2 + 60, 356); ctx.lineTo(W / 2 + 120, 420); ctx.lineTo(W / 2 + 120, 356); ctx.fill();
          ctx.font = `44px ${FONT}`; ctx.fillStyle = '#c8102e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('記念日、忘れてたでしょ', W / 2, 302);
          ctx.restore();
        });
      }
      const slam = slamSec(L);
      if (s >= 0 && s < slam) scaled(popIn(t, 1.7, 0.2), W / 2, 330, () => metalText(ctx, 'バチーン！', W / 2, 330, 110, 'silver'));
      if (s >= slam) kanzen(t, 1.7 + slam);
      if (Math.abs(s - slam) < DT / 2) ev(t, 'jingle', 'perfect');
      if (t > 3.1) scaled(popIn(t, 3.1), W / 2, 1090, () => metalText(ctx, 'それでも無傷！', W / 2, 1090, 84, 'red'));
    } },
    // 6. 締め
    { name: 'end', sec: 3.4, L: at('banana'), draw(t, i) {
      const L = this.L;
      if (i === 0) { start(L); ev(0, 'bgm', 'clear'); }
      sim(L, 'perfect', 6, t, { sfx: false, front: true, first: i === 0 });
      blit(); dim(0.5);
      logo(W / 2, 400, 640, back(t / 0.4));
      if (t > 0.3) scaled(popIn(t, 0.3, 0.3), W / 2, 650, () => metalText(ctx, '人生のピンチ編', W / 2, 650, 80, 'red'));
      if (t > 0.6) plain('スマホのブラウザで 今すぐ遊べる！', W / 2, 790, 40, { alpha: ease((t - 0.6) / 0.3) });
      if (t > 0.85) {
        const a = ease((t - 0.85) / 0.3);
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(40, 850, W - 80, 90, 45); ctx.fill();
        ctx.font = `31px ${FONT}`; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('nagashinocat.github.io/ukemi', W / 2, 897);
        ctx.restore();
      }
      if (t > 1.1) plain('#前回り受け身マン', W / 2, 1030, 46, { color: '#ffd23f', alpha: ease((t - 1.1) / 0.3) });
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
    // k番目の場面の i コマ目を描く（同じ場面は 0 から順に呼ぶこと）。牛・力士・彼女のモデルは読み込みを待ってから描く
    async frame(k, i) {
      sceneStart = starts[k];
      const sc = scenes[k];
      const L = sc.stageFor ? sc.stageFor(i / FPS) : sc.L;
      ensureStage(L);
      for (let n = 0; n < 200 && !ready(); n++) await new Promise((r) => setTimeout(r, 50));
      sc.draw(i / FPS, i);
    },
    events: () => events,
  };
}
