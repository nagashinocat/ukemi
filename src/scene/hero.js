import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRig, applyPose } from './pose.js';
import { rollKeys } from './ukemi-roll.js';
import { POSES } from './poses.js';

// 前回り受け身マン
export async function loadHero(scene, url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; }
  });
  const root = new THREE.Group();
  root.add(model);
  scene.add(root);
  const rig = createRig(root, model);

  return {
    root,
    rig,
    // name: 'fall' | 'roll' | 'heroPose' | 'stagger' | 'splat'、t: 0〜1
    setPose(name, t = 0) {
      const pose = name === 'roll' ? rollKeys(t) : POSES[name](t);
      applyPose(rig, pose, { ground: true });
    },
  };
}
