// ゲームで使う文字が入っている分のフォントファイルだけを src/fonts に置き、src/fonts.css を作る
// （@fontsource/dela-gothic-one は文字の範囲ごとに 100 個以上に分かれているため）
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
const pkg = new URL('../node_modules/@fontsource/dela-gothic-one/', import.meta.url);
const css = readFileSync(new URL('400.css', pkg), 'utf8');
const used = new Set();
for (const f of ['../src/ui.js', '../src/levels.js']) for (const ch of readFileSync(new URL(f, import.meta.url), 'utf8')) used.add(ch.codePointAt(0));
for (let c = 0x20; c < 0x7f; c++) used.add(c);
const inRange = (r) => r.split(',').some((part) => {
  const m = /U\+([0-9A-F?]+)(?:-([0-9A-F]+))?/i.exec(part.trim());
  if (!m) return false;
  const a = parseInt(m[1].replace(/\?/g, '0'), 16);
  const b = m[2] ? parseInt(m[2], 16) : parseInt(m[1].replace(/\?/g, 'F'), 16);
  for (const c of used) if (c >= a && c <= b) return true;
  return false;
});
const out = [];
mkdirSync(new URL('../src/fonts/', import.meta.url), { recursive: true });
for (const block of css.split('@font-face').slice(1)) {
  const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
  const woff2 = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(block)?.[1];
  if (!range || !woff2 || !inRange(range)) continue;
  copyFileSync(new URL(`files/${woff2}`, pkg), new URL(`../src/fonts/${woff2}`, import.meta.url));
  out.push(`@font-face {\n  font-family: 'Dela Gothic One';\n  font-style: normal;\n  font-display: swap;\n  font-weight: 400;\n  src: url(./fonts/${woff2}) format('woff2');\n  unicode-range: ${range};\n}`);
}
writeFileSync(new URL('../src/fonts.css', import.meta.url), `/* scripts/font-subset.mjs が作るファイル */\n${out.join('\n')}\n`);
console.log('font files:', out.length);
