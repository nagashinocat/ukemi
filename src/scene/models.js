import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { base64ToArrayBuffer } from './model-data.js';

// url: .glb.js（base64 を埋め込んだもの）か .glb
const cache = new Map();
export function loadGltf(url) {
  if (!cache.has(url)) {
    cache.set(url, (async () => {
      const loader = new GLTFLoader();
      if (url.endsWith('.js')) {
        const mod = await import(/* @vite-ignore */ new URL(url, location.href).href);
        return loader.parseAsync(base64ToArrayBuffer(mod.default), '');
      }
      return loader.loadAsync(url);
    })());
  }
  return cache.get(url);
}
