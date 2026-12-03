import * as THREE from 'three';
import { LEVELS } from '../levels.js';

// 段階ごとの舞台。主人公は x=0 を落ち、横カメラは -X 側から見る。建物は +X 側（画面の奥）に置く
// 実在の建物は形と色で「それっぽく」するだけ（ロゴ等は入れない）

let seed = 1;
export const setSeed = (v) => { seed = v; };
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const windowTex = (cols, rows, base, lit) => canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    g.fillStyle = rnd() < 0.3 ? lit : '#22324a';
    g.fillRect(4 + (x * (w - 8)) / cols, 4 + (y * (h - 8)) / rows, (w - 8) / cols - 4, (h - 8) / rows - 4);
  }
});

export const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

export function box(w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  return m;
}

const GROUNDS = {
  plaza: { base: '#9aa3a0', line: '#868e8b', far: 0x7d8b80 },
  sand: { base: '#d9c28f', line: '#cbb07b', far: 0xd4b983 },
  jungle: { base: '#7c946a', line: '#6c845b', far: 0x3d6b37 },
  snow: { base: '#eef2f6', line: '#dbe2ea', far: 0xe3e9f0 },
  river: { base: '#9aa3a0', line: '#868e8b', far: 0x3f7fa8 },
};

export function ground(group, kind = 'plaza') {
  const G = GROUNDS[kind];
  const tex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = G.base; g.fillRect(0, 0, w, h);
    g.strokeStyle = G.line; g.lineWidth = 2;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.anisotropy = 8; // 斜めから見たタイルのチラチラを抑える
  const g = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ map: tex }));
  g.rotation.x = -Math.PI / 2;
  group.add(g);
  // 遠くの地面（高い所から見たとき用）。真ん中は穴を開けて、手前の地面と重ねない
  const farShape = new THREE.Shape();
  farShape.moveTo(-30000, -30000); farShape.lineTo(30000, -30000); farShape.lineTo(30000, 30000); farShape.lineTo(-30000, 30000);
  const hole = new THREE.Path();
  hole.moveTo(-120, -120); hole.lineTo(-120, 120); hole.lineTo(120, 120); hole.lineTo(120, -120);
  farShape.holes.push(hole);
  const far = new THREE.Mesh(new THREE.ShapeGeometry(farShape), mat(G.far));
  far.rotation.x = -Math.PI / 2;
  group.add(far);
}

export function city(group, minX = 110) {
  const tex = windowTex(4, 8, '#5b6b80', '#ffe9a8');
  const m = new THREE.MeshLambertMaterial({ map: tex });
  for (let i = 0; i < 90; i++) {
    const w = 8 + rnd() * 14;
    const x = minX + w / 2 + rnd() * 300;
    const z = (rnd() - 0.5) * 600;
    const h = 8 + rnd() * rnd() * 50;
    group.add(box(w, h, w, m, x, 0, z));
  }
}

function house(group) {
  const wall = new THREE.MeshLambertMaterial({ map: windowTex(2, 2, '#e9dcc4', '#bfe3ff') });
  group.add(box(7, 6, 6, wall, 2, 0, -4.4));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.2, 4), mat(0x8b3a2e));
  roof.position.set(2, 7.1, -4.4); roof.rotation.y = Math.PI / 4;
  group.add(roof);
  // 屋根のへり（ここから落ちる）
  group.add(box(3, 0.15, 1.9, mat(0xcccccc), 0.2, 5.85, -0.6));
}

function school(group) {
  const wall = new THREE.MeshLambertMaterial({ map: windowTex(10, 4, '#e8e4da', '#cfe8ff') });
  wall.map.repeat.set(3, 1); wall.map.wrapS = THREE.RepeatWrapping;
  group.add(box(48, 15, 10, wall, 18, 0, -7.5));
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), mat(0xffffff));
  clock.position.set(-5.95, 12.5, -6); clock.rotation.y = -Math.PI / 2;
  group.add(clock);
  // 屋上のフェンス
  group.add(box(48, 1.2, 0.1, mat(0x557755, { transparent: true, opacity: 0.6 }), 18, 15, -2.55));
}

