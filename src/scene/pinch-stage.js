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

const lam = (c, extra) => mat(c, extra);
function cyl(rt, rb, h, color, seg = 16) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), lam(color));
}
function sphere(r, color, extra) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), lam(color, extra));
}

// 簡単な人（人混み・自転車の人・受験生など）
function person(shirt, { h = 1.7, pants = 0x2b3445 } = {}) {
  const g = new THREE.Group();
  const k = h / 1.7;
  const legs = cyl(0.13 * k, 0.11 * k, 0.8 * k, pants, 10); legs.position.y = 0.4 * k; legs.scale.x = 1.6; g.add(legs);
  const body = cyl(0.2 * k, 0.17 * k, 0.62 * k, shirt, 12); body.position.y = 1.1 * k; g.add(body);
  const head = sphere(0.13 * k, 0xf0c8a0); head.position.y = 1.55 * k; g.add(head);
  const hair = sphere(0.135 * k, 0x2a2018); hair.scale.y = 0.6; hair.position.y = 1.6 * k; g.add(hair);
  return g;
}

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
    const peel = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 4, 8), lam(0xf2d33c));
      p.rotation.z = Math.PI / 2; p.rotation.y = (i * Math.PI) / 2; p.position.set(Math.cos((i * Math.PI) / 2) * 0.08, 0.03, Math.sin((i * Math.PI) / 2) * 0.08);
      peel.add(p);
    }
    peel.position.set(0, 0, 0.15);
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
    const crowd = new THREE.Group();
    const cols = [0x3a5ba0, 0x7a3b3b, 0x555555, 0x2f6b4a, 0x8a6d3b, 0x333a55];
    for (let i = 0; i < 9; i++) {
      const p = person(cols[i % cols.length]);
      p.position.set((i % 3) * 0.55 - 0.4, 0, -Math.floor(i / 3) * 0.6);
      crowd.add(p);
    }
    g.add(crowd);
    return {
      update(s, o) {
        crowd.position.z = o.z;
        crowd.rotation.x = s > -0.5 && s < 0.4 ? 0.25 : 0; // 押されて前のめり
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
    const cols = [0x2a3d6b, 0x222222, 0x3b3b3b, 0x2a3d6b];
    for (let i = 0; i < 6; i++) {
      const p = person(cols[i % 4]);
      p.position.set(1.3 + rnd() * 0.6, 0, (i - 2.5) * 0.9 + (i > 2 ? 1.2 : -1.2));
      p.rotation.y = Math.PI / 2;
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
    const rider = person(0x3a7bd5); rider.position.set(0, 0.35, -0.15); rider.rotation.x = 0.35; bike.add(rider);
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
    actor('./models/bull.glb.js', 1.5, { prefix: /^/, onlyBones: true }).then((a) => { bull = a; a.holder.rotation.y = Math.PI; slot.add(a.holder); ctx.ready(); });
    return {
      async: true,
      update(s, o) {
        if (!bull) return;
        slot.position.set(o.x, 0, o.z + 1.4);
        const w = Math.sin(s * 22);
        if (bull.rig) applyPose(bull.rig, { bones: {
          'frontUpr.L': [35 * w, 0, 0], 'frontUpr.R': [-35 * w, 0, 0],
          'rearLeg.L_01': [-30 * w, 0, 0], 'rearLeg.R_01': [30 * w, 0, 0],
          head: [s < 0.1 ? 25 : 0, 0, 0],
        } });
        slot.position.y = Math.abs(w) * 0.12;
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
    actor('./models/sumo.glb.js', 1.88, { prefix: /^mixamorig:?/ }).then((a) => { sumo = a; a.holder.rotation.y = Math.PI; slot.add(a.holder); ctx.ready(); });
    return {
      async: true,
      update(s, o) {
        if (!sumo) return;
        slot.position.set(o.x, 0, o.z + 0.35);
        // 仕切り（かがむ）→ ぶちかまし（前のめりで突進）
        const crouch = { ...STAND, Spine: [35, 0, 0], RightUpLeg: [-60, 0, -10], LeftUpLeg: [-60, 0, 10], RightLeg: [70, 0, 0], LeftLeg: [70, 0, 0], RightArm: [0, 60, 40], LeftArm: [0, -60, -40] };
        const run = POSES.walk(s * 1.8).bones;
        const bones = o.charging ? lerpBones(run, { Spine: [30, 0, 0], RightArm: [0, 80, 20], LeftArm: [0, -80, -20] }, 0.6) : crouch;
        applyPose(sumo.rig, { bones });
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
    actor('./models/woman.glb.js', 1.6, { prefix: /^mixamorig:?/ }).then((a) => { woman = a; a.holder.rotation.y = Math.PI; slot.add(a.holder); ctx.ready(); });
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
