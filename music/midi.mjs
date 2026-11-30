// 最小限の MIDI(format 1) 書き出し
export const PPQ = 480;

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'C#4' / 'Bb3' → MIDI番号
export function n(name) {
  if (typeof name === 'number') return name;
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export class Track {
  constructor(name, channel, program = null, volume = 100, pan = 64) {
    this.name = name;
    this.ch = channel;
    this.ev = []; // [tick, bytes]
    this.ev.push([0, [0xff, 0x03, ...lenBytes(name)]]);
    if (program !== null) this.ev.push([0, [0xc0 | channel, program]]);
    this.ev.push([0, [0xb0 | channel, 7, volume]]);
    this.ev.push([0, [0xb0 | channel, 10, pan]]);
    this.ev.push([0, [0xb0 | channel, 91, 40]]); // reverb
  }
  // beat 単位で置く
  note(pitch, startBeat, lenBeat, vel = 100) {
    const p = n(pitch);
    const s = Math.round(startBeat * PPQ);
    const e = Math.round((startBeat + lenBeat) * PPQ) - 4;
    this.ev.push([s, [0x90 | this.ch, p, vel]]);
    this.ev.push([e, [0x80 | this.ch, p, 0]]);
  }
  chord(pitches, startBeat, lenBeat, vel = 100) {
    for (const p of pitches) this.note(p, startBeat, lenBeat, vel);
  }
  bend(startBeat, value) { // -8192..8191
    const v = value + 8192;
    this.ev.push([Math.round(startBeat * PPQ), [0xe0 | this.ch, v & 0x7f, (v >> 7) & 0x7f]]);
  }
}

function lenBytes(str) {
  const b = [...Buffer.from(str, 'utf8')];
  return [...vlq(b.length), ...b];
}

function vlq(v) {
  const out = [v & 0x7f];
  while ((v >>= 7)) out.unshift((v & 0x7f) | 0x80);
  return out;
}

export function writeMidi(tracks, bpm) {
  const tempo = Math.round(60000000 / bpm);
  const conductor = [[0, [0xff, 0x51, 0x03, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255]], [0, [0xff, 0x58, 0x04, 4, 2, 24, 8]]];
  const chunks = [conductor, ...tracks.map((t) => t.ev)].map((ev) => {
    // note off を同じ tick の note on より先に
    ev = ev.map((e, i) => [...e, i]).sort((a, b) => a[0] - b[0] || ((a[1][0] & 0xf0) === 0x80 ? -1 : 0) - ((b[1][0] & 0xf0) === 0x80 ? -1 : 0) || a[2] - b[2]);
    let last = 0;
    const bytes = [];
    for (const [t, data] of ev) {
      bytes.push(...vlq(t - last), ...data);
      last = t;
    }
    bytes.push(0, 0xff, 0x2f, 0);
    return Buffer.concat([Buffer.from('MTrk'), u32(bytes.length), Buffer.from(bytes)]);
  });
  const head = Buffer.concat([Buffer.from('MThd'), u32(6), u16(1), u16(chunks.length), u16(PPQ)]);
  return Buffer.concat([head, ...chunks]);
}

const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32BE(v); return b; };
const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; };
