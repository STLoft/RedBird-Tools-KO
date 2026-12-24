import { describe, expect, it } from 'vitest';
import { addToFile, canCopy, copyOf, dropFromFile, insertOrder, orderFor, type PromptFile } from './promptCopy';

const on = (identifier: string, enabled = true) => ({ identifier, enabled });
const file = (): PromptFile & { temperature: number } => ({
  temperature: 0.7,
  prompts: [{ identifier: 'main', system_prompt: true, content: 'm' }, { identifier: 'a', name: 'A', content: 'a' }, { identifier: 'b', name: 'B', content: 'b' }, { identifier: 'c', content: 'c' }],
  prompt_order: [{ character_id: 100000, order: [on('main')] }, { character_id: 100001, order: [on('main'), on('a', false), on('c'), on('b'), on('gone')] }],
  extensions: { regex_scripts: [1], baibaiToolkit: { presetPromptGroups: { groups: [{ id: 'g', name: 'G' }], prompts: { a: { groupId: 'g' }, b: { groupId: 'g' } } } } },
});
const src = { identifier: 'main', name: 'Main Prompt', role: 'user', content: 'x', system_prompt: true, injection_position: 1, injection_depth: 2, injection_trigger: ['normal'] };

describe('copy prompts to another preset', () => {
  it('copies everything but the identity, and never automatic entries', () => {
    const p = copyOf(src, 'n1');
    expect(p).toEqual({ ...src, identifier: 'n1', system_prompt: false, marker: false });
    expect(p.injection_trigger).not.toBe(src.injection_trigger);
    expect(canCopy({ identifier: 'chatHistory', marker: true })).toBe(false);
  });
  it('inserts after the entry shown before it and leaves the others alone', () => {
    const raw = file().prompt_order![1].order;
    // 面板里 a、b 同组画在一起，文件里中间隔着 c
    const r = insertOrder(raw, ['n0', 'main', 'a', 'n1', 'n2', 'b', 'c', 'n3'], new Set(['n0', 'n1', 'n2', 'n3']));
    expect(r.map((e) => e.identifier)).toEqual(['n0', 'main', 'a', 'n1', 'n2', 'c', 'n3', 'b', 'gone']);
    expect(r.filter((e) => /^n\d/.test(e.identifier)).every((e) => !e.enabled)).toBe(true);
    expect(r.filter((e) => !/^n\d/.test(e.identifier))).toEqual(raw);
  });
  it('adds to the file and undoes exactly', () => {
    const f = file();
    const plan = { copies: [copyOf(src, 'n1'), copyOf(src, 'n2')], want: ['main', 'a', 'n1', 'b', 'c', 'n2'], groupOf: { n1: 'g', n2: 'missing' } };
    const r = addToFile(f, 100001, plan)!;
    expect(f).toEqual(file());
    expect(r.prompts!.length).toBe(6);
    expect(r.prompt_order![0]).toEqual(f.prompt_order![0]);
    expect(r.prompt_order![1].order.map((e) => e.identifier)).toEqual(['main', 'a', 'n1', 'c', 'n2', 'b', 'gone']);
    expect(r.extensions).toMatchObject({ regex_scripts: [1], baibaiToolkit: { presetPromptGroups: { prompts: { a: { groupId: 'g' }, b: { groupId: 'g' }, n1: { groupId: 'g' } } } } });
    expect(JSON.stringify(r.extensions)).not.toContain('n2');
    expect(dropFromFile(r, ['n1', 'n2'])).toEqual(file());
    expect(dropFromFile(file(), ['n1'])).toBeNull();
  });
  it('refuses a preset without its own order', () => {
    const f = { ...file(), prompt_order: [{ character_id: 100000, order: [on('main')] }] };
    expect(orderFor(f, 100001)).toBeNull();
    expect(addToFile(f, 100001, { copies: [], want: [], groupOf: {} })).toBeNull();
  });
});
