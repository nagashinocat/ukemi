// 遊び方のモード：落下編（fall）と人生のピンチ編（pinch）
import { LEVELS } from './levels.js';
import { PINCH } from './pinch.js';

export const MODES = {
  fall: { id: 'fall', name: '落下編', stages: LEVELS },
  pinch: { id: 'pinch', name: '人生のピンチ編', stages: PINCH },
};
let current = 'fall';
export const setMode = (id) => { current = MODES[id] ? id : 'fall'; };
export const modeId = () => current;
export const stages = () => MODES[current].stages;
export const modeName = () => MODES[current].name;
