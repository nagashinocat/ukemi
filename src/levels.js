// 高さの段階
//   realM: 本当の高さ（メーター表示）、visualTop: 画面の中で落とす高さ（1万mまでは本当と同じ）
//   fallSec: 遊びやすさのための落下時間（現実の物理ではない）
const RAW = [
  ['floor2', '2階', '約6m', 6],
  ['school', '学校の屋上', '約15m', 15],
  ['niagara', 'ナイアガラの滝', '51m', 51],
  ['pisa', 'ピサの斜塔', '56m', 56],
  ['building', 'ビル', '約60m', 60],
  ['liberty', '自由の女神', '93m', 93],
  ['bigben', 'ビッグ・ベン', '96m', 96],
  ['pyramid', 'ギザの大ピラミッド', '139m', 139],
  ['eiffel', 'エッフェル塔', '330m', 330],
  ['tokyotower', '東京タワー', '333m', 333],
  ['empire', 'エンパイア・ステート・ビル', '443m', 443],
  ['skytree', 'スカイツリー', '634m', 634],
  ['burj', 'ブルジュ・ハリファ', '828m', 828],
  ['angel', 'エンジェルフォール', '979m', 979],
  ['fuji', '富士山', '3776m', 3776],
  ['everest', 'エベレスト', '8849m', 8849],
  ['airplane', '飛行機', '約10000m', 10000],
  ['stratosphere', '成層圏', '約39km', 39000, 14000],
  ['karman', '宇宙の入口', '100km', 100000, 20000],
  ['iss', '宇宙ステーション', '約400km', 400000, 30000],
  ['geo', '静止衛星', '約36000km', 36000000, 45000],
  ['moon', '月', '約38万km', 384400000, 60000],
];

const LAST = RAW.length - 1;

export const LEVELS = RAW.map(([id, name, heightLabel, realM, visualTop], i) => ({
  id,
  name,
  heightLabel,
  realM,
  visualTop: visualTop ?? realM,
  fallSec: Math.round((1.6 + 2.4 * Math.pow(i / LAST, 0.9)) * 100) / 100,
}));
