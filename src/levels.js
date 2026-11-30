// 高さの段階。fallSec は遊びやすさのための落下時間（現実の物理ではない）
export const LEVELS = [
  { id: 'floor2', name: '2階', heightLabel: '約6m', fallSec: 1.6 },
  { id: 'school', name: '学校の屋上', heightLabel: '約15m', fallSec: 1.9 },
  { id: 'building', name: 'ビル', heightLabel: '約60m', fallSec: 2.2 },
  { id: 'tokyotower', name: '東京タワー', heightLabel: '333m', fallSec: 2.5 },
  { id: 'skytree', name: 'スカイツリー', heightLabel: '634m', fallSec: 2.8 },
  { id: 'fuji', name: '富士山', heightLabel: '3776m', fallSec: 3.0 },
  { id: 'airplane', name: '飛行機', heightLabel: '約10000m', fallSec: 3.2 },
  { id: 'iss', name: '宇宙ステーション', heightLabel: '約400km', fallSec: 3.4 },
  { id: 'moon', name: '月', heightLabel: '約38万km', fallSec: 3.8 },
];
