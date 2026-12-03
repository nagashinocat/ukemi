import { modeId } from './mode.js';

// 落下編は今までどおり 'ukemi.best'、ほかのモードは 'ukemi.best.<モード>'
const key = () => (modeId() === 'fall' ? 'ukemi.best' : `ukemi.best.${modeId()}`);

export function loadBest(storage) {
  try {
    const n = Number.parseInt(storage.getItem(key()), 10);
    return Number.isInteger(n) ? n : -1;
  } catch {
    return -1;
  }
}

export function saveBest(storage, index) {
  if (index <= loadBest(storage)) return;
  try {
    storage.setItem(key(), String(index));
  } catch {
    // 保存できない環境（プライベートブラウズ等）では記録だけ諦める
  }
}
