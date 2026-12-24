import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error 构建脚本，没有类型
import { scaleFont, scaleSpace } from '../../scripts/font-scale.mjs';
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
  it('stays between 75% and 125% in steps of 5', () => {
    expect([clampFs(10), clampFs(500), clampFs(112), clampFs(NaN)]).toEqual([75, 125, 110, 100]);
  });
  it('applies and remembers a size, and leaves nothing behind at 100%', () => {
    expect(saveFs(110)).toBe(110);
    expect(css.get('--rbt-fs')).toBe('1.1');
    expect(css.has('--rbt-sp')).toBe(false);
    expect(readFs()).toBe(110);
    saveFs(80);
    expect(css.get('--rbt-sp')).toBe('0.8');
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
  it('keeps a floor for 16px inputs that only iOS sets', () => {
    expect(scaleFont('16px', '.rbt-search input')).toBe('max(var(--rbt-in-min, 0px), calc(16px * var(--rbt-fs, 1)))');
  });
  it('scales spacing and control heights', () => {
    expect(scaleSpace('padding', '0 10px', '.rbt-search')).toBe('0 calc(10px * var(--rbt-sp, 1))');
    expect(scaleSpace('margin', '-8px 0 2px', '.rbt-home-note')).toBe('calc(-8px * var(--rbt-sp, 1)) 0 2px');
    expect(scaleSpace('height', '38px', '.rbt-search input')).toBe('max(24px, calc(38px * var(--rbt-sp, 1)))');
    expect(scaleSpace('width', '40px', '.rbt-icon-btn', true)).toContain('--rbt-sp');
  });
  it('leaves switches, layout sizes, SillyTavern elements and the size buttons alone', () => {
    expect(scaleSpace('height', '20px', '.rbt-switch')).toBe('20px');
    expect(scaleSpace('width', '40px', '.rbt-col')).toBe('40px');
    expect(scaleSpace('height', '300px', '.rbt-box')).toBe('300px');
    expect(scaleSpace('padding', '8px', 'body.rbt-shell #right-nav-panel .tag')).toBe('8px');
    expect(scaleSpace('height', '34px', '.rbt-fs.rbt-fs button')).toBe('34px');
    expect(scaleSpace('padding', 'calc(1px + 8px)', '.rbt-a')).toBe('calc(1px + 8px)');
  });
});
