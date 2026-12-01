// BGM（楽器音源で書き出した曲）と効果音。音が出なくてもゲームは止まらない
const FILES = ['title', 'fall', 'clear', 'perfect', 'good', 'miss'];
const LOOP = { title: true, fall: true, clear: false };

let ctx = null;
let master, bgmGain, sfxGain;
const buffers = {};
let bgm = null; // { name, src }
let wanted = null; // まだ読み込み中のときに鳴らしたい BGM
let noise = null;

const ext = (() => {
  try {
    const a = document.createElement('audio');
    return a.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
  } catch { return 'mp3'; }
})();

// 最初のタップで呼ぶ（ブラウザは操作があるまで音を出せない）
export function initAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      bgmGain = ctx.createGain(); bgmGain.gain.value = 0.55; bgmGain.connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 1; sfxGain.connect(master);
      FILES.forEach(load);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) {
    console.warn('audio unavailable', e);
  }
}

async function load(name) {
  try {
    const res = await fetch(`./audio/${name}.${ext}`);
    const data = await res.arrayBuffer();
    buffers[name] = await new Promise((ok, ng) => ctx.decodeAudioData(data, ok, ng));
    if (wanted && wanted.name === name) playBgm(name, wanted.opts);
  } catch (e) {
    console.warn('audio load failed', name, e);
  }
}

export function playBgm(name, opts = {}) {
  if (!ctx) { wanted = { name, opts }; return; }
  const rate = opts.rate ?? 1;
  if (bgm && bgm.name === name) { bgm.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.1); return; }
  stopBgm();
  if (!buffers[name]) { wanted = { name, opts }; return; }
  wanted = null;
  const src = ctx.createBufferSource();
  src.buffer = buffers[name];
  src.loop = !!LOOP[name];
  src.playbackRate.value = rate;
  src.connect(bgmGain);
  bgmGain.gain.cancelScheduledValues(ctx.currentTime);
  bgmGain.gain.setValueAtTime(0.55, ctx.currentTime);
  src.start();
  bgm = { name, src };
}

export function stopBgm() {
  wanted = null;
  if (!bgm) return;
  try { bgm.src.stop(); } catch { /* 止まっている */ }
  bgm = null;
}

// 判定のジングル（BGM を少し下げて鳴らす）
export function playJingle(name) {
  if (!ctx || !buffers[name]) return;
  const src = ctx.createBufferSource();
  src.buffer = buffers[name];
  src.connect(sfxGain);
  src.start();
  const t = ctx.currentTime;
  bgmGain.gain.cancelScheduledValues(t);
  bgmGain.gain.setTargetAtTime(name === 'miss' ? 0 : 0.18, t, 0.03);
  if (name !== 'miss') bgmGain.gain.setTargetAtTime(0.55, t + buffers[name].duration * 0.8, 0.3);
}

function noiseBuf() {
  if (noise) return noise;
  noise = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

// 効果音：land（着地）/ slam（床を打つ）/ splat（べちゃっ）
export function playSfx(name) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const thump = (f0, f1, dur, vol) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(sfxGain);
    o.start(t); o.stop(t + dur);
  };
  const hiss = (freq, q, dur, vol, type = 'lowpass') => {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf();
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(sfxGain);
    s.start(t); s.stop(t + dur);
  };
  if (name === 'land') { thump(140, 50, 0.18, 0.7); hiss(900, 0.7, 0.12, 0.25); }
  if (name === 'slam') { thump(110, 35, 0.45, 1.0); hiss(2500, 0.5, 0.25, 0.6, 'bandpass'); hiss(400, 0.7, 0.5, 0.5); }
  if (name === 'splat') { thump(90, 30, 0.5, 1.0); hiss(600, 2.5, 0.35, 0.8, 'bandpass'); hiss(250, 0.7, 0.6, 0.6); }
}

// 確認用
export function audioState() {
  return { ctx: ctx?.state ?? 'none', loaded: Object.keys(buffers), bgm: bgm?.name ?? null, rate: bgm?.src.playbackRate.value ?? null };
}

// 録画用：鳴っている音（BGM・効果音）をそのまま取り出す
let recDest = null;
export function recordingAudioStream() {
  if (!ctx || !ctx.createMediaStreamDestination) return null;
  if (!recDest) {
    recDest = ctx.createMediaStreamDestination();
    master.connect(recDest);
  }
  return recDest.stream;
}
