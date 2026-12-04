import './fonts.css'; // ロゴに合わせた見出しの書体（使う文字の分だけ同梱。scripts/font-subset.mjs）
import * as THREE from 'three';
import { createGame } from './game.js';
import { LEVELS } from './levels.js';
import { loadBest, saveBest } from './record.js';
import { replayPlan, cutAt } from './replay.js';
import { loadHero } from './scene/hero.js';
import { buildStage, skyColor } from './scene/stage.js';
import { sideCamera, snapSideCamera, replayCamera, shake, applyShake } from './scene/camera.js';
import { initEffects, dust, shockwave, burn, updateEffects, clearEffects } from './scene/effects.js';
import { heroAltitude, heroStateAt, rollDurSec } from './scene/timeline.js';
import * as UI from './ui.js';
import { setMode, modeId, stages } from './mode.js';
import { pinchHeroAt, pinchObjectAt } from './scene/pinch-timeline.js';
import { buildPinchStage } from './scene/pinch-stage.js';
import { preRollSec, slamSec } from './scene/timeline.js';
import { pickMimeType, extensionFor, clipRange, shareText, shareTextFail, xIntentUrl } from './share.js';
import { loadOverlayAssets, drawOverlay } from './overlay.js';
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

const isPinch = () => modeId() === 'pinch';

function ensureStage(levelIndex) {
  const key = `${modeId()}:${levelIndex}`;
  if (stageLevel === key) return;
  stage?.dispose();
  stage = isPinch() ? buildPinchStage(scene, levelIndex) : buildStage(scene, levelIndex);
  stageLevel = key;
}

// 完璧のときは、床を打ったあと少しスローに見せる
function visualTime(s, outcome, levelIndex) {
  if (outcome !== 'perfect') return s;
  const slam = slamSec(levelIndex);
  if (s <= slam) return s;
  const d = s - slam;
  return slam + (d < 0.6 ? d * 0.4 : 0.24 + (d - 0.6));
}

// 着地のあと、結果の動きを見せてからリプレイへ移るまでの秒
function holdSec(outcome, levelIndex) {
  if (outcome === 'miss') return isPinch() ? 1.8 : 1.3;
  const rolls = preRollSec(levelIndex) + rollDurSec(levelIndex);
  if (outcome === 'perfect') return rolls + 0.36 + 1.1;
  return rolls + 0.9;
}

const tmp = new THREE.Vector3();
const sky = new THREE.Color();

const PINCH_SKY = new THREE.Color(0x9cc8ec);
const EVENING_SKY = new THREE.Color(0xf2a86b);

// 人生のピンチ編：主人公（なぜか回転して向きを変える）と、ぶつかってくるもの
function renderPinch(s, outcome, levelIndex) {
  const st = pinchHeroAt(s, outcome, levelIndex);
  hero.base.position.z = st.baseZ ?? 0;
  hero.setYaw(st.yaw);
  hero.setPose(st.pose, st.t, st.y, st.z, st.opts);
  stage.updateObjects(s);
  hero.worldPos(tmp);
  stage.setShadow(st.y, tmp.z, st.groundY ?? 0);
  const sk = stages()[levelIndex].id === 'slap' ? EVENING_SKY : PINCH_SKY;
  scene.background = sk;
  scene.fog.color.copy(sk);
  scene.fog.near = 150; scene.fog.far = 2500;
  stars.visible = false;
  earth.visible = false; moon.visible = false;
  return { visual: st.y, real: 0, phase: s < 0 ? 'fall' : 'ground', worldZ: st.worldZ };
}

