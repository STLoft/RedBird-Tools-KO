import { describe, expect, it } from 'vitest';
import { importsIn, namesIn, pickOwner, tokensOf } from './blockOwner';
import { loose } from './looseName';

describe('loose names', () => {
  it('keeps Hangul, so Korean names can match', () => {
    expect(loose('🍷 캐릭터 소믈리에')).toBe('캐릭터소믈리에');
    expect(loose('📖 책으로 읽기 (Paperback)')).toContain(loose('📖 책으로 읽기'));
    expect(loose('⚡착착'.normalize('NFD'))).toBe('착착');
  });
  it('still works as before for English and Chinese', () => {
    expect(loose('Quick Reply-2')).toBe('quickreply2');
    expect(loose('柏宝箱（测试）')).toBe('柏宝箱测试');
  });
});

describe('owner of a settings block', () => {
  const tokens = tokensOf(['inline-drawer', 'fa-solid', 'map-settings', 'map-theme', 'mapOutput', 'map-settings', 'on', 'plain']);
  it('uses only names an extension made up itself', () => {
    expect(tokens).toEqual(['map-settings', 'map-theme', 'mapOutput']);
  });
  it('needs the whole name', () => {
    expect([...namesIn('x="old-map-settings" #map-theme{} map-settings-2', new Set(tokens))]).toEqual(['map-theme']);
    expect([...namesIn('old-map-settings map-settings', new Set(tokens))]).toEqual(['map-settings']);
  });
  it('picks the extension that defines it, not one that only mentions it', () => {
    expect(pickOwner(tokens, new Map([['other', new Set(['map-settings'])], ['map', new Set(tokens)]]))).toBe('map');
    expect(pickOwner(tokens, new Map([['other', new Set(['map-settings'])]]))).toBeNull();
    expect(pickOwner(['only-one'], new Map([['a', new Set(['only-one'])]]))).toBe('a');
  });
  it('gives up when two copies fit equally well', () => {
    expect(pickOwner(tokens, new Map([['a', new Set(tokens)], ['b', new Set(tokens)]]))).toBeNull();
    expect(pickOwner([], new Map())).toBeNull();
  });
  it('reads the files an entry script imports', () => {
    expect(importsIn(`import { a } from './templates.js'; import "./ui/panel.js"; import x from '../../../script.js'; await import('./late.js?v=3')`)).toEqual(['templates.js', 'ui/panel.js', 'late.js?v=3']);
  });
});
