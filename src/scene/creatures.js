// 人生のピンチ編で突っ込んでくる生き物（牛・力士）の動き
//
// 牛：襲歩（ギャロップ）。牛や馬の速い走りは「横足型の襲歩」で、
//   後ろ足 → もう一方の後ろ足 → 前足 → もう一方の前足 の順に着地し、最後の前足が離れたあと4本とも浮く（空中期）。
//   1歩ごとに背中が少しうねり、首は足に合わせて上下する。突進する牛は頭を低くして角を前に向け、尾を上げる。
//   突進の前には、前足で地面をかいて（前へ出してから後ろへ引きずる）頭を下げて構える。
//   当たる瞬間は、下げた頭を突き上げて角で引っかける。
// 力士：仕切り → 立ち合い → 押し。
//   仕切りは、腰を深く割って（膝を外へ開いて深く沈む）両拳を土俵につき、相手の目を見る。
//   立ち合いは、低い姿勢のまま一気に前へ出て頭から当たる（ぶちかまし）。脇を締め、手は胸の前。
//   当たったあとは腕を伸ばして押し、すり足で前へ出る。
//
// 骨の回転は [x, y, z] 度。どちらも体の正面が +Z、上が +Y、左が +X の立ち姿勢が基準
//   牛：+X で首は下がる / 脚は後ろへ振れる / 尾は上がる
//   力士（Mixamo）：pose.js の書き方と同じ。腕は Z で下ろしてから X で前後に振る（-X で前へ）

const smooth = (k) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
const frac = (x) => x - Math.floor(x);
const lerp = (a, b, k) => a + (b - a) * k;

// ---- 牛 ----
export const GALLOP_HZ = 2.4; // 1秒に2.4完歩（時速40kmほどで1完歩5m）
const DUTY = 0.3; // 1本の足が地面についている割合
// 右手前の襲歩：左後 → 右後 → 左前 → 右前（右前が離れてから空中期）
export const GALLOP_ORDER = [
  { name: 'rearL', offset: 0.0 },
  { name: 'rearR', offset: 0.1 },
  { name: 'frontL', offset: 0.3 },
  { name: 'frontR', offset: 0.4 },
];

// p: 完歩の中の位置（0〜1）→ 各足の { stance, fwd（前へ出ている角度の割合 -1〜1）, flex（曲げの割合 0〜1） }
export function gallopLegs(p) {
  const out = {};
  for (const { name, offset } of GALLOP_ORDER) {
    const q = frac(p - offset);
    if (q < DUTY) {
      // 地面について、前から後ろへかく
      out[name] = { stance: true, fwd: 1 - 2 * (q / DUTY), flex: 0 };
    } else {
      // 浮かせて、たたみながら前へ戻す
      const u = (q - DUTY) / (1 - DUTY);
      out[name] = { stance: false, fwd: -1 + 2 * smooth(u * 1.15), flex: Math.sin(Math.PI * Math.min(1, u * 1.1)) };
    }
  }
  return out;
}

function legBones(g, amp) {
  const b = {};
  for (const side of ['L', 'R']) {
    const f = g[`front${side}`];
    // 前足：肩から振り、浮いているあいだは膝（手根）を深く折りたたむ
    b[`frontUpr.${side}`] = [-38 * f.fwd * amp, 0, 0];
    b[`frontLwr.${side}`] = [95 * f.flex * amp, 0, 0];
    b[`frontHorselink.${side}`] = [-25 * f.flex * amp + (f.stance ? 12 * (1 - f.fwd) * amp : 0), 0, 0];
    b[`frontFoot.${side}`] = [30 * f.flex * amp, 0, 0];
    const r = g[`rear${side}`];
    // 後ろ足：股から振り、浮いているあいだは飛節を曲げて前へ引きつける。けり出しで伸びきる
    b[`rearLeg.${side}_01`] = [-34 * r.fwd * amp, 0, 0];
    b[`rearLwr.${side}`] = [30 * r.flex * amp, 0, 0];
    b[`rearHorselink.${side}`] = [-55 * r.flex * amp, 0, 0];
    b[`rearFoot.${side}`] = [25 * r.flex * amp, 0, 0];
  }
  return b;
}