// 人生のピンチ編のカメラ
//   ぶつかる前：迫ってくるものの線に沿って、主人公の斜め後ろから見る（縦画面でも遠くから来るのが見える）
//   ぶつかったあと：真横から見て、転がるのを追う
const pinchLook = new THREE.Vector3();
const camWant = new THREE.Vector3();
const lookWant = new THREE.Vector3();
function pinchCamera(s, levelIndex, dt, snap = false) {
  hero.worldPos(tmp);
  const st = stages()[levelIndex];
  const o = pinchObjectAt(s, levelIndex);
  const yc = 1.0 + (tmp.y > 0 ? tmp.y * 0.7 : tmp.y); // 穴に落ちたら下までついていく
  const side = () => {
    if (tmp.y < -0.9) { camWant.set(-6.5, Math.min(-0.3, tmp.y + 1.2), tmp.z); lookWant.set(0, tmp.y + 0.6, tmp.z); return; } // 地面の下（断面）
    camWant.set(-6.5, yc + 1.0, tmp.z); lookWant.set(0, yc, tmp.z);
  };
  if (s < 0 && (st.from === 'front' || st.from === 'back')) {
    const sign = st.from === 'front' ? 1 : -1; // 迫ってくる側
    const ahead = Math.max(-8, Math.min(8, o.z - tmp.z));
    camWant.set(-1.7, 2.2, tmp.z - sign * 5.6);
    lookWant.set(-0.2, 1.2 + Math.min(2, Math.max(0, o.y - 1) * 0.3), tmp.z + ahead * 0.35);
  } else if (s < 0 && st.from === 'above') {
    camWant.set(-10, 2.2, tmp.z + 1.2);
    lookWant.set(0, 3.6, tmp.z + 1.6);
  } else {
    side();
  }
  // 吹っ飛ぶ主人公をしっかり追う。穴に落ちていくときはぴったり
  const k = snap || tmp.y < -0.9 ? 1 : 1 - Math.exp(-dt * (s < 0 ? 9 : 8));
  camera.position.lerp(camWant, k);
  pinchLook.lerp(lookWant, k);
  camera.lookAt(pinchLook);
}

// モードに合わせて、主人公を描いてカメラを動かす（プレイ・動画で共通）
function renderScene(s, outcome, levelIndex, dt, { snap = false } = {}) {
  if (isPinch()) {
    const alt = renderPinch(s, outcome, levelIndex);
    pinchCamera(s, levelIndex, dt, snap);
    return alt;
  }
  const alt = renderHero(s, outcome, levelIndex);
  burn(hero, LEVELS[levelIndex].id === 'moon' && alt.real < 150000 && alt.real > 20000, dt);
  if (snap) snapSideCamera(camera, hero.root.position.y, 0);
  else sideCamera(camera, Math.max(0, hero.root.position.y), hero.root.position.z, alt.phase, dt);
  return alt;
}