function tower60(group) {
  const glass = new THREE.MeshLambertMaterial({ map: windowTex(6, 20, '#3a5a7a', '#a8d8ff') });
  group.add(box(18, 60, 18, glass, 6, 0, -12));
}

function tokyoTowerLike(group) {
  const red = mat(0xd9381e), white = mat(0xf2f2f2);
  const H = 333, X = 170;
  const seg = 12;
  for (let i = 0; i < seg; i++) {
    const y0 = (H * i) / seg, y1 = (H * (i + 1)) / seg;
    const r0 = 40 * Math.pow(1 - i / seg, 1.6) + 2, r1 = 40 * Math.pow(1 - (i + 1) / seg, 1.6) + 2;
    const geo = new THREE.CylinderGeometry(r1, r0, y1 - y0, 4, 1, true);
    const m = new THREE.Mesh(geo, i % 2 ? white : red);
    m.material.side = THREE.DoubleSide;
    m.position.set(X, (y0 + y1) / 2, 0); m.rotation.y = Math.PI / 4;
    group.add(m);
  }
  group.add(box(26, 8, 26, mat(0x555a66), X, 145, 0));
  group.add(box(10, 5, 10, mat(0x555a66), X, 245, 0));
}

function skytreeLike(group) {
  const X = 220;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(4, 34, 634, 3, 8, false), mat(0xe7eef5));
  body.position.set(X, 317, 0);
  group.add(body);
  const d1 = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 14, 24), mat(0x9fb3c8));
  d1.position.set(X, 350, 0); group.add(d1);
  const d2 = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 8, 24), mat(0x9fb3c8));
  d2.position.set(X, 450, 0); group.add(d2);
}

function fujiLike(group) {
  const X = 11000;
  const m = new THREE.Mesh(new THREE.ConeGeometry(5200, 3776, 48, 1), mat(0x4f6787));
  m.position.set(X, 3776 / 2, 0); group.add(m);
  const snow = new THREE.Mesh(new THREE.ConeGeometry(1500, 1090, 48, 1), mat(0xf4f7fb));
  snow.position.set(X, 3776 - 545 + 2, 0); group.add(snow);
  // 主人公は山頂のそばから落ちる
}

export function clouds(group, yMin, yMax, n, { x0 = 30, xr = 1500, zr = 2500, size = 200 } = {}) {
  const tex = canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.SpriteMaterial({ map: tex, depthWrite: false });
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(m);
    const sc = size + rnd() * size * 2.5;
    s.scale.set(sc, sc * 0.5, 1);
    s.position.set(x0 + rnd() * xr, yMin + rnd() * (yMax - yMin), (rnd() - 0.5) * zr);
    group.add(s);
  }
}

function airplane(group, y) {
  const body = mat(0xf5f5f5);
  const plane = new THREE.Group();
  const f = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 40, 16), body);
  f.rotation.x = Math.PI / 2; plane.add(f);
  plane.add(box(36, 0.6, 7, body, 0, -0.3, 2));
  plane.add(box(0.6, 7, 5, mat(0x2a5caa), 0, 1.5, -17));
  plane.position.set(9, y + 4, 6);
  group.add(plane);
}

function issLike(group, y) {
  const g = new THREE.Group();
  g.add(box(2.5, 2.5, 30, mat(0xdddddd), 0, -1.25, 0));
  const panel = mat(0x2a3f8f);
  for (const z of [-12, -4, 4, 12]) {
    g.add(box(30, 0.2, 5, panel, 0, 0, z));
  }
  g.position.set(14, y + 3, 0);
  group.add(g);
}

// ---- 新しい名所（形と色で「それっぽく」） ----
const lam = (c) => mat(c);
function cyl(rt, rb, h, color, x, y, z, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), lam(color));
  m.position.set(x, y + h / 2, z);
  return m;
}

// 流れる水（テクスチャを動かす）
const flowing = [];
function waterTex(stripes = 24) {
  const t = canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#cfe9ff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.9)' : 'rgba(120,180,230,.6)';
      g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 20 + rnd() * 60);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  flowing.push(t);
  return t;
}

