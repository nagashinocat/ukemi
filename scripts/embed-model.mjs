// models-src/hero.glb を public/models/hero.glb.js に埋め込む
// （公開先が .glb を配信できないため。中身は同じ glb を base64 にしただけ）
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const src = new URL('../models-src/hero.glb', import.meta.url);
const out = new URL('../public/models/hero.glb.js', import.meta.url);
mkdirSync(new URL('../public/models/', import.meta.url), { recursive: true });
const b64 = readFileSync(src).toString('base64');
writeFileSync(out, `export default ${JSON.stringify(b64)};\n`);
console.log('embedded', (b64.length / 1e6).toFixed(1), 'MB');
