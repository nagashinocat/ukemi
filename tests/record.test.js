import { test, expect } from 'vitest';
import { loadBest, saveBest } from '../src/record.js';

function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}
const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };

test('記録がなければ -1', () => {
  expect(loadBest(memStorage())).toBe(-1);
});

test('保存した記録を読める', () => {
  const s = memStorage();
  saveBest(s, 4);
  expect(loadBest(s)).toBe(4);
  expect(s.getItem('ukemi.best')).toBe('4');
});

test('小さい記録では上書きしない', () => {
  const s = memStorage();
  saveBest(s, 5);
  saveBest(s, 2);
  expect(loadBest(s)).toBe(5);
});

test('保存できない環境でも止まらない', () => {
  expect(loadBest(broken)).toBe(-1);
  expect(() => saveBest(broken, 3)).not.toThrow();
  expect(loadBest(null)).toBe(-1);
});

test('壊れた値は -1 扱い', () => {
  const s = memStorage();
  s.setItem('ukemi.best', 'abc');
  expect(loadBest(s)).toBe(-1);
});
