const KEY = 'ukemi.best';

export function loadBest(storage) {
  try {
    const n = Number.parseInt(storage.getItem(KEY), 10);
    return Number.isInteger(n) ? n : -1;
  } catch {
    return -1;
  }
}

export function saveBest(storage, index) {
  if (index <= loadBest(storage)) return;
  try {
    storage.setItem(KEY, String(index));
  } catch {
    // 保存できない環境（プライベートブラウズ等）では記録だけ諦める
  }
}
