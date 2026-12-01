import './fonts.css'; // ロゴに合わせた見出しの書体（使う文字の分だけ同梱。scripts/font-subset.mjs）
import * as THREE from 'three';
import { createGame } from './game.js';
import { LEVELS } from './levels.js';
import { slamGapMs } from './judge.js';
import { loadBest, saveBest } from './record.js';
import { replayPlan, cutAt } from './replay.js';
import { loadHero } from './scene/hero.js';
import { buildStage, skyColor } from './scene/stage.js';
import { sideCamera, snapSideCamera, replayCamera, shake, applyShake } from './scene/camera.js';
import { initEffects, dust, shockwave, burn, updateEffects, clearEffects } from './scene/effects.js';
import { heroAltitude, heroStateAt, rollDurSec } from './scene/timeline.js';
import * as UI from './ui.js';
import * as Audio from './audio.js';

const LAST = LEVELS.length - 1;
const storage = (() => { try { return window.localStorage; } catch { return null; } })();

// ---- three.js ----
const canvas = document.getElementById('game');
// logarithmicDepthBuffer：高い所から地面や街を見たときのちらつき（奥行きの精度不足）を防ぐ
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x8fc3ee, 200, 3000);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 120000);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xdfefff, 0x5a6a55, 1.6));
const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
sun.position.set(-3, 10, 4);
scene.add(sun);

// 宇宙の星
const starGeo = new THREE.BufferGeometry();
const sp = [];
for (let i = 0; i < 1500; i++) {
  const v = new THREE.Vector3().randomDirection().multiplyScalar(40000);
  sp.push(v.x, v.y, v.z);
}
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, fog: false }));
camera.add(stars);

// 宇宙から見える地球と月（カメラについて動く背景）
const planetTex = (draw) => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const earth = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, depthWrite: false, map: planetTex((g) => {
  const gr = g.createRadialGradient(128, 128, 90, 128, 128, 128);
  gr.addColorStop(0, '#2a6fd0'); gr.addColorStop(0.93, '#3f8be8'); gr.addColorStop(0.97, '#9fd4ff'); gr.addColorStop(1, 'rgba(159,212,255,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3f9a4a';
  for (const [x, y, r] of [[90, 100, 30], [150, 150, 26], [120, 180, 18], [170, 90, 16]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0.6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,.55)';
  for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(40 + Math.random() * 176, 40 + Math.random() * 176, 20, 5, Math.random() * 3, 0, Math.PI * 2); g.fill(); }
}) }));
earth.renderOrder = -1;
camera.add(earth);
const moon = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, depthWrite: false, map: planetTex((g) => {
  g.fillStyle = '#c9c7bf'; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#a9a69c';
  for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(30 + Math.random() * 196, 30 + Math.random() * 196, 6 + Math.random() * 18, 0, Math.PI * 2); g.fill(); }
}) }));
moon.renderOrder = -1;
camera.add(moon);

function updatePlanets(levelIndex, alt) {
  const space = alt.visual > 12000;
  earth.visible = space;
  moon.visible = LEVELS[levelIndex].id === 'moon' && alt.visual > 30000;
  if (!space) return;
  // 高度が下がるほど地球が大きく、画面下から迫ってくる
  const k = Math.min(1, (alt.visual - 12000) / 48000);
  const size = 9000 - 7000 * k;
  earth.position.set(0, -2600 - 900 * k, -5000);
  earth.scale.set(size, size, 1);
  earth.material.opacity = Math.min(1, (alt.visual - 12000) / 4000);
  earth.material.transparent = true;
  const mk = Math.min(1, (alt.visual - 30000) / 30000);
  moon.position.set(500, 900 + 1800 * (1 - mk), -5000);
  moon.scale.setScalar(300 + 2600 * mk);
}

initEffects(scene);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---- ゲーム ----
const game = createGame({ now: () => performance.now() });
game.bestIndex = loadBest(storage);
let hero;
let stage;
let stageLevel = -1;
let prevState = null;
let replayStart = 0;
let plan = null;
let pausedAt = null;
let lastFrame = performance.now();
let prevReplayScene = -Infinity;
let lastCut = null;

function ensureStage(levelIndex) {
  if (stageLevel === levelIndex) return;
  stage?.dispose();
  stage = buildStage(scene, levelIndex);
  stageLevel = levelIndex;
}

// 完璧のときは、床を打ったあと少しスローに見せる
function visualTime(s, outcome, levelIndex) {
  if (outcome !== 'perfect') return s;
  const slam = slamGapMs(levelIndex) / 1000;
  if (s <= slam) return s;
  const d = s - slam;
  return slam + (d < 0.6 ? d * 0.4 : 0.24 + (d - 0.6));
}

