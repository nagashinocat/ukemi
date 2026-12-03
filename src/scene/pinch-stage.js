// 人生のピンチ編の舞台と、ぶつかってくるもの（形と色で「それっぽく」）
// 主人公は z 軸の上を動き、カメラは -X 側から見る。奥（+X）が背景。
import * as THREE from 'three';
import { PINCH } from '../pinch.js';
import { pinchObjectAt, STAIRS_TOP_Z } from './pinch-timeline.js';
import { canvasTex, windowTex, mat, box, ground, city, setSeed, rnd } from './stage.js';
import { loadGltf } from './models.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { createRig, applyPose, lerpBones } from './pose.js';
import { POSES } from './poses.js';
import { STAND } from './ukemi-roll.js';
import { bullPose, sumoPose } from './creatures.js';

const lam = (c, extra) => mat(c, extra);
const leanQ = new THREE.Quaternion();
const AXIS_X = new THREE.Vector3(1, 0, 0);
function cyl(rt, rb, h, color, seg = 16) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), lam(color));
}
function sphere(r, color, extra) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), lam(color, extra));
}

// バナナの皮：真ん中のふくらみと軸、まわりに広がって先が少し反った皮が4枚
function bananaPeel() {
  const g = new THREE.Group();
  const skin = canvasTex(256, 64, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#d9c23a'); gr.addColorStop(0.15, '#f6d72e'); gr.addColorStop(0.82, '#f3cf2a'); gr.addColorStop(0.93, '#8a6420'); gr.addColorStop(1, '#3b2a12');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(110,75,25,0.75)';
    for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(30 + rnd() * 180, 8 + rnd() * 48, 1.5 + rnd() * 2.5, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(160,130,30,0.35)'; c.fillRect(0, h / 2 - 1, w * 0.9, 2); // すじ
  });
  const inside = canvasTex(64, 16, (c, w, h) => { c.fillStyle = '#f4ecc8'; c.fillRect(0, 0, w, h); });
  const top = new THREE.MeshLambertMaterial({ map: skin, side: THREE.FrontSide });
  const back = new THREE.MeshLambertMaterial({ map: inside, side: THREE.BackSide });
  const flap = (L, W, curl, ang) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, -W * 0.55);
    sh.quadraticCurveTo(L * 0.45, -W * 1.15, L, 0);
    sh.quadraticCurveTo(L * 0.45, W * 1.15, 0, W * 0.55);
    sh.lineTo(0, -W * 0.55);
    const geo = new THREE.ShapeGeometry(sh, 16);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k);
      const r = x / L;
      uv.setXY(k, r, (y / W + 1) / 2);
      // 先へ行くほど反り上がり、幅方向は少し丸く（皮のカーブ）
      pos.setZ(k, curl * L * r * r + 0.25 * W * (1 - Math.min(1, (y / W) ** 2)) * (1 - r * 0.5));
    }
    geo.computeVertexNormals();
    const piv = new THREE.Group();
    const a = new THREE.Mesh(geo, top), b = new THREE.Mesh(geo, back);
    for (const m of [a, b]) { m.rotation.x = -Math.PI / 2; m.position.set(0.02, 0.012, 0); piv.add(m); }
    piv.rotation.y = ang;
    return piv;
  };
  g.add(flap(0.2, 0.05, 0.35, 0.3), flap(0.18, 0.048, 0.55, 1.9), flap(0.21, 0.052, 0.25, 3.4), flap(0.17, 0.046, 0.6, 4.9));
  // 真ん中（実を食べたあとの根元）と、軸
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 10), lam(0xe9c62c));
  hump.scale.set(1, 0.7, 1); hump.position.y = 0.025; g.add(hump);
  const stem = cyl(0.012, 0.016, 0.07, 0x7a8a2a, 8);
  stem.rotation.z = Math.PI / 2 - 0.5; stem.position.set(-0.04, 0.05, 0); g.add(stem);
  const tip = cyl(0.014, 0.012, 0.012, 0x3b2a12, 8);
  tip.rotation.z = Math.PI / 2 - 0.5; tip.position.set(-0.072, 0.068, 0); g.add(tip);
  g.scale.setScalar(1.7); // 横から見ても分かる大きさに（少しだけ大きめ）
  return g;
}

