// 前回り受け身マンの曲（戦隊モノ風のオリジナル）
// node music/compose.mjs → music/out/*.mid
import { writeFileSync, mkdirSync } from 'node:fs';
import { Track, writeMidi, n } from './midi.mjs';

const OUT = new URL('./out/', import.meta.url);
mkdirSync(OUT, { recursive: true });

// GM 音色（0始まり）
const P = { trumpet: 56, trombone: 57, brass: 61, horn: 60, distGt: 30, odGt: 29, bass: 33, strings: 48, synthBrass: 62, timpani: 47, glock: 9 };
const DR = { kick: 36, snare: 38, clap: 39, hhC: 42, hhO: 46, crash: 49, ride: 51, tomH: 50, tomM: 47, tomL: 45 };

const ROOT = { Dm: 'D', Bb: 'Bb', C: 'C', A: 'A', Gm: 'G', F: 'F', D: 'D', G: 'G', Em: 'E', Bm: 'B', E: 'E' };
const QUAL = { Dm: 'm', Gm: 'm', Em: 'm', Bm: 'm' };

function triad(name, oct) {
  const r = n(ROOT[name] + oct);
  const third = QUAL[name] === 'm' ? 3 : 4;
  return [r, r + third, r + 7];
}

function band(bpm) {
  return {
    lead: new Track('Brass lead', 0, P.brass, 112, 64),
    lead2: new Track('Trumpet', 1, P.trumpet, 88, 70),
    gtL: new Track('Guitar L', 2, P.distGt, 82, 30),
    gtR: new Track('Guitar R', 3, P.odGt, 74, 98),
    bass: new Track('Bass', 4, P.bass, 108, 64),
    str: new Track('Strings', 5, P.strings, 70, 64),
    hit: new Track('Brass hits', 6, P.synthBrass, 92, 60),
    tim: new Track('Timpani', 7, P.timpani, 90, 64),
    dr: new Track('Drums', 9, null, 112, 64),
    bpm,
  };
}
const tracks = (b) => [b.lead, b.lead2, b.gtL, b.gtR, b.bass, b.str, b.hit, b.tim, b.dr];

// 8ビートのドラム（bar: 小節の先頭の拍）
function drums(b, bar, { crash = false, fill = false } = {}) {
  const d = b.dr;
  if (crash) d.note(DR.crash, bar, 2, 120);
  for (let i = 0; i < 8; i++) d.note(DR.hhC, bar + i * 0.5, 0.25, i % 2 ? 70 : 95);
  d.note(DR.kick, bar, 0.5, 120);
  d.note(DR.kick, bar + 1.5, 0.5, 105);
  d.note(DR.kick, bar + 2, 0.5, 118);
  d.note(DR.snare, bar + 1, 0.5, 118);
  if (fill) {
    [[DR.snare, 3], [DR.tomH, 3.25], [DR.tomM, 3.5], [DR.tomL, 3.75]].forEach(([p, t]) => d.note(p, bar + t, 0.25, 120));
  } else {
    d.note(DR.snare, bar + 3, 0.5, 118);
    d.note(DR.kick, bar + 3.5, 0.5, 95);
  }
}

// ギターのパワーコード刻み・ベースの8分
function rhythm(b, bar, chord) {
  const r = n(ROOT[chord] + 2) + (n(ROOT[chord] + 2) < n('E2') ? 12 : 0);
  const power = [r, r + 7, r + 12];
  for (let i = 0; i < 8; i++) {
    const accent = i === 0 || i === 3 || i === 6;
    b.gtL.chord(power, bar + i * 0.5, 0.45, accent ? 112 : 88);
    b.gtR.chord(power.map((p) => p + 12), bar + i * 0.5, 0.45, accent ? 100 : 76);
    b.bass.note(r - 12 + (i % 2 ? 12 : 0), bar + i * 0.5, 0.45, accent ? 118 : 100);
  }
  b.str.chord(triad(chord, 4), bar, 4, 72);
}

// メロディ [[音, 拍], ...]（'-' は休み）
function melody(track, bar, notes, vel = 110, octUp = 0) {
  let t = bar;
  for (const [p, len] of notes) {
    if (p !== '-') track.note(n(p) + octUp, t, len * 0.95, vel);
    t += len;
  }
  return t;
}

