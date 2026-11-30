import * as THREE from 'three';

// 土煙・衝撃波・大気圏突入の炎
let scene;
const parts = [];
const rings = [];
let dustTex, fireTex;
let burnLight;
let flashLight;

function radialTex(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function initEffects(s) {
  scene = s;
  dustTex = radialTex('rgba(190,175,150,0.9)', 'rgba(190,175,150,0)');
  fireTex = radialTex('rgba(255,230,140,1)', 'rgba(255,80,0,0)');
  // 光源の数が変わるとシェーダーが作り直されてカクつくので、最初から置いておき明るさだけ変える
  flashLight = new THREE.PointLight(0xfff0a0, 0, 8);
  scene.add(flashLight);
  burnLight = new THREE.PointLight(0xff7a1a, 0, 12);
  scene.add(burnLight);
}

function spawn(tex, pos, vel, size, life, additive = false) {
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(m);
  s.position.copy(pos);
  s.scale.setScalar(size);
  scene.add(s);
  parts.push({ s, vel, life, age: 0, size, grow: additive ? 0.4 : 1.4 });
}

// strength: 0〜1（高いほど大きい）
export function dust(pos, strength) {
  const n = Math.round(14 + 40 * strength);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (1.5 + Math.random() * 3) * (0.6 + strength);
    spawn(dustTex, pos.clone().add(new THREE.Vector3(0, 0.15, 0)),
      new THREE.Vector3(Math.cos(a) * sp, 0.4 + Math.random() * 1.5 * (0.5 + strength), Math.sin(a) * sp),
      0.25 + Math.random() * 0.35 * (1 + 2 * strength), 0.6 + Math.random() * 0.5 + strength);
  }
}

// 床を打った瞬間の衝撃波
export function shockwave(pos) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1, 64),
    new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(pos).setY(0.05);
  scene.add(ring);
  rings.push({ m: ring, age: 0 });
  flashLight.position.copy(pos).setY(0.6);
  flashLight.intensity = 30;
  rings.push({ m: flashLight, age: 0, light: true });
}

export function burn(hero, on, dt = 0) {
  burnLight.intensity = on ? 40 : 0;
  if (!on) return;
  const c = new THREE.Vector3();
  hero.root.getWorldPosition(c);
  burnLight.position.copy(c).setY(c.y + 1);
  for (let i = 0; i < Math.ceil(dt * 120); i++) {
    spawn(fireTex, c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, Math.random() * 1.4, (Math.random() - 0.5) * 0.8)),
      new THREE.Vector3((Math.random() - 0.5) * 2, 8 + Math.random() * 8, (Math.random() - 0.5) * 2), 0.7 + Math.random() * 0.8, 0.35, true);
  }
}

export function clearEffects() {
  for (const p of parts) { scene.remove(p.s); p.s.material.dispose(); }
  parts.length = 0;
  for (const r of rings) {
    if (r.light) { r.m.intensity = 0; continue; }
    scene.remove(r.m); r.m.material?.dispose?.();
  }
  rings.length = 0;
}

export function updateEffects(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.age += dt;
    const k = p.age / p.life;
    if (k >= 1) { scene.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
    p.s.position.addScaledVector(p.vel, dt);
    p.vel.multiplyScalar(Math.exp(-dt * 2.5));
    p.s.scale.setScalar(p.size * (1 + k * p.grow));
    p.s.material.opacity = 1 - k;
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.age += dt;
    const k = r.age / 0.6;
    if (k >= 1) {
      if (r.light) r.m.intensity = 0;
      else { scene.remove(r.m); r.m.material?.dispose?.(); }
      rings.splice(i, 1);
      continue;
    }
    if (r.light) r.m.intensity = 30 * (1 - k);
    else { r.m.scale.setScalar(0.3 + k * 5); r.m.material.opacity = 1 - k; }
  }
}
