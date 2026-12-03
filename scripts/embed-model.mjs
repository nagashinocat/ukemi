// models-src/*.glb を public/models/<名前>.glb.js に埋め込む
// （Claude のアーティファクトが .glb を配信できないため。中身は同じ glb を base64 にしただけ）
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
const srcDir = new URL('../models-src/', import.meta.url);
const outDir = new URL('../public/models/', import.meta.url);
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(srcDir).filter((n) => n.endsWith('.glb'))) {
  const b64 = readFileSync(new URL(f, srcDir)).toString('base64');
  writeFileSync(new URL(`${f}.js`, outDir), `export default ${JSON.stringify(b64)};\n`);
  console.log('embedded', f, (b64.length / 1e6).toFixed(1), 'MB');
}
