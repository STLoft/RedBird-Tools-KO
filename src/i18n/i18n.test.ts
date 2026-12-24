import { afterEach, describe, expect, it, vi } from 'vitest';
import en from './en.json';
import ko from './ko.json';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

async function language(locale: string, choice?: string) {
  vi.resetModules();
  const storage = new Map(choice ? [['rbt_lang', choice]] : []);
  const classes = new Set<string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal('SillyTavern', { getContext: () => ({ getCurrentLocale: () => locale }) });
  vi.stubGlobal('document', { documentElement: { classList: {
    toggle: (name: string, on: boolean) => on ? classes.add(name) : classes.delete(name),
  } } });
  return { ...(await import('./i18n')), storage, classes };
}

describe('Korean translation integrity', () => {
  const dict = ko as Record<string, string>;
  const variables = (s: string) => [...new Set([...s.matchAll(/\{(\w+)(?:\||\})/g)].map(m => m[1]))].sort();
  it('covers every upstream English key without empty strings or untranslated Chinese', () => {
    for (const [key, text] of Object.entries(en)) {
      expect(dict[key], key).toBeTruthy();
      expect(dict[key], key).not.toMatch(/[\u4e00-\u9fff]/);
      expect(variables(dict[key]), text).toEqual(variables(text));
    }
  });
  it('keeps SillyTavern macros literal', () => {
    const key = Object.keys(en).find(k => en[k as keyof typeof en].includes('Only {{user}} and {{char}}'))!;
    expect(dict[key]).toContain('{{user}}');
    expect(dict[key]).toContain('{{char}}');
  });
});

describe('language selection and rendering', () => {
  it.each(['ko', 'ko-KR', 'KO-kr'])('detects Korean locale %s', async locale => {
    const l = await language(locale);
    expect(l.uiLang()).toBe('ko');
    expect(l.t('红鸟工具箱')).toBe('RedBird 도구상자');
    expect(l.classes.has('rbt-ko')).toBe(true);
    expect(l.classes.has('rbt-en')).toBe(false);
  });
  it.each([['zh-CN', 'zh'], ['en-US', 'en'], ['ja-JP', 'en']])('preserves %s behavior', async (locale, expected) => {
    expect((await language(locale)).uiLang()).toBe(expected);
  });
  it('honors an explicit language over the SillyTavern locale', async () => {
    const l = await language('ko-KR', 'en');
    expect(l.uiLang()).toBe('en');
    expect(l.t('红鸟工具箱')).toBe('RedBird Toolbox');
  });
  it('persists Korean and clears the choice for automatic detection', async () => {
    const l = await language('en-US');
    l.setLangChoice('ko');
    expect(l.langChoice()).toBe('ko');
    l.setLangChoice('auto');
    expect(l.storage.has('rbt_lang')).toBe(false);
  });
  it('interpolates user names as values without translating them', async () => {
    const l = await language('ko-KR');
    expect(l.t('「{name}」', { name: 'World Info 世界书' })).toBe('‘World Info 世界书’');
    expect(l.t('설정 {n}', { n: 3 })).toBe('설정 3');
    expect(l.labelText('原文 user content')).toBe('原文 user content');
  });
  it('preserves plural substitution and the source fallback for new keys', async () => {
    const l = await language('ko-KR');
    expect(l.t('missing@@context')).toBe('missing');
    expect(l.t('{n|하나|여럿}', { n: 1 })).toBe('하나');
    expect(l.t('{n|하나|여럿}', { n: 2 })).toBe('여럿');
  });
});