function niagaraLike(group) {
  // 馬てい形の崖と、流れ落ちる水
  const X = 80, H = 51;
  const cliff = lam(0x6b6258);
  for (let i = -6; i <= 6; i++) {
    const a = (i / 6) * 1.1;
    const x = X + Math.cos(a) * 30 - 30 + 30, z = Math.sin(a) * 60;
    group.add(box(14, H, 12, cliff, x + 8, 0, z));
    const tex = waterTex(); tex.repeat.set(2, 1);
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(12.5, H), new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: 0.92 }));
    fall.position.set(x + 0.8, H / 2, z); fall.rotation.y = -Math.PI / 2 + a * 0.2;
    group.add(fall);
  }
  // 川面と、しぶき
  const river = new THREE.Mesh(new THREE.PlaneGeometry(60, 200), lam(0x3f7fa8));
  river.rotation.x = -Math.PI / 2; river.position.set(X - 12, 0.05, 0);
  group.add(river);
  clouds(group, 2, 10, 14, { x0: X - 14, xr: 14, zr: 110, size: 9 });
}

function pisaLike(group) {
  const t = new THREE.Group();
  const white = lam(0xf1ece0);
  for (let i = 0; i < 8; i++) {
    t.add(cyl(7.6, 7.6, 6.2, 0xf1ece0, 0, i * 6.6, 0));
    t.add(cyl(8.4, 8.4, 0.5, 0xdcd4c2, 0, i * 6.6 + 6.2, 0));
  }
  t.add(cyl(5.2, 5.2, 4.5, 0xf1ece0, 0, 53, 0));
  void white;
  t.position.set(48, 0, -6);
  t.rotation.z = 0.07; // 傾き（画面で見て右へ）
  group.add(t);
}

function libertyLike(group) {
  const g = new THREE.Group();
  const stone = lam(0xb9ad94), green = lam(0x6fb39c);
  g.add(box(30, 14, 30, stone, 0, 0, 0));
  g.add(box(19, 26, 19, stone, 0, 14, 0));
  g.add(box(14, 7, 14, stone, 0, 40, 0));
  g.add(cyl(4.6, 8, 28, 0x6fb39c, 0, 47, 0)); // 服
  g.add(cyl(3.2, 4.2, 6, 0x6fb39c, 0, 75, 0)); // 胸
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), green); head.position.set(0, 83.5, 0); g.add(head);
  for (let i = 0; i < 7; i++) { // 冠
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 6), green);
    const a = -1.2 + i * 0.4; spike.position.set(Math.sin(a) * 2.6, 86.2, -Math.cos(a) * 2.6); spike.rotation.z = Math.sin(a) * 0.5; spike.rotation.x = -Math.cos(a) * 0.5;
    g.add(spike);
  }
  const arm = cyl(0.9, 1.1, 13, 0x6fb39c, 0, 0, 0); arm.position.set(3.2, 80, 0); arm.rotation.z = -0.25; g.add(arm);
  const torch = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 12), lam(0xe8c25a)); torch.position.set(4.9, 93.2, 0); torch.rotation.x = Math.PI; g.add(torch);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc94a })); flame.position.set(4.9, 95, 0); g.add(flame);
  g.position.set(55, 0, -6);
  g.rotation.y = Math.PI / 2;
  group.add(g);
}

function bigBenLike(group) {
  const g = new THREE.Group();
  const sand = lam(0xc8a66a), dark = lam(0x5a4a3a);
  g.add(box(12, 55, 12, sand, 0, 0, 0));
  for (let y = 4; y < 52; y += 6) g.add(box(12.4, 0.6, 12.4, lam(0xb08f55), 0, y, 0));
  g.add(box(13, 10, 13, lam(0xd3b47a), 0, 55, 0));
  for (const [x, z, ry] of [[-6.6, 0, -Math.PI / 2], [6.6, 0, Math.PI / 2], [0, 6.6, 0], [0, -6.6, Math.PI]]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32), lam(0xf6f1e2));
    face.position.set(x, 60, z); face.rotation.y = ry; g.add(face);
    const hand = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 3), new THREE.MeshBasicMaterial({ color: 0x222222, side: THREE.DoubleSide }));
    hand.position.set(x * 1.01, 61, z * 1.01); hand.rotation.y = ry; hand.rotation.z = 0.8; g.add(hand);
  }
  g.add(box(11, 10, 11, sand, 0, 65, 0));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 18, 4), dark); roof.position.set(0, 84, 0); roof.rotation.y = Math.PI / 4; g.add(roof);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.8, 4, 8), lam(0xd8b34a)); spire.position.set(0, 95, 0); g.add(spire);
  g.position.set(48, 0, -6);
  group.add(g);
}

