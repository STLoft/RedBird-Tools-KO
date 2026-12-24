import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error 构建脚本，没有类型
import { scaleFont } from '../../scripts/font-scale.mjs';
import { clampFs, readFs, saveFs } from './fontSize';

const store = new Map<string, string>();
const css = new Map<string, string>();
beforeEach(() => {
  store.clear(); css.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  });
  vi.stubGlobal('document', { documentElement: { style: {
    setProperty: (k: string, v: string) => { css.set(k, v); },
    removeProperty: (k: string) => { css.delete(k); },
  } } });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('RedBird text size', () => {
  it('is 100% by default and for unreadable values', () => {
    expect(readFs()).toBe(100);
    store.set('rbt-ui-font-size', 'big');
    expect(readFs()).toBe(100);
  });
  it('stays between 85% and 125% in steps of 5', () => {
    expect([clampFs(10), clampFs(500), clampFs(112), clampFs(NaN)]).toEqual([85, 125, 110, 100]);
  });
  it('applies and remembers a size, and leaves nothing behind at 100%', () => {
    expect(saveFs(110)).toBe(110);
    expect(css.get('--rbt-fs')).toBe('1.1');
    expect(readFs()).toBe(110);
    saveFs(100);
    expect(css.size + store.size).toBe(0);
  });
});

describe('build-time scaling', () => {
  it('scales RedBird interface text', () => {
    expect(scaleFont('13px', '.rbt-gbtn')).toBe('calc(13px * var(--rbt-fs, 1))');
  });
  it('leaves the chat, the input bar and relative sizes alone', () => {
    expect(scaleFont('15px', 'body.rbt-shell #chat .mes .rbt-btn')).toBe('15px');
    expect(scaleFont('18px', 'body.rbt-shell #send_form > div')).toBe('18px');
    expect(scaleFont('0.9em', '.rbt-gbtn')).toBe('0.9em');
    expect(scaleFont('inherit', '.rbt-gbtn')).toBe('inherit');
  });
  it('never makes 16px inputs smaller', () => {
    expect(scaleFont('16px', '.rbt-search input')).toBe('max(16px, calc(16px * var(--rbt-fs, 1)))');
  });
});