// 満員電車の乗客（平たい板の絵。いつもこちらを向く）
const RIDERS = [
  { suit: '#25304a', shirt: '#ffffff', tie: '#a3242a', pants: '#25304a', hair: '#1d1712', style: 'short' },
  { suit: '#1a1a1e', shirt: '#1a1a1e', pants: '#1a1a1e', hair: '#141010', style: 'gakuran' },
  { suit: '#c46b7a', shirt: '#f2e7da', pants: '#384058', hair: '#3a2416', style: 'long', skirt: true },
  { suit: '#4c5a3a', shirt: '#e8e0cc', pants: '#2b2b2b', hair: '#6a6a6a', style: 'bald' },
  { suit: '#3a6aa8', shirt: '#3a6aa8', pants: '#2d3a55', hair: '#2a1d14', style: 'hood' },
  { suit: '#4a4a52', shirt: '#ffffff', tie: '#2a4a8a', pants: '#4a4a52', hair: '#2b2118', style: 'short', glasses: true },
  { suit: '#e0d6c4', shirt: '#e0d6c4', pants: '#5a4a3a', hair: '#5b3a22', style: 'bob', skirt: true },
];
const riderTex = RIDERS.map((r) => canvasTex(128, 384, (c, w, h) => {
  const cx = w / 2;
  c.lineJoin = 'round'; c.strokeStyle = '#1b1b1b'; c.lineWidth = 3;
  const shape = (f) => { c.beginPath(); f(); c.fill(); c.stroke(); };
  // 脚
  c.fillStyle = r.pants;
  if (r.skirt) {
    c.fillStyle = '#e8c4a8'; shape(() => { c.rect(cx - 22, 250, 16, 120); c.rect(cx + 6, 250, 16, 120); });
    c.fillStyle = r.pants; shape(() => { c.moveTo(cx - 34, 200); c.lineTo(cx + 34, 200); c.lineTo(cx + 42, 268); c.lineTo(cx - 42, 268); c.closePath(); });
  } else shape(() => { c.moveTo(cx - 30, 205); c.lineTo(cx + 30, 205); c.lineTo(cx + 28, 372); c.lineTo(cx + 3, 372); c.lineTo(cx, 250); c.lineTo(cx - 3, 372); c.lineTo(cx - 28, 372); c.closePath(); });
  c.fillStyle = '#222'; shape(() => { c.rect(cx - 32, 368, 28, 12); c.rect(cx + 4, 368, 28, 12); });
  // 腕と胴
  c.fillStyle = r.suit;
  shape(() => { c.moveTo(cx - 40, 100); c.lineTo(cx - 54, 215); c.lineTo(cx - 40, 218); c.lineTo(cx - 30, 120); c.closePath(); });
  shape(() => { c.moveTo(cx + 40, 100); c.lineTo(cx + 54, 215); c.lineTo(cx + 40, 218); c.lineTo(cx + 30, 120); c.closePath(); });
  shape(() => { c.moveTo(cx - 40, 98); c.quadraticCurveTo(cx, 86, cx + 40, 98); c.lineTo(cx + 34, 212); c.lineTo(cx - 34, 212); c.closePath(); });
  c.fillStyle = '#e8c4a8'; shape(() => { c.arc(cx - 47, 222, 8, 0, Math.PI * 2); }); shape(() => { c.arc(cx + 47, 222, 8, 0, Math.PI * 2); });
  if (r.tie) {
    c.fillStyle = r.shirt; shape(() => { c.moveTo(cx - 14, 92); c.lineTo(cx + 14, 92); c.lineTo(cx, 150); c.closePath(); });
    c.fillStyle = r.tie; shape(() => { c.moveTo(cx - 5, 96); c.lineTo(cx + 5, 96); c.lineTo(cx + 7, 150); c.lineTo(cx, 160); c.lineTo(cx - 7, 150); c.closePath(); });
  }
  if (r.style === 'gakuran') { c.fillStyle = '#d8b040'; for (let y = 110; y < 205; y += 22) { c.beginPath(); c.arc(cx, y, 3.5, 0, Math.PI * 2); c.fill(); } }
  // 首と顔
  c.fillStyle = '#e8c4a8'; shape(() => { c.rect(cx - 9, 72, 18, 20); });
  shape(() => { c.ellipse(cx, 50, 25, 30, 0, 0, Math.PI * 2); });
  // 髪
  c.fillStyle = r.hair;
  if (r.style === 'long') shape(() => { c.moveTo(cx - 27, 50); c.quadraticCurveTo(cx - 30, 10, cx, 14); c.quadraticCurveTo(cx + 30, 10, cx + 27, 50); c.lineTo(cx + 30, 120); c.lineTo(cx + 18, 120); c.lineTo(cx + 18, 42); c.quadraticCurveTo(cx, 28, cx - 18, 42); c.lineTo(cx - 18, 120); c.lineTo(cx - 30, 120); c.closePath(); });
  else if (r.style === 'bob') shape(() => { c.moveTo(cx - 28, 72); c.quadraticCurveTo(cx - 32, 12, cx, 15); c.quadraticCurveTo(cx + 32, 12, cx + 28, 72); c.lineTo(cx + 18, 72); c.lineTo(cx + 18, 40); c.lineTo(cx - 18, 40); c.lineTo(cx - 18, 72); c.closePath(); });
  else if (r.style === 'hood') { c.fillStyle = r.suit; shape(() => { c.moveTo(cx - 32, 95); c.quadraticCurveTo(cx - 36, 8, cx, 10); c.quadraticCurveTo(cx + 36, 8, cx + 32, 95); c.lineTo(cx + 22, 92); c.quadraticCurveTo(cx + 26, 28, cx, 26); c.quadraticCurveTo(cx - 26, 28, cx - 22, 92); c.closePath(); }); }
  else if (r.style !== 'bald') shape(() => { c.moveTo(cx - 26, 46); c.quadraticCurveTo(cx - 28, 14, cx, 17); c.quadraticCurveTo(cx + 28, 14, cx + 26, 46); c.quadraticCurveTo(cx, 30, cx - 26, 46); c.closePath(); });
  else { shape(() => { c.rect(cx - 27, 40, 6, 20); c.rect(cx + 21, 40, 6, 20); }); }
  // 目と口（ぎゅうぎゅうで困り顔）
  c.fillStyle = '#1b1b1b';
  c.beginPath(); c.arc(cx - 9, 50, 2.6, 0, Math.PI * 2); c.arc(cx + 9, 50, 2.6, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(cx - 15, 40); c.lineTo(cx - 5, 43); c.moveTo(cx + 15, 40); c.lineTo(cx + 5, 43); c.stroke();
  c.beginPath(); c.moveTo(cx - 6, 66); c.quadraticCurveTo(cx, 62, cx + 6, 66); c.stroke();
  if (r.glasses) { c.beginPath(); c.arc(cx - 9, 50, 7, 0, Math.PI * 2); c.moveTo(cx + 16, 50); c.arc(cx + 9, 50, 7, 0, Math.PI * 2); c.stroke(); }
}));
function rider(k, h = 1.72) {
  const m = new THREE.SpriteMaterial({ map: riderTex[k % riderTex.length], fog: true });
  const sp = new THREE.Sprite(m);
  sp.center.set(0.5, 0); // 足元を中心に（傾けるときも足元で）
  sp.scale.set(h / 3, h, 1);
  return sp;
}

// 自転車の人（正面から見た、こいでいる姿。ぶつかる直前で焦った顔）
const cyclistTex = canvasTex(128, 288, (c, w, h) => {
  const cx = w / 2;
  c.lineJoin = 'round'; c.strokeStyle = '#1b1b1b'; c.lineWidth = 3;
  const shape = (f) => { c.beginPath(); f(); c.fill(); c.stroke(); };
  // 脚：ひざを外へ開いてペダルをこぐ（片方は上、片方は下）
  c.fillStyle = '#2b3445';
  shape(() => { c.moveTo(cx - 20, 170); c.lineTo(cx - 40, 205); c.lineTo(cx - 26, 250); c.lineTo(cx - 14, 248); c.lineTo(cx - 24, 205); c.lineTo(cx - 6, 178); c.closePath(); });
  shape(() => { c.moveTo(cx + 20, 170); c.lineTo(cx + 36, 196); c.lineTo(cx + 22, 222); c.lineTo(cx + 12, 216); c.lineTo(cx + 22, 196); c.lineTo(cx + 6, 178); c.closePath(); });
  c.fillStyle = '#eee'; shape(() => { c.rect(cx - 32, 246, 20, 10); c.rect(cx + 8, 216, 20, 10); });
  // 胴と腕（ハンドルを握る）
  c.fillStyle = '#3a7bd5';
  shape(() => { c.moveTo(cx - 36, 84); c.quadraticCurveTo(cx, 74, cx + 36, 84); c.lineTo(cx + 30, 178); c.lineTo(cx - 30, 178); c.closePath(); });
  shape(() => { c.moveTo(cx - 34, 88); c.lineTo(cx - 52, 150); c.lineTo(cx - 40, 154); c.lineTo(cx - 24, 104); c.closePath(); });
  shape(() => { c.moveTo(cx + 34, 88); c.lineTo(cx + 52, 150); c.lineTo(cx + 40, 154); c.lineTo(cx + 24, 104); c.closePath(); });
  c.fillStyle = '#e8c4a8'; shape(() => { c.arc(cx - 47, 156, 8, 0, Math.PI * 2); }); shape(() => { c.arc(cx + 47, 156, 8, 0, Math.PI * 2); });
  // 顔とヘルメット
  shape(() => { c.rect(cx - 8, 60, 16, 20); });
  shape(() => { c.ellipse(cx, 42, 24, 28, 0, 0, Math.PI * 2); });
  c.fillStyle = '#f2c230';
  shape(() => { c.moveTo(cx - 28, 36); c.quadraticCurveTo(cx - 28, 4, cx, 6); c.quadraticCurveTo(cx + 28, 4, cx + 28, 36); c.closePath(); });
  // 焦った顔：まんまるの目、開いた口、汗
  c.fillStyle = '#fff'; c.beginPath(); c.arc(cx - 9, 44, 6, 0, Math.PI * 2); c.arc(cx + 9, 44, 6, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(cx - 9, 44, 2.2, 0, Math.PI * 2); c.arc(cx + 9, 44, 2.2, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#7a2020'; shape(() => { c.ellipse(cx, 59, 5, 6, 0, 0, Math.PI * 2); });
  c.fillStyle = '#8fd0ff'; shape(() => { c.moveTo(cx + 26, 30); c.quadraticCurveTo(cx + 32, 40, cx + 26, 44); c.quadraticCurveTo(cx + 20, 40, cx + 26, 30); });
});

// Meshy のモデル（彼女・力士・牛）を読み込んで、大きさをそろえる
async function actor(url, height, { prefix, onlyBones = false } = {}) {
  const gltf = await loadGltf(url);
  const model = cloneSkinned(gltf.scene); // 骨ごと複製する
  model.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  const holder = new THREE.Group();
  holder.userData.keep = true; // 形と画像は読み込んだものを使い回すので、片付けない
  holder.add(model);
  const b = new THREE.Box3().setFromObject(model);
  const k = height / (b.max.y - b.min.y);
  model.scale.setScalar(k);
  model.position.y = -b.min.y * k;
  const rig = prefix ? createRig(holder, model, prefix, onlyBones) : null;
  return { holder, model, rig };
}

// ---- 段階ごとの舞台 ----
// build(group, ctx) は { update(s, judge) } を返す。ctx.obj(s) でぶつかってくるものの位置
const STAGES = {
  banana: (g) => {
    ground(g); city(g);
    const peel = bananaPeel();
    peel.position.set(0, 0, 0.15); peel.rotation.y = 0.6;
    g.add(peel);
    return {};
  },
  ice: (g) => {
    ground(g, 'snow');
    const ice = new THREE.Mesh(new THREE.PlaneGeometry(3, 6), lam(0xbfe6ff, { transparent: true, opacity: 0.8 }));
    ice.rotation.x = -Math.PI / 2; ice.position.set(0, 0.02, 0.5);
    g.add(ice);
    for (let i = 0; i < 30; i++) {
      const t = cyl(0, 0.6, 2 + rnd() * 3, 0x2f5a3c, 8);
      t.position.set(20 + rnd() * 60, 1.5, (rnd() - 0.5) * 120); g.add(t);
    }
    return {};
  },
  manhole: (g) => {
    ground(g); city(g);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 24), lam(0x3a3a3e));
    lid.position.set(0, 0.04, 0.2); lid.rotation.x = 0.12;
    g.add(lid);
    return {};
  },
  stairs: (g) => {
    ground(g); city(g);
    const stone = lam(0xb8b2a6);
    const n = 13, H = 3, D = -STAIRS_TOP_Z;
    for (let i = 0; i < n; i++) {
      const h = H * (1 - i / n);
      g.add(box(3, h, D / n, stone, 0.2, 0, STAIRS_TOP_Z + (i + 0.5) * (D / n)));
    }
    g.add(box(3, H, 4, stone, 0.2, 0, STAIRS_TOP_Z - 2)); // 上の踊り場
    g.add(box(0.08, 1, D + 4, lam(0x777777), 1.65, H, STAIRS_TOP_Z - 2 + (D) / 2)); // 手すり（奥）
    return {};
  },
  train: (g) => {
    ground(g, 'plaza');
    const inside = lam(0xd9dde3);
    g.add(box(0.2, 2.4, 30, inside, 2.0, 0, 0)); // 奥の壁
    g.add(box(4.4, 0.2, 30, lam(0xbdc3cc), -0.2, 2.4, 0)); // 天井
    const win = new THREE.Mesh(new THREE.PlaneGeometry(28, 0.9), lam(0x9fd0f0));
    win.position.set(1.89, 1.5, 0); win.rotation.y = -Math.PI / 2; g.add(win);
    for (let z = -12; z <= 12; z += 1.2) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 16), lam(0xffffff));
      strap.position.set(0.1, 1.95, z); strap.rotation.y = Math.PI / 2; g.add(strap);
    }
    // 乗客は平たい板の絵。押してくる人たち（動く）と、まわりで立っている人たち（動かない）
    const crowd = new THREE.Group();
    const pushers = [];
    for (let i = 0; i < 9; i++) {
      const p = rider(i, 1.62 + (i % 4) * 0.06);
      p.position.set((i % 3) * 0.5 - 0.45, 0, -Math.floor(i / 3) * 0.45 - (i % 2) * 0.12);
      crowd.add(p); pushers.push(p);
    }
    g.add(crowd);
    for (let z = -12, k = 3; z <= 12; z += 0.42, k++) {
      if (z > -2.5 && z < 3) continue; // 主人公のまわりは空ける
      const p = rider(k, 1.6 + (k % 3) * 0.08);
      p.position.set(0.9 + (k % 2) * 0.45, 0, z); g.add(p);
    }
    return {
      update(s, o) {
        crowd.position.z = o.z;
        const lean = s > -0.5 && s < 0.4 ? -0.28 : 0; // 押されて前のめり（画面の右 = +Z へ）
        for (const p of pushers) p.material.rotation = lean;
      },
    };
  },
  exam: (g) => {
    ground(g); city(g);
    const tex = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#fbfbf6'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1b1b1b'; c.font = 'bold 26px sans-serif';
      c.fillText('合格者受験番号', 150, 34);
      c.font = 'bold 22px monospace';
      let n = 1001;
      for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) {
        n += 1 + Math.floor(rnd() * 4);
        c.fillText(String(n), 22 + x * 70, 76 + y * 30);
      }
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), new THREE.MeshBasicMaterial({ map: tex }));
    board.position.set(2.6, 1.9, 0); board.rotation.y = -Math.PI / 2;
    g.add(board);
    g.add(box(0.1, 2.9, 4.6, lam(0x6b4a2b), 2.68, 0, 0));
    // 番号を探す受験生たち（満員電車と同じ平たい板の絵）
    for (let i = 0; i < 6; i++) {
      const p = rider(i + 1, 1.58 + (i % 3) * 0.07);
      p.position.set(1.3 + rnd() * 0.6, 0, (i - 2.5) * 0.9 + (i > 2 ? 1.2 : -1.2));
      g.add(p);
    }
    return {};
  },
  ball: (g, ctx) => {
    ground(g, 'jungle');
    const goal = new THREE.Group();
    goal.add(box(0.12, 2.4, 0.12, lam(0xffffff), 0, 0, -3.6), box(0.12, 2.4, 0.12, lam(0xffffff), 0, 0, 3.6), box(0.12, 0.12, 7.3, lam(0xffffff), 0, 2.4, 0));
    goal.position.set(30, 0, 25); g.add(goal);
    const tex = canvasTex(128, 64, (c, w, h) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#111';
      for (let i = 0; i < 10; i++) { c.beginPath(); c.arc((i % 5) * 28 + 10 + (i > 4 ? 14 : 0), i > 4 ? 46 : 18, 7, 0, Math.PI * 2); c.fill(); }
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), new THREE.MeshLambertMaterial({ map: tex }));
    g.add(ball);
    return { update(s, o) { ball.position.set(o.x, o.y, o.z); ball.rotation.x = s * 30; } };
  },
  bike: (g) => {
    ground(g); city(g);
    const bike = new THREE.Group();
    const wheel = () => { const w = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 24), lam(0x222222)); w.rotation.y = Math.PI / 2; return w; };
    const w1 = wheel(); w1.position.set(0, 0.34, 0.5); const w2 = wheel(); w2.position.set(0, 0.34, -0.5);
    bike.add(w1, w2);
    const frame = box(0.06, 0.06, 1.0, lam(0xd23a2a), 0, 0.6, 0); bike.add(frame);
    // 乗っている人は平たい板の絵（よけられなくて焦っている）
    const cyclist = new THREE.Sprite(new THREE.SpriteMaterial({ map: cyclistTex, fog: true }));
    cyclist.center.set(0.5, 0); cyclist.scale.set(0.62, 1.4, 1); cyclist.position.set(0, 0.22, 0.05);
    bike.add(cyclist);
    // 先頭（前輪の前）が当たる面
    bike.rotation.y = Math.PI; // -Z へ進む
    g.add(bike);
    return { update(s, o) { bike.position.set(o.x, 0, o.z + 0.85); w1.rotation.x = w2.rotation.x = -s * 20; } };
  },
  bull: (g, ctx) => {
    ground(g, 'sand');
    // 闘牛場の壁
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 2, 48, 1, true, -Math.PI / 2, Math.PI), lam(0xb83a2a, { side: THREE.DoubleSide }));
    wall.position.set(0, 1, 0); wall.rotation.y = -Math.PI / 2; g.add(wall);
    const slot = new THREE.Group(); g.add(slot);
    let bull = null;
    actor('./models/bull.glb.js', 1.5, { prefix: /^/, onlyBones: true }).then((a) => { bull = a; slot.rotation.y = Math.PI; slot.add(a.holder); /* 主人公（-Z）のほうを向く */ ctx.ready(); });
    return {
      async: true,
      update(s, o) {
        if (!bull) return;
        const p = bullPose(s, o);
        applyPose(bull.rig, { bones: p.bones });
        slot.position.set(o.x, p.bob, o.z + 1.0);
      },
    };
  },
  sumo: (g, ctx) => {
    ground(g, 'sand');
    const dohyo = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 0.6, 40), lam(0xcdb27a));
    dohyo.position.set(0, -0.28, 2); g.add(dohyo);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.07, 8, 48), lam(0xe8d9a8));
    ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.04, 2); g.add(ring);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8, 3, 4), lam(0x3b2a20)); roof.position.set(0, 9, 2); roof.rotation.y = Math.PI / 4; g.add(roof);
    const slot = new THREE.Group(); g.add(slot);
    let sumo = null;
    actor('./models/sumo.glb.js', 1.88, { prefix: /^mixamorig:?/ }).then((a) => { sumo = a; slot.rotation.y = Math.PI; slot.add(a.holder); /* holder の向きはポーズで上書きされるので、外側で回す */ ctx.ready(); });
    return {
      async: true,
      update(s, o) {
        if (!sumo) return;
        slot.position.set(o.x, 0, o.z + 0.35);
        const p = sumoPose(s, o);
        leanQ.setFromAxisAngle(AXIS_X, (p.lean * Math.PI) / 180); // 体ごと前へ倒れ込む
        applyPose(sumo.rig, { bones: p.bones, rootQuat: leanQ }, { ground: true });
      },
    };
  },
  truck: (g) => {
    ground(g); city(g);
    const t = new THREE.Group();
    t.add(box(2.4, 2.4, 1.9, lam(0x2c6fd1), 0, 0.5, 0.95)); // 運転席
    t.add(box(2.4, 2.9, 5.2, lam(0xf2f2f2), 0, 0.5, -2.9)); // 荷台
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.9), lam(0x9fd0f0)); glass.position.set(0, 2.1, 1.91); t.add(glass);
    for (const [x, z] of [[-1.2, 1.0], [1.2, 1.0], [-1.2, -3.8], [1.2, -3.8], [-1.2, -2.4], [1.2, -2.4]]) {
      const w = cyl(0.5, 0.5, 0.35, 0x1d1d1d); w.rotation.z = Math.PI / 2; w.position.set(x, 0.5, z); t.add(w);
    }
    for (const x of [-0.8, 0.8]) { const l = sphere(0.14, 0xfff3b0, { emissive: 0xffe080 }); l.position.set(x, 0.9, 1.92); t.add(l); }
    g.add(t);
    return { update(s, o) { t.position.set(o.x, 0, o.z - 1.9); } };
  },
  trolley: (g) => {
    ground(g, 'sand');
    for (const x of [-0.5, 0.5]) g.add(box(0.08, 0.1, 400, lam(0x6d6d6d), x, 0, 0));
    for (let z = -200; z < 200; z += 0.8) g.add(box(1.4, 0.06, 0.18, lam(0x5a3d24), 0, 0, z));
    // 奥の岩壁
    g.add(box(4, 12, 400, lam(0x6b5a48), 9, 0, 0));
    const cart = new THREE.Group();
    cart.add(box(1.3, 0.9, 1.6, lam(0x8a5a2b), 0, 0.35, -0.8));
    const coal = sphere(0.6, 0x222222); coal.scale.set(1, 0.4, 1.2); coal.position.set(0, 1.25, -0.8); cart.add(coal);
    for (const [x, z] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, -1.3], [0.55, -1.3]]) {
      const w = cyl(0.22, 0.22, 0.12, 0x333333); w.rotation.z = Math.PI / 2; w.position.set(x, 0.22, z); cart.add(w);
    }
    g.add(cart);
    return { update(s, o) { cart.position.set(o.x, 0, o.z); cart.rotation.z = s < 0 ? Math.sin(s * 30) * 0.04 : 0; } };
  },
  meteor: (g) => {
    ground(g); city(g);
    const m = sphere(1.2, 0x5a3a2a, { emissive: 0xff5a10, emissiveIntensity: 0.6 });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, (c) => {
      const gr = c.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,220,120,1)'); gr.addColorStop(1, 'rgba(255,80,0,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(6);
    g.add(m, glow);
    const crater = new THREE.Mesh(new THREE.CircleGeometry(3, 32), lam(0x3a3430));
    crater.rotation.x = -Math.PI / 2; crater.position.set(0, 0.03, 0.8); crater.visible = false; g.add(crater);
    return {
      update(s, o) {
        m.visible = glow.visible = !o.gone;
        m.position.set(o.x, o.y, o.z); glow.position.copy(m.position);
        crater.visible = s > 0;
      },
    };
  },
  robot: (g) => {
    ground(g); city(g);
    const r = new THREE.Group();
    const metal = 0x8d98a8;
    r.add(box(9, 12, 6, lam(0x5f6b7d), 0, 18, 0)); // 胴
    r.add(box(3, 18, 3, lam(metal), -2.6, 0, 0), box(3, 18, 3, lam(metal), 2.6, 0, 0)); // 脚
    r.add(box(5, 4.4, 4.4, lam(metal), 0, 30, 0)); // 頭
    for (const x of [-1.2, 1.2]) { const e = sphere(0.6, 0xff3030, { emissive: 0xff2020 }); e.position.set(x, 32.4, -2.3); r.add(e); }
    r.add(box(2.4, 9, 2.4, lam(metal), 6, 21, 0)); // 左腕（下ろしたまま）
    r.position.set(12, 0, 34); r.rotation.y = Math.PI;
    g.add(r);
    // 伸びてくる右腕と拳
    const arm = cyl(0.7, 0.9, 1, metal);
    const fist = box(1.9, 1.9, 1.9, lam(0x6b7688), 0, -0.95, 0);
    const fistG = new THREE.Group(); fistG.add(fist); g.add(arm, fistG);
    const shoulder = new THREE.Vector3(9.5, 27, 31);
    const tmp = new THREE.Vector3();
    return {
      update(s, o) {
        fistG.position.set(o.x, o.y, o.z + 0.95);
        tmp.copy(fistG.position).sub(shoulder);
        const len = tmp.length();
        arm.scale.set(1, len, 1);
        arm.position.copy(shoulder).addScaledVector(tmp, 0.5);
        arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmp.normalize());
      },
    };
  },
  slap: (g, ctx) => {
    ground(g); city(g);
    // 公園のベンチと街灯（夕方）
    g.add(box(0.5, 0.45, 1.8, lam(0x8a5a2b), 1.6, 0, 2.5));
    const lamp = cyl(0.06, 0.06, 4, 0x333333); lamp.position.set(2.5, 2, -1.5); g.add(lamp);
    const slot = new THREE.Group(); g.add(slot);
    let woman = null;
    actor('./models/woman.glb.js', 1.6, { prefix: /^mixamorig:?/ }).then((a) => { woman = a; slot.rotation.y = Math.PI; slot.add(a.holder); ctx.ready(); });
    return {
      async: true,
      update(s, o) {
        if (!woman) return;
        slot.position.set(o.x, 0, o.z + 0.2);
        let bones;
        if (o.walking) bones = POSES.walk(s).bones;
        else {
          // 右手を大きく振りかぶって、ビンタ
          const k = o.slap;
          const wind = { ...STAND, Spine: [0, 25, 0], RightArm: [0, -40, -35], RightForeArm: [0, -40, 0] };
          const hit = { ...STAND, Spine: [0, -30, 0], RightArm: [0, 70, 10], RightForeArm: [0, 10, 0] };
          bones = k <= 0 ? lerpBones(STAND, wind, Math.min(1, (s + 1.2) / 0.6)) : lerpBones(wind, hit, k);
        }
        applyPose(woman.rig, { bones });
      },
    };
  },
};

