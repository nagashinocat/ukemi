import * as THREE from 'three';

// 段階ごとの舞台。主人公は x=0 を落ち、横カメラは -X 側から見る。建物は +X 側（画面の奥）に置く
// 実在の建物は形と色で「それっぽく」するだけ（ロゴ等は入れない）

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const windowTex = (cols, rows, base, lit) => canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    g.fillStyle = rnd() < 0.3 ? lit : '#22324a';
    g.fillRect(4 + (x * (w - 8)) / cols, 4 + (y * (h - 8)) / rows, (w - 8) / cols - 4, (h - 8) / rows - 4);
  }
});

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function box(w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  return m;
}

function ground(group) {
  const tex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9aa3a0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#868e8b'; g.lineWidth = 2;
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
  const far = new THREE.Mesh(new THREE.ShapeGeometry(farShape), mat(0x7d8b80));
  far.rotation.x = -Math.PI / 2;
  group.add(far);
}

function city(group, minX = 110) {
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

function clouds(group, yMin, yMax, n) {
  const tex = canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.SpriteMaterial({ map: tex, depthWrite: false });
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(m);
    const sc = 200 + rnd() * 500;
    s.scale.set(sc, sc * 0.5, 1);
    s.position.set(30 + rnd() * 1500, yMin + rnd() * (yMax - yMin), (rnd() - 0.5) * 2500);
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

const BUILDERS = [
  (g) => house(g),
  (g) => school(g),
  (g) => tower60(g),
  (g) => tokyoTowerLike(g),
  (g) => skytreeLike(g),
  (g) => fujiLike(g),
  (g) => { clouds(g, 1500, 3500, 60); airplane(g, 10000); },
  (g) => { clouds(g, 1500, 3500, 60); issLike(g, 30000); },
  (g) => { clouds(g, 1500, 3500, 60); },
];

export function buildStage(scene, levelIndex) {
  seed = 7 + levelIndex * 31;
  const group = new THREE.Group();
  ground(group);
  city(group, 110);
  BUILDERS[levelIndex](group);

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