// 着地のあと、結果の動きを見せてからリプレイへ移るまでの秒
function holdSec(outcome, levelIndex) {
  if (outcome === 'miss') return 1.3;
  if (outcome === 'perfect') return rollDurSec(levelIndex) + 0.36 + 1.1;
  return rollDurSec(levelIndex) + 0.9;
}

const tmp = new THREE.Vector3();
const sky = new THREE.Color();

function renderHero(s, outcome, levelIndex) {
  const st = heroStateAt(s, outcome, levelIndex);
  hero.setPose(st.pose, st.t, st.y, st.z);
  const alt = s < 0 ? heroAltitude(s, levelIndex) : { visual: 0, real: 0, phase: 'ground' };
  stage.setShadow(st.y, hero.root.position.z + 0.3);
  skyColor(alt.visual, sky);
  scene.background = sky;
  scene.fog.color.copy(sky);
  scene.fog.near = 150 + alt.visual * 0.5;
  scene.fog.far = 2500 + alt.visual * 3;
  stars.material.opacity = Math.min(1, Math.max(0, (alt.visual - 12000) / 10000));
  stars.visible = stars.material.opacity > 0;
  updatePlanets(levelIndex, alt);
  return alt;
}

function onJudge(j, levelIndex) {
  UI.showJudge(j);
  Audio.playJingle(j);
  if (j === 'perfect') {
    shockwave(hero.leftHand(tmp));
    shake(camera, 0.35);
    Audio.playSfx('slam');
  } else if (j === 'miss') {
    dust(new THREE.Vector3(0, 0, 0.6), 0.4 + 0.6 * (levelIndex / LAST));
    shake(camera, 0.3 + 0.5 * (levelIndex / LAST));
    Audio.playSfx('splat');
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!hero || pausedAt !== null) return;

  game.update();
  const L = game.levelIndex;
  if (game.state !== prevState) onStateChange(prevState, game.state);
  prevState = game.state;

  switch (game.state) {
    case 'title': {
      ensureStage(0);
      renderHero(-LEVELS[0].fallSec, 'good', 0);
      hero.setPose('heroPose', 1, 6, 0.2);
      stage.setShadow(6, 0);
      snapSideCamera(camera, 4.5, 0);
      camera.position.set(-11, 4.5, 2);
      camera.lookAt(0, 4.5, 0.5);
      break;
    }
    case 'falling':
    case 'rolling':
    case 'landed': {
      ensureStage(L);
      const s = (now - game.impactMs()) / 1000;
      const outcome = game.lastJudge ?? 'good';
      const alt = renderHero(visualTime(s, outcome, L), outcome, L);
      if (game.state === 'falling') UI.setAltitude(alt.real);
      burn(hero, LEVELS[L].id === 'moon' && alt.real < 150000 && alt.real > 20000, dt);
      sideCamera(camera, Math.max(0, hero.root.position.y), hero.root.position.z, alt.phase, dt);
      if (game.state === 'landed' && s > holdSec(game.lastJudge, L)) {
        game.startReplay();
      }
      break;
    }
    case 'replay': {
      const elapsed = (now - replayStart) / 1000;
      const c = cutAt(elapsed, plan);
      if (!c) { game.finishReplay(); break; }
      renderHero(c.sceneTimeSec, game.lastJudge, L);
      burn(hero, false);
      if (c.cut !== lastCut) {
        // 角度が変わったら、受け身を始めから見せ直す（土煙や衝撃波も出し直す）
        UI.showReplay(c.cut);
        lastCut = c.cut;
        clearEffects();
        prevReplayScene = -Infinity;
      }
      // リプレイの中でも、着地と床を打つ瞬間の演出を出し直す
      const slam = slamGapMs(L) / 1000;
      if (game.lastJudge === 'perfect' && prevReplayScene < slam && c.sceneTimeSec >= slam) {
        shockwave(hero.leftHand(tmp)); shake(camera, 0.15); Audio.playSfx('slam');
      }
      if (game.lastJudge === 'miss' && prevReplayScene < 0 && c.sceneTimeSec >= 0) {
        dust(new THREE.Vector3(0, 0, 0.6), 0.5); Audio.playSfx('splat');
      }
      prevReplayScene = c.sceneTimeSec;
      replayCamera(camera, c.cut, hero.center(tmp));
      updateEffects(dt * plan.timeScale);
      stage.update(dt * plan.timeScale);
      applyShake(camera, dt);
      renderer.render(scene, camera);
      return;
    }
    case 'clear': {
      // 決めポーズを正面から（主人公はカメラ側 = -X を向いている）
      hero.setPose('heroPose', 1, 0, 0);
      stage.setShadow(0, 0.3);
      hero.center(tmp);
      camera.position.set(tmp.x - 4.2, tmp.y + 0.2, tmp.z + 1.2);
      camera.lookAt(tmp.x, tmp.y + 0.1, tmp.z);
      break;
    }
    default:
      break;
  }
  updateEffects(dt);
  stage?.update(dt);
  applyShake(camera, dt);
  renderer.render(scene, camera);
}