function renderHero(s, outcome, levelIndex) {
  hero.base.position.z = 0;
  hero.setYaw(0);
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
  if (!hero || pausedAt !== null || recording) return;

  game.update();
  const L = game.levelIndex;
  if (game.state !== prevState) onStateChange(prevState, game.state);
  prevState = game.state;

  switch (game.state) {
    case 'title': {
      if (isPinch()) setMode('fall'); // タイトルの背景は落下編の家の屋根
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
      const alt = renderScene(visualTime(s, outcome, L), outcome, L, dt);
      if (game.state === 'falling' && !isPinch()) UI.setAltitude(alt.real);
      if (isPinch()) pinchLines(s);
      if (game.state === 'landed' && s > holdSec(game.lastJudge, L)) {
        game.startReplay();
      }
      break;
    }
    case 'replay': {
      const elapsed = (now - replayStart) / 1000;
      const c = cutAt(elapsed, plan);
      if (!c) { game.finishReplay(); break; }
      if (isPinch()) renderPinch(c.sceneTimeSec, game.lastJudge, L);
      else { renderHero(c.sceneTimeSec, game.lastJudge, L); burn(hero, false); }
      if (c.cut !== lastCut) {
        // 角度が変わったら、受け身を始めから見せ直す（土煙や衝撃波も出し直す）
        UI.showReplay(c.cut);
        lastCut = c.cut;
        clearEffects();
        prevReplayScene = -Infinity;
      }
      // リプレイの中でも、着地と床を打つ瞬間の演出を出し直す
      const slam = slamSec(L);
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
      hero.setYaw(0);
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
    // 一度タップしたあと（音が使える）なら、モードのボタンを出したまま
    UI.showTitle(titleShown, bests());
  }
  if (to === 'falling') {
    clearEffects();
    ensureStage(L);
    UI.showFall(L);
    lineShown = null;
    renderScene(-stages()[L].fallSec, 'good', L, 0, { snap: true });
    Audio.playBgm('fall', { rate: 1 + 0.15 * (L / (stages().length - 1)) });
  }
  if (to === 'rolling') {
    UI.showRolling();
    Audio.playSfx('land');
    if (isPinch()) Audio.playSfx('whoosh');
    dust(new THREE.Vector3(0, 0, 0.4), 0.15);
  }
  if (to === 'landed') {
    onJudge(game.lastJudge, L);
    const line = stages()[L].successLine;
    if (isPinch() && line && game.lastJudge !== 'miss') setTimeout(() => UI.showLine(line, 'success'), 700);
  }
  if (to === 'replay') {
    plan = replayPlan(game.lastJudge, L);
    replayStart = performance.now();
    prevReplayScene = -Infinity;
    lastCut = null;
    clearEffects();
  }
  if (to === 'result') {
    saveBest(storage, game.bestIndex);
    const lc = game.lastCleared;
    UI.showResult(L, game.bestIndex, { canVideo: canRecord() && !!lc, clearedName: lc ? stages()[lc.levelIndex].name : '' });
    UI.setXLink(xIntentUrl(lc ? shareText(lc.levelIndex, false) : shareTextFail(), shareUrl));
    Audio.playBgm('title');
    resetClip();
  }
  if (to === 'clear') {
    saveBest(storage, game.bestIndex);
    UI.showClear({ canVideo: canRecord(), pinch: isPinch() });
    UI.setXLink(xIntentUrl(shareText(stages().length - 1, true), shareUrl));
    Audio.playBgm('clear');
    resetClip();
  }
}

let titleShown = false;
// 各モードの最高記録
function bests() {
  const cur = modeId();
  const out = {};
  for (const id of ['fall', 'pinch']) { setMode(id); out[id] = loadBest(storage); }
  setMode(cur);
  return out;
}
let lineShown = null;
function pinchLines(s) {
  const l = stages()[game.levelIndex];
  if (!l.beforeLine) return;
  const at = l.id === 'exam' ? -0.9 : -1.4;
  if (s > at && s < 0 && lineShown !== l.id) { lineShown = l.id; UI.showLine(l.beforeLine, 'before'); }
}

// 確認用：?debugLevel=3 で東京タワーから始める
const debugLevel = (() => {
  const n = Number(new URLSearchParams(location.search).get('debugLevel'));
  return Number.isInteger(n) && n > 0 && n < 30 ? n : 0;
})();
// 確認用：?mode=pinch で人生のピンチ編をすぐ始める
const debugMode = new URLSearchParams(location.search).get('mode');

// モードを選んで始める
function startMode(id, from = 0) {
  setMode(id);
  game.bestIndex = loadBest(storage);
  game.start(Math.min(from, stages().length - 1));
}

// ---- 入力：タップ / クリック / スペース ----
function press(timeStamp) {
  Audio.initAudio();
  if (!hero) return; // 読み込み中は始めない
  // 最初のタップは音を出してタイトル曲を流すだけ（ブラウザはタップがあるまで音を出せない）
  if (game.state === 'title' && !titleShown) {
    titleShown = true;
    UI.showTitle(true, bests());
    Audio.playBgm('title');
    return;
  }
  if (game.state === 'title') {
    if (debugMode) startMode(debugMode, debugLevel);
    return; // モードはボタンで選ぶ
  }
  if (game.state === 'result' || game.state === 'clear') return; // 「もう一度」ボタンで始める
  game.tap(timeStamp);
}
addEventListener('pointerdown', (e) => {
  if (e.target.closest?.('.actions, .making')) return; // ボタンや動画はそれぞれで扱う
  e.preventDefault();
  press(e.timeStamp);
}, { passive: false });
// iPhone などは「指を離したとき」でないと音を出せないので、そこでも音を有効にする
addEventListener('pointerup', () => Audio.initAudio());
addEventListener('touchend', () => Audio.initAudio());
addEventListener('keydown', (e) => {
  if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter')) return;
  if (recording) return;
  e.preventDefault();
  if (game.state === 'title' && titleShown) { startMode('fall'); return; }
  if (game.state === 'result' || game.state === 'clear') { game.start(0); return; }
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

// ---- 結果の動画と共有 ----
let recording = false;
let clip = null; // { blob, url, ext }
const inArtifact = typeof window.claude?.use === 'function';
// 投稿に入れる遊び場所のリンク（Claude のリンクで開いているときは、公開用のリンク）
const ARTIFACT_URL = 'https://claude.ai/artifact/5jZH9yEDWooWyzkDXbnNYd';
const shareUrl = inArtifact ? ARTIFACT_URL : location.origin + location.pathname;
const downloadsReady = inArtifact ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);

function canRecord() {
  return typeof MediaRecorder !== 'undefined'
    && typeof HTMLCanvasElement.prototype.captureStream === 'function'
    && !!pickMimeType((t) => MediaRecorder.isTypeSupported(t));
}

function resetClip() {
  if (clip) URL.revokeObjectURL(clip.url);
  clip = null;
}

// 最後にクリアした段階の「落下から着地まで」を横から再生しながら録画する
async function makeClip() {
  const target = game.state === 'clear' ? { levelIndex: stages().length - 1, judge: game.lastJudge } : game.lastCleared;
  if (recording || !target || !canRecord()) return;
  recording = true;
  UI.showMaking(true);
  const W = 720, H = 1280;
  try {
    await loadOverlayAssets();
    const { levelIndex: L, judge } = target;
    const mime = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
    const rec = document.createElement('canvas');
    rec.width = W; rec.height = H;
    const ctx2d = rec.getContext('2d');
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // 動画では主人公を少し下に映して、上のロゴ・文字と顔が重ならないようにする
    camera.setViewOffset(W, H, 0, -H * (isPinch() ? 0.02 : 0.17), W, H);
    camera.updateProjectionMatrix();
    ensureStage(L);
    clearEffects();

    const stream = rec.captureStream(30);
    Audio.recordingAudioStream()?.getAudioTracks().forEach((t) => stream.addTrack(t));
    const mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
    const chunks = [];
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise((r) => { mr.onstop = r; });

    const { startSec, endSec } = clipRange(L);
    const slam = slamSec(L);
    renderScene(startSec, judge, L, 0, { snap: true });
    Audio.stopBgm();
    Audio.playBgm('fall', { rate: 1 + 0.15 * (L / LAST) });
    mr.start(200);

    await new Promise((resolve) => {
      const t0 = performance.now();
      let last = t0;
      let prevS = -Infinity;
      const step = (now) => {
        const s = startSec + (now - t0) / 1000;
        const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
        last = now;
        const alt = renderScene(visualTime(s, judge, L), judge, L, dt);
        if (prevS < 0 && s >= 0) { Audio.playSfx('land'); dust(new THREE.Vector3(0, 0, 0.4), 0.15); }
        if (prevS < slam && s >= slam) {
          if (judge === 'perfect') { shockwave(hero.leftHand(tmp)); shake(camera, 0.35); Audio.playSfx('slam'); }
          Audio.playJingle(judge);
        }
        prevS = s;
        updateEffects(dt);
        stage.update(dt);
        applyShake(camera, dt);
        renderer.render(scene, camera);
        ctx2d.drawImage(renderer.domElement, 0, 0, W, H);
        drawOverlay(ctx2d, W, H, { levelIndex: L, altitude: s < 0 && !isPinch() ? alt.real : null, label: isPinch() && s < 0 ? stages()[L].heightLabel : null, judge, judgeShown: s >= slam, s });
        if (s < endSec) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    mr.stop();
    await stopped;
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    resetClip();
    clip = { blob, url: URL.createObjectURL(blob), ext: extensionFor(mime) };
  } catch (e) {
    console.error(e);
    UI.toast('動画をつくれませんでした');
  } finally {
    camera.clearViewOffset();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    resize();
    clearEffects();
    burn(hero, false);
    Audio.playBgm(game.state === 'clear' ? 'clear' : 'title');
    UI.showMaking(false);
    recording = false;
  }
  if (!clip) return;
  const file = new File([clip.blob], `maemawari-ukemi-man.${clip.ext}`, { type: clip.blob.type });
  const canShare = !inArtifact && !!navigator.canShare?.({ files: [file] });
  const canSave = !!(await downloadsReady);
  UI.showVideoReady(clip.url, { canShare, canSave: canSave || (!canShare && !inArtifact) });
}

function shareTextNow() {
  if (game.state === 'clear') return shareText(stages().length - 1, true);
  return game.lastCleared ? shareText(game.lastCleared.levelIndex, false) : shareTextFail();
}

async function shareClip() {
  if (!clip) return;
  const file = new File([clip.blob], `maemawari-ukemi-man.${clip.ext}`, { type: clip.blob.type });
  try {
    await navigator.share({ files: [file], text: shareUrl ? `${shareTextNow()}\n${shareUrl}` : shareTextNow() });
  } catch (e) {
    if (e?.name !== 'AbortError') UI.toast('共有できませんでした');
  }
}

async function saveClip() {
  if (!clip) return;
  const filename = `maemawari-ukemi-man.${clip.ext}`;
  const dl = await downloadsReady;
  if (dl) {
    try {
      await dl.save({ filename, data: clip.blob });
      UI.toast('動画を保存しました');
    } catch (e) {
      if (e?.code !== 'declined') UI.toast('保存できませんでした');
    }
    return;
  }
  // 普通のサイトで共有シートが使えないとき（PCなど）：そのままダウンロード
  const a = document.createElement('a');
  a.href = clip.url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
}

document.getElementById('ui').addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-act]');
  if (!b || recording) return;
  const act = b.dataset.act;
  if (act === 'video') makeClip();
  if (act === 'share') shareClip();
  if (act === 'save') saveClip();
  if (act === 'again') game.start(0);
  if (act === 'mode-fall') startMode('fall', debugLevel);
  if (act === 'mode-pinch') startMode('pinch', debugLevel);
  if (act === 'title') { resetClip(); game.toTitle(); Audio.playBgm('title'); }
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
window.__ukemi = {
  game, press, audio: Audio.audioState,
  // 確認用：今の段階を、ぶつかる（着地する）瞬間から s 秒の時点で止めて描く
  debugAt(s, outcome = s < 0 ? 'good' : 'perfect') {
    recording = true;
    const L = game.levelIndex;
    ensureStage(L);
    renderScene(s, outcome, L, 1 / 30, { snap: true });
    stage.update?.(0);
    // 確認用：カメラを好きな位置に置く（{ pos: [x,y,z], look: [x,y,z] }）
    if (this.cam) { camera.position.set(...this.cam.pos); camera.lookAt(...this.cam.look); }
    renderer.render(scene, camera);
  },
};

// 宣伝動画の撮影用（?film=1 のときだけ読み込む）
if (new URLSearchParams(location.search).has('film')) {
  document.getElementById('ui').style.display = 'none';
  const wait = setInterval(() => {
    if (!hero) return;
    clearInterval(wait);
    const api = {
      renderer, scene, camera, hero, ensureStage, getStage: () => stage, renderHero, renderScene, visualTime,
      stop: () => { recording = true; }, // 通常の描画を止める
    };
    // ?film=pinch は人生のピンチ編の宣伝動画
    if (new URLSearchParams(location.search).get('film') === 'pinch') import('./film-pinch.js').then((m) => m.setupFilmPinch(api));
    else import('./film.js').then((m) => m.setupFilm(api));
  }, 100);
}
