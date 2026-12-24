import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { colChoices, readCols, saveCols } from './homeCols';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('characters per row', () => {
  it('defaults to automatic', () => {
    expect(readCols(false)).toBe(0);
    expect(readCols(true)).toBe(0);
  });
  it('remembers desktop and phone separately', () => {
    saveCols(false, 7); saveCols(true, 3);
    expect(readCols(false)).toBe(7);
    expect(readCols(true)).toBe(3);
  });
  it('goes back to automatic', () => {
    saveCols(false, 7); saveCols(false, 0);
    expect(readCols(false)).toBe(0);
    expect(store.size).toBe(0);
  });
  it('ignores stored values that are not offered', () => {
    store.set('rbt-shell-char-cols', '99'); store.set('rbt-shell-char-cols-phone', 'x');
    expect(readCols(false)).toBe(0);
    expect(readCols(true)).toBe(0);
    expect(colChoices(true)).not.toContain(8);
  });
  it('survives unavailable storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } });
    expect(readCols(false)).toBe(0);
    expect(() => saveCols(false, 5)).not.toThrow();
  });
});
