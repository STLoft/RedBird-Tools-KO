import { describe, expect, it } from 'vitest';
import { addSet, foldHold, importCpm, isModified, matchSet, movePreset, packToggleStore, parseToggleStore, patchSet, planApply, readCpm, releaseHold, removeSet, setsOf, type ToggleSet, type ToggleStore } from './toggleSets';

const set = (id: string, name: string, states: Record<string, boolean>): ToggleSet => ({ id, name, states, at: 'T' });
let n = 0;
const newId = () => `n${++n}`;

describe('toggle sets: storage', () => {
  it('keeps each preset separate', () => {
    let s: ToggleStore = {};
    s = addSet(s, 'A', set('1', '전투', { a: true }));
    s = addSet(s, 'B', set('2', '전투', { a: false }));
    s = patchSet(s, 'A', '1', { name: '일상' });
    expect(setsOf(s, 'A').map((x) => x.name)).toEqual(['일상']);
    expect(setsOf(s, 'B')[0]).toEqual(set('2', '전투', { a: false }));
    expect(patchSet(s, 'B', '1', { name: 'x' })).toBe(s);
    s = removeSet(s, 'A', '1');
    expect(Object.keys(s)).toEqual(['B']);
  });
  it('round-trips, including awkward preset names, and rejects a damaged file', () => {
    const s = addSet(addSet({}, '__proto__', set('1', 'x', { a: true })), 'constructor', set('2', 'y', { a: false }));
    const back = parseToggleStore(JSON.parse(JSON.stringify(packToggleStore(s))));
    expect(setsOf(back, '__proto__')[0].name).toBe('x');
    expect(setsOf(back, 'constructor')[0].name).toBe('y');
    expect(setsOf({}, 'constructor')).toEqual([]);
    for (const bad of [null, {}, [], { format: 'redbird-toggle-sets', version: 2, presets: {} }]) expect(() => parseToggleStore(bad)).toThrow();
  });
  it('follows a renamed preset without replacing sets already there', () => {
    const s: ToggleStore = { old: [set('1', '전투', { a: true })], new: [set('2', '전투', { a: false })] };
    const m = movePreset(s, 'old', 'new');
    expect(m.old).toBeUndefined();
    expect(m.new.map((x) => [x.id, x.name])).toEqual([['2', '전투'], ['1', '전투 (2)']]);
    expect(movePreset(s, 'none', 'x')).toBe(s);
  });
});

describe('toggle sets: applying', () => {
  it('changes only listed prompts, leaves new ones alone and reports deleted ones', () => {
    const p = planApply({ a: true, b: false, fresh: true }, { a: false, b: false, gone: true, goneOff: false, fixed: true }, new Set(['a', 'b', 'fresh', 'fixed']));
    expect(p).toEqual({ changes: { a: false }, missing: ['gone'], rest: { fresh: true } });
  });
  it('notices manual changes, also to prompts the set does not cover', () => {
    const states = { a: true, gone: true };
    expect(isModified({ a: true, fresh: true }, states, { fresh: true })).toBe(false);
    expect(isModified({ a: false, fresh: true }, states, { fresh: true })).toBe(true);
    expect(isModified({ a: true, fresh: false }, states, { fresh: true })).toBe(true);
    expect(isModified({ a: true, addedLater: true }, states, {})).toBe(false);
  });
  it('finds the matching set, preferring the current one', () => {
    const list = [set('1', 'x', { a: true }), set('2', 'y', { a: true }), set('3', 'z', { other: true })];
    expect(matchSet(list, { a: true })?.id).toBe('1');
    expect(matchSet(list, { a: true }, '2')?.id).toBe('2');
    expect(matchSet(list, { a: false })).toBeUndefined();
  });
});

describe('toggle sets: copying from Custom Preset Manager', () => {
  const file = { version: 1, presets: { A: { 전투: { a: true }, default: { a: false } }, B: { default: { b: true } } } };
  it('merges the older settings copy the way it does, without touching the source', () => {
    const before = JSON.stringify(file);
    const cpm = readCpm(file, { A: { 전투: { a: false } }, C: { x: { c: true, bad: 'no' } } });
    expect(cpm.A).toEqual({ 전투: { a: false }, default: { a: false } });
    expect(cpm.C).toEqual({ x: { c: true } });
    expect(JSON.stringify(file)).toBe(before);
    expect(readCpm(null, undefined)).toEqual({});
    expect(() => readCpm({ version: 9, presets: {} }, undefined)).toThrow();
  });
  it('copies only the chosen presets, never overwrites, and is safe to repeat', () => {
    const cpm = readCpm(file, undefined);
    const mine: ToggleStore = { A: [set('m', '전투', { a: false })] };
    const one = importCpm(mine, cpm, ['A', 'missing'], '기본', newId, 'T');
    expect(one.store.A.map((x) => [x.name, x.states])).toEqual([['전투', { a: false }], ['기본', { a: false }], ['전투 (2)', { a: true }]]);
    expect(one.store.B).toBeUndefined();
    expect([one.added, one.same]).toEqual([2, 0]);
    const again = importCpm(one.store, cpm, ['A'], '기본', newId, 'T');
    expect([again.added, again.same]).toEqual([0, 2]);
    expect(again.store).toBe(one.store);
    one.store.A[1].states.a = true;
    expect(cpm.A.default.a).toBe(false);
  });
});

describe('角色卡专用的组合', () => {
  const hold = { avatar: 'a.png', preset: 'P', id: 's1', before: { a: true, b: false }, after: { a: false, b: true }, active: null };
  it('离卡只换回没被动过的，预设里没有了的不管', () => {
    expect(releaseHold({ a: false, b: true, c: true }, hold)).toEqual({ a: true, b: false });
    expect(releaseHold({ a: true, b: true }, hold)).toEqual({ b: false });
    expect(releaseHold({ b: true }, hold)).toEqual({ b: false });
  });
  it('在卡里改了再覆盖组合：离卡时也换回进卡前的样子', () => {
    const was = { a: false, b: true, c: true };
    const now = { a: true, b: true, c: false, d: true };
    const h = foldHold(hold, now, was);
    expect({ ...now, ...releaseHold(now, h) }).toEqual({ a: true, b: false, c: true, d: true });
  });
});