// three.js は読み込むときに骨の名前から '.' を消す（frontUpr.L → frontUprL）ので、それに合わせる
const dotless = (b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k.replace('.', ''), v]));

// s: ぶつかる瞬間からの秒、o: pinchObjectAt の結果
export function bullPose(s, o) {
  const p = bullPoseRaw(s, o);
  return { ...p, bones: dotless(p.bones) };
}
function bullPoseRaw(s, o) {
  if (o.pawing) {
    // 左前足（カメラ側）で地面をかく：0.8秒に1回。ひざを曲げて前へ上げ（0〜0.35）→ 地面について後ろへ引きずる（0.35〜0.8）
    const c = frac(s / 0.8);
    let upr, lwr;
    if (c < 0.35) { const k = smooth(c / 0.35); upr = lerp(28, -48, k); lwr = Math.sin(Math.PI * Math.min(1, k * 1.3)) * 95; }
    else { const k = smooth((c - 0.35) / 0.45); upr = lerp(-48, 28, k); lwr = 0; }
    const sway = Math.sin(s * 3.1);
    return {
      phase: 'paw',
      bones: {
        'frontUpr.L': [upr, 0, 0], 'frontLwr.L': [lwr, 0, 0], 'frontFoot.L': [lwr * 0.4, 0, 0],
        'frontUpr.R': [6, 0, 0], 'rearLeg.L_01': [-6, 0, 0], 'rearLeg.R_01': [-6, 0, 0],
        spine_02: [3, 0, 0],
        neck_01: [32, 8 * sway, 0], head: [10, 6 * sway, 4 * sway], // 頭を下げて相手をにらむ
        tail2: [8, 25 * Math.sin(s * 4.5), 0], tail3: [0, 15 * Math.sin(s * 4.5 - 0.8), 0],
        'ear.L_01': [0, 0, -15], 'ear.R_01': [0, 0, 15],
      },
      bob: 0,
    };
  }
  // 走る：ぶつかったあとは勢いが落ちて止まる
  const amp = s < 0 ? 1 : Math.exp(-3.5 * s);
  const p = frac(s * GALLOP_HZ + 0.35);
  const g = gallopLegs(p);
  const wave = Math.sin(2 * Math.PI * (p - 0.15));
  // 空中期（右前が離れたあと）にいちばん高く
  const bob = amp * 0.09 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (p - 0.85)));
  let neck = 30 + 7 * wave * amp; // 頭を低く、足に合わせて上下
  let head = 15;
  if (s > -0.16) {
    // 当たる瞬間：頭を突き上げて角で引っかける。そのあとは頭が上がったまま
    const k = smooth((s + 0.16) / 0.16);
    neck = lerp(neck, -14, k);
    head = lerp(head, -18, k);
  }
  return {
    phase: s < 0 ? 'gallop' : 'stop',
    bones: {
      ...legBones(g, amp),
      spine_02: [4 * wave * amp, 0, 0], chest: [-3 * wave * amp, 0, 0],
      neck_01: [neck, 0, 0], head: [head, 0, 0],
      tail2: [lerp(5, 48, amp), 0, 0], tail3: [-15 * amp + 10 * wave * amp, 0, 0], tail4: [12 * wave * amp, 0, 0],
      'ear.L_01': [0, 0, -25 * amp], 'ear.R_01': [0, 0, 25 * amp],
      jaw: [6 * amp, 0, 0],
    },
    bob,
  };
}