function pyramidLike(group) {
  const p = new THREE.Mesh(new THREE.ConeGeometry(163, 139, 4), lam(0xd6b77a));
  p.position.set(190, 69.5, 0); p.rotation.y = Math.PI / 4;
  group.add(p);
  const p2 = new THREE.Mesh(new THREE.ConeGeometry(150, 136, 4), lam(0xceae72));
  p2.position.set(480, 68, -260); p2.rotation.y = Math.PI / 4;
  group.add(p2);
}

function eiffelLike(group) {
  const g = new THREE.Group();
  const iron = lam(0x6f5b47);
  const leg = (sx, sz) => {
    for (let i = 0; i < 10; i++) {
      const y0 = i * 12, k = 1 - i / 10;
      const m = box(4.2 * k + 1, 12.5, 4.2 * k + 1, iron, sx * (36 * Math.pow(k, 1.7) + 4), y0, sz * (36 * Math.pow(k, 1.7) + 4));
      m.rotation.z = -sx * 0.18 * k; m.rotation.x = sz * 0.18 * k;
      g.add(m);
    }
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(sx, sz);
  g.add(box(64, 4, 64, iron, 0, 57, 0));
  g.add(box(28, 3, 28, iron, 0, 116, 0));
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 9, 160, 4, 1, false), iron);
  upper.position.set(0, 119 + 80, 0); upper.rotation.y = Math.PI / 4; g.add(upper);
  g.add(box(6, 6, 6, iron, 0, 276, 0));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, 50, 6), iron); top.position.set(0, 305, 0); g.add(top);
  g.position.set(150, 0, 0);
  group.add(g);
}

function empireLike(group) {
  const g = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ map: windowTex(8, 30, '#b9b3a6', '#fff2c2') });
  g.add(box(60, 25, 40, stone, 0, 0, 0));
  g.add(box(48, 60, 34, stone, 0, 25, 0));
  g.add(box(36, 180, 28, stone, 0, 85, 0));
  g.add(box(28, 60, 22, stone, 0, 265, 0));
  g.add(box(18, 50, 16, stone, 0, 325, 0));
  g.add(cyl(4, 7, 26, 0xd8d2c4, 0, 375, 0, 8));
  g.add(cyl(0.6, 2, 42, 0xbfc4cb, 0, 401, 0, 8));
  g.position.set(130, 0, 0);
  group.add(g);
}

function burjLike(group) {
  const g = new THREE.Group();
  const glass = new THREE.MeshLambertMaterial({ map: windowTex(6, 40, '#9fb4c8', '#e8f4ff') });
  let r = 30, y = 0;
  for (let i = 0; i < 14; i++) {
    const h = 40;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, h, 3), glass);
    m.position.set(0, y + h / 2, 0); m.rotation.y = i * 0.2; g.add(m);
    y += h; r *= 0.86;
  }
  g.add(cyl(0.5, 3, 828 - y, 0xd7e1ea, 0, y, 0, 8));
  g.position.set(200, 0, 0);
  group.add(g);
}

function angelLike(group) {
  // テーブルのような台地と、細く長い滝
  const X = 420;
  group.add(box(500, 979, 700, lam(0x7b5a48), X + 250, 0, 0));
  group.add(box(500, 30, 700, lam(0x3e7a3a), X + 250, 979, 0));
  const tex = waterTex(30); tex.repeat.set(1, 6);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(28, 979), new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: 0.95 }));
  fall.position.set(X - 0.5, 979 / 2, 0); fall.rotation.y = -Math.PI / 2;
  group.add(fall);
  clouds(group, 300, 700, 30, { x0: X - 300, xr: 250, zr: 700, size: 160 });
}

