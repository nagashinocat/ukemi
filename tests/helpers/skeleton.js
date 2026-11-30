// テスト用：.glb の骨組みだけを three.js の Object3D として組み立てる（WebGL不要）
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

export function loadSkeleton(path = new URL('../../public/models/hero.glb', import.meta.url)) {
  const buf = readFileSync(path);
  const len = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
  const objs = json.nodes.map((n) => {
    const o = new THREE.Object3D();
    o.name = n.name ?? '';
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  json.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => objs[i].add(objs[c])));
  const root = new THREE.Group();
  json.scenes[json.scene ?? 0].nodes.forEach((i) => root.add(objs[i]));
  root.updateMatrixWorld(true);
  return { root, objs };
}
