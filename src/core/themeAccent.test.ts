import { describe, expect, it } from 'vitest';
// @ts-expect-error 构建脚本，没有类型
import { onAccent } from '../../scripts/font-scale.mjs';
import { pickThemeAccent } from './themeAccent';

const lum = (c: number[]) => {
  const f = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const contrast = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const pick = (q: number[] | null, t: number[] | null, p: number[] | null) => pickThemeAccent(q, t, p, contrast);

describe('theme accent colour', () => {
  it('uses the quote colour, with white text on dark colours and dark text on light ones', () => {
    expect(pick([37, 41, 45, 1], [0, 0, 0, 1], [255, 255, 255, 1])).toEqual({ accent: 'rgb(37, 41, 45)', ink: 'rgb(37, 41, 45)', on: '#fff' });
    expect(pick([255, 200, 215, 1], [240, 240, 240, 1], [30, 30, 34, 1])).toEqual({ accent: 'rgb(255, 200, 215)', ink: 'rgb(255, 200, 215)', on: '#1d1d1f' });
  });
  it('flattens a see-through colour onto the panel', () => {
    expect(pick([0, 0, 0, 0.5], [0, 0, 0, 1], [255, 255, 255, 1])?.accent).toBe('rgb(128, 128, 128)');
  });
  it('falls back to the text colour when the quote colour would vanish into the panel', () => {
    expect(pick([250, 250, 250, 1], [40, 40, 40, 1], [255, 255, 255, 1])?.accent).toBe('rgb(40, 40, 40)');
    expect(pick(null, null, [255, 255, 255, 1])).toBeNull();
  });
  it('darkens a pale colour when it is used for links on a light panel', () => {
    const r = pick([255, 190, 210, 1], [37, 41, 45, 1], [255, 255, 255, 1]);
    expect(r?.accent).toBe('rgb(255, 190, 210)');
    expect(contrast(r!.ink.match(/\d+/g)!.map(Number), [255, 255, 255])).toBeGreaterThanOrEqual(4.5);
    expect(onAccent('var(--rbd-accent, #0a84ff)', [])).toBe('var(--rbd-accent-ink, var(--rbd-accent, #0a84ff))');
    expect(onAccent('var(--accent-ink)', [])).toBe('var(--accent-ink)');
  });
  it('only swaps white text that sits on the accent colour', () => {
    expect(onAccent('#fff', ['var(--rbd-accent, #0a84ff)'])).toBe('var(--rbd-on-accent, #fff)');
    expect(onAccent('#fff', ['color-mix(in srgb, var(--accent) 86%, #fff)'])).toBe('var(--rbd-on-accent, #fff)');
    expect(onAccent('#fff', ['var(--accent-soft)'])).toBe('#fff');
    expect(onAccent('#fff', ['#d33'])).toBe('#fff');
  });
});