function everestLike(group) {
  const snow = lam(0xf2f5f8), rock = lam(0x5d6570);
  const peaks = [[16000, 8849, 7000, 0], [9000, 6800, 5200, -9000], [12000, 7600, 6000, 10000], [22000, 7900, 7000, -16000]];
  for (const [x, h, r, z] of peaks) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 1), rock); m.position.set(x, h / 2, z); group.add(m);
    const c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 7, 1), snow); c.position.set(x, h - h * 0.21 + 2, z); group.add(c);
  }
  for (let i = 0; i < 14; i++) {
    const h = 2500 + rnd() * 3500, r = h * 0.8;
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), snow); m.position.set(4000 + rnd() * 6000, h / 2 - 300, (rnd() - 0.5) * 20000); group.add(m);
  }
}

function balloonLike(group, y) {
  // 成層圏の気球とカプセル
  const env = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), lam(0xf5f5f5));
  env.scale.set(1, 1.4, 1); env.position.set(30, y + 90, 0); group.add(env);
  group.add(box(4, 4, 4, lam(0xd8d8d8), 4, y + 2, 0));
}

function satelliteLike(group, y) {
  const g = new THREE.Group();
  g.add(box(4, 4, 4, lam(0xe0b54a), 0, -2, 0));
  for (const z of [-9, 9]) g.add(box(2, 0.2, 13, lam(0x2a3f8f), 0, 0, z));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xdddddd));
  dish.position.set(-3, 0, 0); dish.rotation.z = Math.PI / 2; g.add(dish);
  g.position.set(9, y + 3, 4);
  group.add(g);
}

const SKY_CLOUDS = (g) => clouds(g, 1500, 3500, 60);

// id → { ground: 地面の種類, city: 街並みを置くか, build }
const STAGES = {
  floor2: { build: house },
  school: { build: school },
  niagara: { ground: 'river', city: false, build: niagaraLike },
  pisa: { build: pisaLike },
  building: { build: tower60 },
  liberty: { build: libertyLike },
  bigben: { build: bigBenLike },
  pyramid: { ground: 'sand', city: false, build: pyramidLike },
  eiffel: { build: eiffelLike },
  tokyotower: { build: tokyoTowerLike },
  empire: { build: empireLike },
  skytree: { build: skytreeLike },
  burj: { ground: 'sand', build: burjLike },
  angel: { ground: 'jungle', city: false, build: angelLike },
  fuji: { build: fujiLike },
  everest: { ground: 'snow', city: false, build: everestLike },
  airplane: { build: (g) => { SKY_CLOUDS(g); airplane(g, 10000); } },
  stratosphere: { build: (g) => { SKY_CLOUDS(g); balloonLike(g, 14000); } },
  karman: { build: SKY_CLOUDS },
  iss: { build: (g) => { SKY_CLOUDS(g); issLike(g, 30000); } },
  geo: { build: (g) => { SKY_CLOUDS(g); satelliteLike(g, 45000); } },
  moon: { build: SKY_CLOUDS },
};

export function buildStage(scene, levelIndex) {
  seed = 7 + levelIndex * 31;
  flowing.length = 0;
  const def = STAGES[LEVELS[levelIndex].id];
  const group = new THREE.Group();
  ground(group, def.ground);
  if (def.city !== false) city(group, 110);
  def.build(group);

  // 主人公の影（地面に近づくほど濃く小さく）
  const shadowTex = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  scene.add(group);

  return {
    group,
    setShadow(heroY, z) {
      const k = Math.max(0, 1 - heroY / 12);
      shadow.visible = k > 0;
      shadow.material.opacity = 0.15 + 0.85 * k;
      const s = 2.6 - 1.2 * k;
      shadow.scale.set(s, s, 1);
      shadow.position.z = z;
    },
    // 滝の水を流す
    update(dt) {
      for (const t of flowing) t.offset.y += dt * 1.6;
    },
    dispose() {
      scene.remove(group);
      group.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
      });
    },
  };
}

// 高さに応じた空の色
const C0 = new THREE.Color(0x8fc3ee), C1 = new THREE.Color(0x2f5ea8), C2 = new THREE.Color(0x03050c);
export function skyColor(alt, out = new THREE.Color()) {
  if (alt < 10000) return out.copy(C0).lerp(C1, alt / 10000);
  return out.copy(C1).lerp(C2, Math.min(1, (alt - 10000) / 15000));
}
