import { describe, expect, it } from 'vitest';
import { navStep, type NavState } from './navStep';

const start: NavState = { y: 500, shape: 'a', run: 0, hidden: false };
const go = (s: NavState, ...ys: number[]) => ys.reduce((p, y) => navStep(p, y, 2000, 'a', 48), s);

describe('auto-hiding top bar', () => {
  it('hides when reading down and comes back after a small scroll up', () => {
    const down = go(start, 508, 516);
    expect(down.hidden).toBe(true);
    expect(go(down, 506).hidden).toBe(true);
    expect(go(down, 506, 490).hidden).toBe(false);
  });
  it('ignores tiny back-and-forth moves', () => {
    expect(go(start, 505, 500, 505, 500).hidden).toBe(false);
  });
  it('is always shown near the top', () => {
    expect(go({ ...start, hidden: true }, 40).hidden).toBe(false);
  });
  it('does not react when content loads or the reply grows', () => {
    const s = navStep(start, 900, 3000, 'b', 48);
    expect(s.hidden).toBe(false);
    expect(navStep({ ...start, hidden: true }, 300, 3000, 'b', 48).hidden).toBe(true);
  });
  it('ignores the rubber-band bounce at the bottom', () => {
    const end = go({ ...start, hidden: true }, 2000);
    expect(go(end, 2080, 2040, 2000).hidden).toBe(true);
  });
});
