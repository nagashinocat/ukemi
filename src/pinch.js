// 人生のピンチ編の段階
//   fallSec: ピンチが来る（ぶつかる）までの時間。落下編の落下時間と同じ扱いで判定に使う
//   from: どこから来るか（self: 自分で転ぶ / front: 前から / back: 後ろから / above: 上から）
//   blow: ぶつかられて横に吹っ飛ぶ距離（m）。自分で転ぶときは 0。受け身はいつも1回
const RAW = [
  ['banana', 'バナナの皮', 'つるっ', 'self', 0],
  ['ice', '凍った道', 'ツルッツル', 'self', 0],
  ['manhole', 'マンホール', 'ガッ', 'self', 0],
  ['stairs', '階段', '13段', 'self', 0],
  ['train', '満員電車の急ブレーキ', '時速80km→0', 'back', 1.2],
  ['exam', '合格発表', '番号がない', 'self', 0, { beforeLine: '落ちた…' }],
  ['ball', 'サッカーボール', '時速100km', 'front', 1.2],
  ['bike', '自転車', '時速25km', 'front', 1.8],
  ['bull', '牛', '体重600kg', 'front', 2.6],
  ['sumo', '力士', '体重180kg', 'front', 2.6],
  ['truck', 'トラック', '10トン', 'back', 4],
  ['trolley', '暴走トロッコ', '暴走中', 'back', 4],
  ['meteor', '隕石', '直径10m', 'above', 4.5],
  ['robot', '巨大ロボ', '全長50m', 'front', 5.5],
  ['slap', '彼女のビンタ', '怒り100%', 'front', 4, { beforeLine: '記念日、忘れてたでしょ' }],
];
const LAST = RAW.length - 1;

// 吹っ飛んでいる時間（秒）。遠くへ飛ぶほど少し長い
const flySec = (blow) => (blow > 0 ? Math.round((0.3 + 0.06 * blow) * 100) / 100 : 0);

export const PINCH = RAW.map(([id, name, heightLabel, from, blow, lines], i) => ({
  id, name, heightLabel, from, blow, fly: flySec(blow),
  fallSec: Math.round((1.6 + 1.8 * (i / LAST)) * 100) / 100,
  ...lines,
}));
