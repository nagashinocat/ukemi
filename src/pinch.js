// 人生のピンチ編の段階
//   fallSec: ピンチが来る（ぶつかる）までの時間。落下編の落下時間と同じ扱いで判定に使う
//   from: どこから来るか（self: 自分で転ぶ / front: 前から / back: 後ろから / above: 上から）
//   rolls: 受け身のあと勢いを殺すために転がる回数（大きいものほど多い）
const RAW = [
  ['banana', 'バナナの皮', 'つるっ', 'self', 1],
  ['ice', '凍った道', 'ツルッツル', 'self', 1],
  ['manhole', 'マンホール', 'ガッ', 'self', 1],
  ['stairs', '階段', '13段', 'self', 1],
  ['train', '満員電車の急ブレーキ', '時速80km→0', 'back', 1],
  ['exam', '合格発表', '番号がない', 'self', 1, { beforeLine: '落ちた…', successLine: '落ちても受け身で無傷！' }],
  ['ball', 'サッカーボール', '時速100km', 'front', 1],
  ['bike', '自転車', '時速25km', 'front', 2],
  ['bull', '牛', '体重600kg', 'front', 2],
  ['sumo', '力士', '体重180kg', 'front', 3],
  ['truck', 'トラック', '10トン', 'back', 3, { successLine: '異世界に…行かない！' }],
  ['trolley', '暴走トロッコ', '暴走中', 'back', 4],
  ['meteor', '隕石', '直径10m', 'above', 4],
  ['robot', '巨大ロボ', '全長50m', 'front', 5],
  ['slap', '彼女のビンタ', '怒り100%', 'front', 7, { beforeLine: '記念日、忘れてたでしょ' }],
];
const LAST = RAW.length - 1;

export const PINCH = RAW.map(([id, name, heightLabel, from, rolls, lines], i) => ({
  id, name, heightLabel, from, rolls,
  fallSec: Math.round((1.6 + 1.8 * (i / LAST)) * 100) / 100,
  ...lines,
}));