// ---- 力士 ----
const STAND = { RightArm: [0, 0, 75], LeftArm: [0, 0, -75] };
// 仕切り：腰を深く割り、両拳を土俵につけて、目は相手へ
const SHIKIRI = {
  Spine: [25, 0, 0], Spine1: [10, 0, 0], Spine2: [6, 0, 0], Neck: [-50, 0, 0], Head: [-22, 0, 0],
  RightUpLeg: [-115, 0, -42], LeftUpLeg: [-115, 0, 42], RightLeg: [140, 0, 0], LeftLeg: [140, 0, 0],
  RightFoot: [-30, 0, 0], LeftFoot: [-30, 0, 0],
  RightArm: [-95, 0, 85], LeftArm: [-95, 0, -85], RightForeArm: [0, 5, 0], LeftForeArm: [0, -5, 0],
};
const SHIKIRI_LEAN = 55;
// 蹲踞（つま先立ちで深くしゃがみ、上体はまっすぐ。拳は膝の上）
const SONKYO = {
  Spine: [-4, 0, 0], Neck: [-4, 0, 0],
  RightUpLeg: [-95, 0, -45], LeftUpLeg: [-95, 0, 45], RightLeg: [140, 0, 0], LeftLeg: [140, 0, 0],
  RightFoot: [-45, 0, 0], LeftFoot: [-45, 0, 0],
  RightArm: [-40, 0, 80], LeftArm: [-40, 0, -80], RightForeArm: [0, 30, 0], LeftForeArm: [0, -30, 0],
};
// ぶちかまし：低く前へ。脇を締めて両手は胸の前、首を固めて額から当たる
// step: 0〜1 で左右の足を1歩ずつ出す
function tachiai(step) {
  const w = Math.sin(Math.PI * 2 * step);
  return {
    Spine: [22, 0, 0], Spine1: [12, 0, 0], Spine2: [6, 0, 0], Neck: [-30, 0, 0], Head: [-12, 0, 0],
    RightUpLeg: [-55 - 30 * w, 0, -18], LeftUpLeg: [-55 + 30 * w, 0, 18],
    RightLeg: [70 + 25 * Math.max(0, w), 0, 0], LeftLeg: [70 + 25 * Math.max(0, -w), 0, 0],
    RightFoot: [-15, 0, 0], LeftFoot: [-15, 0, 0],
    RightArm: [-45, 0, 78], LeftArm: [-45, 0, -78], RightForeArm: [0, 100, 0], LeftForeArm: [0, -100, 0],
  };
}
// 押し：腕を前へ伸ばして相手の胸を押す。すり足で前へ
const PUSH = {
  Spine: [24, 0, 0], Spine1: [8, 0, 0], Neck: [-25, 0, 0], Head: [-8, 0, 0],
  RightUpLeg: [-45, 0, -18], LeftUpLeg: [-20, 0, 18], RightLeg: [55, 0, 0], LeftLeg: [35, 0, 0],
  RightArm: [-92, 0, 80], LeftArm: [-92, 0, -80], RightForeArm: [0, 10, 0], LeftForeArm: [0, -10, 0],
};

export const TACHIAI_SEC = 0.42; // 立ち合いから当たるまで
export function sumoPose(s, o) {
  const lerpB = (a, b, k) => {
    const out = {};
    for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = a[n] ?? [0, 0, 0], y = b[n] ?? [0, 0, 0];
      out[n] = [lerp(x[0], y[0], k), lerp(x[1], y[1], k), lerp(x[2], y[2], k)];
    }
    return out;
  };
  if (s >= 0) {
    // 当たった勢いのまま腕を伸ばして押す
    return { phase: 'push', bones: lerpB(tachiai(1), PUSH, smooth(s / 0.18)), lean: lerp(28, 18, smooth(s / 0.5)) };
  }
  if (o.charging) {
    const k = 1 - -s / TACHIAI_SEC; // 0〜1
    // 立つ瞬間に腰が浮き、体が前へ倒れ込む
    const bones = lerpB(SHIKIRI, tachiai(k * 1.0), smooth(k * 3));
    return { phase: 'tachiai', bones, lean: lerp(SHIKIRI_LEAN, 34, smooth(k * 2.5)) };
  }
  // 蹲踞から仕切りへ。仕切ったら呼吸を合わせて少し体が上下する
  const until = -s - TACHIAI_SEC; // 立ち合いまでの残り秒
  const settle = smooth((1.9 - until) / 0.6); // 残り1.9秒から0.6秒かけて手をつく
  const breathe = Math.sin(s * 5) * 1.5 * settle;
  const bones = lerpB(SONKYO, SHIKIRI, settle);
  bones.Spine = [bones.Spine[0] + breathe, 0, 0];
  return { phase: 'shikiri', bones, lean: SHIKIRI_LEAN * settle };
}

