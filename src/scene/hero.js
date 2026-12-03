import * as THREE from 'three';
import { createRig, applyPose } from './pose.js';
import { rollKeys } from './ukemi-roll.js';
import { POSES } from './poses.js';
import { loadGltf } from './models.js';

// 前回り受け身マン
export async function loadHero(scene, url) {
  const gltf = await loadGltf(url);
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; }
  });
  const root = new THREE.Group();
  root.add(model);
  // 外側の入れ物：人生のピンチ編で「なぜか回転して」向きを変えるのに使う
  const base = new THREE.Group();
  base.add(root);
  scene.add(base);
  const rig = createRig(root, model);

  return {
    root,
    base,
    rig,
    // 外側の向き（ラジアン）。落下編では 0 のまま
    setYaw(yaw) { base.rotation.y = yaw; base.updateMatrixWorld(true); },
    worldPos(out = new THREE.Vector3()) { return root.getWorldPosition(out); },
    // name: 'fall' | 'roll' | 'heroPose' | 'stagger' | 'splat'、t: 0〜1
    // y, z: 地面に合わせたあとに足す高さ・前への位置
    setPose(name, t = 0, y = 0, z = 0, opts = {}) {
      const pose = name === 'roll' ? rollKeys(t) : POSES[name](t, opts);
      applyPose(rig, pose, { ground: true });
      root.position.y += y;
      root.position.z += z;
      root.updateMatrixWorld(true);
    },
    center(out = new THREE.Vector3()) {
      return rig.bones.get('Spine').obj.getWorldPosition(out);
    },
    leftHand(out = new THREE.Vector3()) {
      return rig.bones.get('LeftHand').obj.getWorldPosition(out);
    },
  };
}
