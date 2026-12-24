import { describe, expect, it } from 'vitest';
import { clampJump } from './jumpOpacity';

describe('jump button opacity', () => {
  it('keeps the value between 20 and 100 in steps of 10', () => {
    expect(clampJump(100)).toBe(100);
    expect(clampJump(54)).toBe(50);
    expect(clampJump(10)).toBe(20);
    expect(clampJump(300)).toBe(100);
  });
  it('falls back to 100 for broken values', () => {
    expect(clampJump(NaN)).toBe(100);
    expect(clampJump(0)).toBe(100);
  });
});