// ---- 彼女のビンタ ----
// 平手打ちは、腕だけでなく体のひねりで打つ。
//   構え：肩をいからせ、少し前かがみでにらむ
//   振りかぶり：右肩を後ろへ引いて上体を右へひねり、右手は耳の横まで上げる（手のひらは相手へ）。左手は前でバランス
//   振り抜き：左足を踏み込み、上体を左へ一気に戻しながら、腕を横から前へ振る。手は顔の高さで当たり、そのまま体の前を通って左まで抜ける
//   そのあと：腕を下ろし、ぷいっと顔をそむける
// 時間（s：当たる瞬間からの秒）：構え〜-0.5、振りかぶり -0.5〜-0.12、振り -0.12〜0、振り抜き 0〜0.4、そのあと
const SLAP = {
  glare: {
    Spine: [10, 0, 0], Neck: [8, 0, 0], Head: [6, 0, 0],
    RightShoulder: [0, 0, -8], LeftShoulder: [0, 0, 8],
    RightArm: [0, 0, 68], LeftArm: [0, 0, -68], RightForeArm: [0, 20, 0], LeftForeArm: [0, -20, 0],
  },
  windup: {
    Spine: [4, -24, 0], Spine1: [0, -12, 0], Neck: [0, 12, 0], Head: [4, 16, 0],
    RightArm: [0, -45, -8], RightForeArm: [0, 0, -100], RightHand: [0, 0, -20],
    LeftArm: [0, -40, -62], LeftForeArm: [0, -45, 0],
    RightUpLeg: [6, 0, 0], LeftUpLeg: [-6, 0, 0],
  },
  swing: {
    Spine: [6, 30, 0], Spine1: [0, 14, 0], Neck: [0, -12, 0], Head: [0, -18, 0],
    RightArm: [0, 82, -14], RightForeArm: [0, 15, 0], RightHand: [0, 0, 0],
    LeftArm: [0, 30, -70], LeftForeArm: [0, -20, 0],
    LeftUpLeg: [-22, 0, 0], LeftLeg: [14, 0, 0], RightUpLeg: [10, 0, 0],
  },
  follow: {
    Spine: [8, 46, 0], Spine1: [0, 18, 0], Neck: [0, -16, 0], Head: [0, -16, 0],
    RightArm: [0, 125, -2], RightForeArm: [0, 40, 0],
    LeftArm: [0, 40, -72], LeftForeArm: [0, -20, 0],
    LeftUpLeg: [-22, 0, 0], LeftLeg: [14, 0, 0], RightUpLeg: [10, 0, 0],
  },
  huff: {
    Spine: [-4, 8, 0], Neck: [-6, 25, 0], Head: [-14, 38, 0], // あごを上げて、ぷいっ
    RightArm: [0, 0, 72], LeftArm: [0, 0, -72], RightForeArm: [0, 25, 0], LeftForeArm: [0, -25, 0],
  },
};
function mixBones(a, b, k) {
  const out = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[n] ?? [0, 0, 0], y = b[n] ?? [0, 0, 0];
    out[n] = [lerp(x[0], y[0], k), lerp(x[1], y[1], k), lerp(x[2], y[2], k)];
  }
  return out;
}
export function slapPose(s) {
  if (s < -0.5) return { phase: 'glare', bones: mixBones(STAND, SLAP.glare, smooth((s + 1.2) / 0.3)) };
  if (s < -0.12) return { phase: 'windup', bones: mixBones(SLAP.glare, SLAP.windup, smooth((s + 0.5) / 0.3)) };
  if (s <= 0.02) {
    // 振りは一気に（後半ほど速い）
    const k = Math.min(1, Math.pow((s + 0.12) / 0.12, 1.6));
    return { phase: 'swing', bones: mixBones(SLAP.windup, SLAP.swing, k) };
  }
  if (s < 0.4) return { phase: 'follow', bones: mixBones(SLAP.swing, SLAP.follow, 1 - Math.pow(1 - Math.min(1, (s - 0.02) / 0.14), 2)) };
  return { phase: 'huff', bones: mixBones(SLAP.follow, SLAP.huff, smooth((s - 0.4) / 0.35)) };
}
