import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRig, applyPose } from './pose.js';
import { rollKeys } from './ukemi-roll.js';
import { POSES } from './poses.js';
import { base64ToArrayBuffer } from './model-data.js';

// 前回り受け身マン
export async function loadHero(scene, url) {
  // url: .glb.js（base64 を埋め込んだもの）か .glb
  const loader = new GLTFLoader();
  let gltf;
  if (url.endsWith('.js')) {
    const mod = await import(/* @vite-ignore */ new URL(url, location.href).href);
    gltf = await loader.parseAsync(base64ToArrayBuffer(mod.default), '');
  } else {
    gltf = await loader.loadAsync(url);
  }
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
    // y, z: 地面に合わせたあとに足す高さ・前への位置
    setPose(name, t = 0, y = 0, z = 0) {
      const pose = name === 'roll' ? rollKeys(t) : POSES[name](t);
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
