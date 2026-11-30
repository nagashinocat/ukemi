import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { base64ToArrayBuffer } from '../src/scene/model-data.js';
import b64 from '../public/models/hero.glb.js';

test('埋め込んだモデルを元の glb に戻せる', () => {
  const buf = base64ToArrayBuffer(b64);
  const orig = readFileSync(new URL('../models-src/hero.glb', import.meta.url));
  expect(buf.byteLength).toBe(orig.length);
  expect(new TextDecoder().decode(new Uint8Array(buf, 0, 4))).toBe('glTF');
  expect(Buffer.from(buf).equals(orig)).toBe(true);
});