function onStateChange(from, to) {
  const L = game.levelIndex;
  if (to === 'title') {
    UI.showTitle(game.bestIndex, false);
  }
  if (to === 'falling') {
    clearEffects();
    ensureStage(L);
    UI.showFall(L);
    const s0 = -LEVELS[L].fallSec;
    hero.setPose('fall', 0, heroAltitude(s0, L).visual, 0);
    snapSideCamera(camera, hero.root.position.y, 0);
    Audio.playBgm('fall', { rate: 1 + 0.15 * (L / LAST) });
  }
  if (to === 'rolling') {
    UI.showRolling();
    Audio.playSfx('land');
    dust(new THREE.Vector3(0, 0, 0.4), 0.15);
  }
  if (to === 'landed') onJudge(game.lastJudge, L);
  if (to === 'replay') {
    plan = replayPlan(game.lastJudge, L);
    replayStart = performance.now();
    prevReplayScene = -Infinity;
    lastCut = null;
    clearEffects();
  }
  if (to === 'result') {
    saveBest(storage, game.bestIndex);
    UI.showResult(L, game.bestIndex);
    Audio.playBgm('title');
  }
  if (to === 'clear') {
    saveBest(storage, game.bestIndex);
    UI.showClear();
    Audio.playBgm('clear');
  }
}

let titleShown = false;

// 確認用：?debugLevel=3 で東京タワーから始める
const debugLevel = (() => {
  const n = Number(new URLSearchParams(location.search).get('debugLevel'));
  return Number.isInteger(n) && n > 0 && n < LEVELS.length ? n : 0;
})();

// ---- 入力：タップ / クリック / スペース ----
function press(timeStamp) {
  Audio.initAudio();
  if (!hero) return; // 読み込み中は始めない
  // 最初のタップは音を出してタイトル曲を流すだけ（ブラウザはタップがあるまで音を出せない）
  if (game.state === 'title' && !titleShown) {
    titleShown = true;
    UI.showTitle(game.bestIndex, true);
    Audio.playBgm('title');
    return;
  }
  if (game.state === 'title' || game.state === 'result' || game.state === 'clear') {
    game.start(game.state === 'title' ? debugLevel : 0);
    return;
  }
  game.tap(timeStamp);
}
addEventListener('pointerdown', (e) => { e.preventDefault(); press(e.timeStamp); }, { passive: false });
// iPhone などは「指を離したとき」でないと音を出せないので、そこでも音を有効にする
addEventListener('pointerup', () => Audio.initAudio());
addEventListener('touchend', () => Audio.initAudio());
addEventListener('keydown', (e) => {
  if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter')) return;
  e.preventDefault();
  press(e.timeStamp);
});

// ---- アプリの切り替え：落下を止めて、戻ったら続きから ----
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (pausedAt === null) { pausedAt = performance.now(); game.pause(); Audio.stopBgm(); }
  } else if (pausedAt !== null) {
    replayStart += performance.now() - pausedAt;
    pausedAt = null;
    game.resume();
    lastFrame = performance.now();
    if (['falling', 'rolling', 'landed', 'replay'].includes(game.state)) Audio.playBgm('fall', { rate: 1 + 0.15 * (game.levelIndex / LAST) });
  }
});

// ---- 起動 ----
const loading = document.createElement('div');
loading.className = 'center';
loading.style.cssText = 'position:fixed;top:50%;left:0;right:0;color:#fff;text-align:center;font:700 18px system-ui';
loading.textContent = '読み込み中…';
document.body.appendChild(loading);
loadHero(scene, './models/hero.glb.js').then((h) => {
  hero = h;
  loading.remove();
}).catch((e) => {
  loading.textContent = '主人公を読み込めませんでした。ページを再読み込みしてください。';
  console.error(e);
});
requestAnimationFrame(frame);

// テスト・確認用の入口
window.__ukemi = { game, press, audio: Audio.audioState };