// テーマ（Dマイナー、8小節）
const THEME_CHORDS = ['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'Gm', 'A'];
const THEME = [
  [['D5', 1], ['F5', 0.5], ['A5', 1.5], ['G5', 0.5], ['F5', 0.5]],
  [['E5', 0.5], ['F5', 0.5], ['D5', 2], ['Bb4', 1]],
  [['C5', 1], ['E5', 0.5], ['G5', 1.5], ['A5', 0.5], ['G5', 0.5]],
  [['E5', 2], ['C#5', 1], ['A4', 1]],
  [['D5', 0.5], ['D5', 0.5], ['F5', 0.5], ['A5', 0.5], ['D6', 2]],
  [['C6', 0.5], ['Bb5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F5', 2]],
  [['G5', 1], ['Bb5', 1], ['A5', 0.5], ['G5', 0.5], ['F5', 1]],
  [['E5', 1], ['F5', 0.5], ['G5', 0.5], ['A5', 2]],
];

function theme(b, start, { chords = THEME_CHORDS, notes = THEME, transpose = 0 } = {}) {
  chords.forEach((c, i) => {
    const bar = start + i * 4;
    drums(b, bar, { crash: i % 4 === 0, fill: i === 7 });
    rhythm(b, bar, c);
    melody(b.lead, bar, notes[i].map(([p, l]) => [n(p) + transpose, l]));
    // トランペットは3度下でハモる（後半だけ）
    if (i >= 4) melody(b.lead2, bar, notes[i].map(([p, l]) => [n(p) + transpose - (i % 2 ? 3 : 4), l]), 96);
    // ブラスのキメ（各小節の 1拍目と 2拍目ウラ）
    b.hit.chord(triad(c, 4), bar, 0.4, 100);
    b.hit.chord(triad(c, 4), bar + 1.5, 0.4, 92);
  });
  return start + chords.length * 4;
}

function save(name, b, bars) {
  writeFileSync(new URL(`${name}.mid`, OUT), writeMidi(tracks(b), b.bpm));
  writeFileSync(new URL(`${name}.json`, OUT), JSON.stringify({ bpm: b.bpm, bars }));
}

// ---- 落下中（ループ）：テーマ8小節を2回並べ、書き出し後に2回目だけ切り出す（残響もつながる）
{
  const b = band(160);
  theme(b, 0);
  theme(b, 32);
  b.dr.note(DR.crash, 64, 2, 120);
  save('fall', b, 8);
}

// ---- タイトル：ファンファーレ4小節 → テーマ8小節
{
  const b = band(150);
  const fan = ['Dm', 'Bb', 'C', 'A'];
  fan.forEach((c, i) => {
    const bar = i * 4;
    b.tim.note(n(ROOT[c] + 2), bar, 0.5, 120);
    b.tim.note(n(ROOT[c] + 2), bar + 0.5, 0.5, 100);
    b.hit.chord(triad(c, 4), bar, 1.5, 118);
    b.hit.chord(triad(c, 4), bar + 1.5, 0.5, 110);
    b.hit.chord(triad(c, 4), bar + 2, 2, 120);
    b.str.chord(triad(c, 3), bar, 4, 80);
    b.dr.note(DR.crash, bar, 2, 120);
    b.dr.note(DR.kick, bar, 0.5, 120);
    for (let k = 0; k < 4; k++) b.dr.note(DR.snare, bar + 3 + k * 0.25, 0.25, 70 + k * 15);
  });
  melody(b.lead, 0, [['A4', 0.5], ['D5', 0.5], ['F5', 0.5], ['A5', 2.5], ['-', 4], ['G5', 0.5], ['A5', 0.5], ['Bb5', 0.5], ['C6', 2.5], ['-', 4]]);
  theme(b, 16);
  b.dr.note(DR.crash, 48, 3, 120);
  b.hit.chord(triad('Dm', 4), 48, 3, 120);
  b.bass.note('D2', 48, 3, 120);
  save('title', b, 13);
}

// ---- クリア：テーマを D メジャーにして凱旋
{
  const b = band(140);
  const chords = ['D', 'G', 'A', 'D', 'Bm', 'G', 'E', 'A'];
  const notes = THEME.map((bar) => bar.map(([p, l]) => [p.replace(/^F(\d)/, 'F#$1').replace(/^C(\d)/, 'C#$1').replace('Bb', 'B'), l]));
  const end = theme(b, 0, { chords, notes });
  b.dr.note(DR.crash, end, 4, 127);
  b.hit.chord(triad('D', 4), end, 4, 127);
  b.lead.note('D6', end, 4, 120);
  b.bass.note('D2', end, 4, 120);
  b.tim.note('D2', end, 0.25, 127); b.tim.note('D2', end + 0.25, 0.25, 110); b.tim.note('D2', end + 0.5, 1, 127);
  save('clear', b, 9);
}

// ---- 完璧のファンファーレ
{
  const b = band(150);
  b.hit.chord(['D5', 'F#5', 'A5'], 0, 0.5, 120);
  b.hit.chord(['D5', 'F#5', 'A5'], 0.5, 0.5, 120);
  b.hit.chord(['G5', 'B5', 'D6'], 1, 0.5, 124);
  b.hit.chord(['A5', 'C#6', 'E6'], 1.5, 2.5, 127);
  b.lead.note('D6', 0, 0.5, 120); b.lead.note('D6', 0.5, 0.5, 120); b.lead.note('G6', 1, 0.5, 124); b.lead.note('A6', 1.5, 2.5, 127);
  b.tim.note('A2', 1.5, 0.25, 127); b.tim.note('A2', 1.75, 0.25, 110); b.tim.note('A2', 2, 1, 127);
  b.dr.note(DR.crash, 1.5, 3, 127);
  b.dr.note(DR.kick, 1.5, 0.5, 127);
  save('perfect', b, 1);
}

// ---- 成功：軽い「タッタ〜」
{
  const b = band(150);
  b.lead.note('A5', 0, 0.4, 105);
  b.lead.note('D6', 0.5, 1.5, 110);
  b.hit.chord(['D5', 'F#5', 'A5'], 0.5, 1.5, 100);
  b.dr.note(DR.snare, 0, 0.25, 100); b.dr.note(DR.crash, 0.5, 2, 100);
  save('good', b, 1);
}

// ---- 失敗：下がっていく「ワ、ワ、ワ、ワ〜ン」
{
  const b = band(120);
  const tb = new Track('Trombone', 10, P.trombone, 115, 64);
  [['Bb3', 0], ['A3', 0.6], ['Ab3', 1.2]].forEach(([p, t]) => tb.note(p, t, 0.5, 110));
  tb.note('G3', 1.8, 2.2, 112);
  for (let i = 0; i < 16; i++) tb.bend(2.2 + i * 0.1, -Math.round(Math.sin(i * 1.3) * 900) - i * 120);
  tb.bend(4.2, 0);
  writeFileSync(new URL('miss.mid', OUT), writeMidi([tb], b.bpm));
  writeFileSync(new URL('miss.json', OUT), JSON.stringify({ bpm: 120, bars: 1 }));
}

console.log('ok');