export function buildPinchStage(scene, levelIndex, { onReady } = {}) {
  setSeed(11 + levelIndex * 17);
  const id = PINCH[levelIndex].id;
  const group = new THREE.Group();
  let ready = false;
  const ctx = { ready: () => { ready = true; onReady?.(); } };
  const st = STAGES[id](group, ctx) ?? {};
  if (!st.async) ready = true;

  // 主人公の影
  const shadowTex = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.035;
  group.add(shadow);
  scene.add(group);

  return {
    group,
    isReady: () => ready,
    setShadow(heroY, z, groundY = 0) {
      shadow.position.set(0, groundY + 0.035, z);
      const k = Math.max(0, 1 - (heroY - groundY) / 6);
      shadow.material.opacity = 0.2 + 0.8 * k;
      shadow.scale.setScalar(1.8 - 0.6 * k);
    },
    // s: ぶつかる瞬間からの秒
    updateObjects(s) { st.update?.(s, pinchObjectAt(s, levelIndex)); },
    update() {},
    dispose() {
      scene.remove(group);
      const kept = [];
      group.traverse((o) => { if (o.userData.keep) kept.push(o); });
      kept.forEach((o) => o.parent.remove(o));
      group.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) { o.material.map?.dispose?.(); o.material.dispose?.(); }
      });
    },
  };
}
