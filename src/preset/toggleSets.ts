/**
 * 开关组合和酒馆之间的一层（规则在 core/toggleSets.ts）。
 * 组合存在自己的文件里（data/<用户>/user/files/redbird-toggle-sets.json），不进酒馆设置，也不写进预设文件：
 * 一份组合有几百条，放进设置里每次保存都要带上。「现在用着哪一份」很小，记在工具箱设置里。
 * 每次改之前先读回文件：另一个页面存的不会被盖掉。读不出来就不写。
 */
import { signal } from '@preact/signals';
import { addSet, foldHold, importCpm, isModified, matchSet, movePreset, packToggleStore, parseToggleStore, patchSet, planApply, readCpm, releaseHold, removeSet, setsOf, type ActiveSet, type CpmPresets, type States, type ToggleSet, type ToggleStore } from '../core/toggleSets';
import { t } from '../i18n/i18n';
import { ctx, loaded, saveSettings, settings, toast, type Any } from '../st/st';
import { currentPresetName } from '../tools/cards/cards';
import { toBase64Utf8 } from '../tools/diag';
import { bump, canToggle, changed, order, promptOf, ready } from './bridge';

const FILE = 'redbird-toggle-sets.json';
/** Custom Preset Manager 的文件和设置：只读 */
const CPM_FILE = 'SillyTavern-CustomPreset-toggle-presets.json';
const CPM_KEY = 'SillyTavern-CustomPreset';

/** null = 还没读到 */
export const toggleStore = signal<ToggleStore | null>(null);
/** 正在写文件：按钮先不能点 */
export const toggleBusy = signal(false);

const deadline = (): AbortSignal | undefined => (typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(15000) : undefined);
async function readJson(file: string): Promise<unknown> {
  const res = await fetch(`/user/files/${file}?t=${Date.now()}`, { cache: 'no-store', signal: deadline() });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
async function readStore(): Promise<ToggleStore> {
  const j = await readJson(FILE);
  return j === null ? {} : parseToggleStore(j);
}

const failed = (e: unknown) => {
  console.error('[RedBird] toggle sets', e);
  toast('error', t('没能读取或保存开关组合，什么都没改。请再试一次。（{msg}）', { msg: (e as Error)?.message ?? String(e) }), t('开关组合'));
};

let loading: Promise<void> | null = null;
export function loadToggleSets(): Promise<void> {
  if (toggleStore.peek()) return Promise.resolve();
  loading ??= readStore().then((s) => { toggleStore.value ??= s; adopt(); }, failed).finally(() => { loading = null; });
  return loading;
}

let queue: Promise<unknown> = Promise.resolve();
/** 改组合：读回最新的 → 改 → 写。写成功了界面才变 */
function edit(fn: (s: ToggleStore) => ToggleStore): Promise<boolean> {
  const run = queue.then(async () => {
    toggleBusy.value = true;
    try {
      const was = await readStore();
      const next = fn(was);
      if (next !== was) {
        const res = await fetch('/api/files/upload', { method: 'POST', headers: ctx().getRequestHeaders(), signal: deadline(), body: JSON.stringify({ name: FILE, data: toBase64Utf8(JSON.stringify(packToggleStore(next))) }) });
        if (!res.ok) throw new Error(String(res.status));
      }
      toggleStore.value = next;
      return true;
    } catch (e) { failed(e); return false; } finally { toggleBusy.value = false; }
  });
  queue = run;
  return run;
}

const newId = (): string => `set-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const stamp = (): string => new Date().toISOString();

// —— 现在的开关 ——

/** 现在能开关的条目各自开没开 */
function current(): States {
  return Object.fromEntries(order().flatMap((e): [string, boolean][] => { const p = promptOf(e.identifier); return p && canToggle(p) ? [[e.identifier, !!e.enabled]] : []; }));
}
/** 只改开关，顺序表里没有的不加进去 */
function write(states: States): void {
  for (const e of order()) if (Object.prototype.hasOwnProperty.call(states, e.identifier)) e.enabled = states[e.identifier];
  changed();
}

const actives = (): Record<string, ActiveSet> => {
  const s = settings();
  if (!s.toggleActive || typeof s.toggleActive !== 'object') s.toggleActive = {};
  return s.toggleActive;
};
const activeRec = (preset: string): ActiveSet | undefined => (Object.prototype.hasOwnProperty.call(actives(), preset) ? actives()[preset] : undefined);
function setActive(preset: string, a: ActiveSet | null): void {
  if (JSON.stringify(activeRec(preset) ?? null) === JSON.stringify(a)) return;
  if (a) actives()[preset] = a; else delete actives()[preset];
  saveSettings();
  bump();
}

/** 正在用的预设现在用着哪一份组合，动过没有 */
export function activeSet(preset: string): { set: ToggleSet; modified: boolean } | null {
  const a = activeRec(preset);
  const set = a && setsOf(toggleStore.value ?? {}, preset).find((s) => s.id === a.id);
  return set ? { set, modified: isModified(current(), set.states, a.rest) } : null;
}

const usable = (preset: string): boolean => ready() && currentPresetName() === preset;

/** 按现在的开关认一份；prefer：原来那份 */
function rematch(preset: string): void {
  const now = current();
  const m = matchSet(setsOf(toggleStore.peek() ?? {}, preset), now, activeRec(preset)?.id);
  setActive(preset, m ? { id: m.id, rest: planApply(now, m.states, new Set()).rest } : null);
}
/** 还没有选过的：正好和哪一份一样就算那一份 */
function adopt(): void {
  const preset = ready() ? currentPresetName() : '';
  if (preset && !activeSet(preset)) rematch(preset);
}

/** 全局用着哪一份的名字：正在聊的卡换上了专用的，就是进卡前那份 */
export function activeName(preset: string): string {
  const h = settings().toggleHold;
  const a = h?.preset === preset ? h.active : activeRec(preset);
  return setsOf(toggleStore.value ?? {}, preset).find((s) => s.id === a?.id)?.name ?? '';
}

// —— 角色卡专用（规则见 tools/env/cardToggles.ts）——

const planNow = (states: States) => planApply(current(), states, new Set(order().filter((e) => promptOf(e.identifier)).map((e) => e.identifier)));
let flushPreset: () => Promise<void> = async () => {};
let settled: () => void = () => {};
/** 换完预设、认好组合以后叫一声 */
export function onPresetSettled(fn: () => void): void { settled = fn; }

/**
 * 换上这张卡专用的那份（id），先把上一张卡换上的换回。avatar = null 或没有 id：只换回。
 * 已经是这样了就不动：在卡里自己改的开关、点「还原」重新读的预设都不会被盖掉。返回换上的（没换是 null）
 */
export async function holdSet(avatar: string | null, id: string | undefined, still: () => boolean): Promise<{ name: string; missing: number } | null> {
  const s = settings();
  if (!s.toggleHold && !id) return null;
  await flushPreset();
  if (id && !toggleStore.peek()) await loadToggleSets();
  if (!still() || !ready()) return null;
  const preset = currentPresetName();
  const h = s.toggleHold;
  if (h && h.preset === preset && h.avatar === avatar && h.id === id) return null;
  if (h) {
    // 预设已经换掉的话，开关是新预设自己的，不用换回
    if (h.preset === preset) {
      const back = releaseHold(current(), h);
      if (Object.keys(back).length) write(back);
      setActive(preset, h.active);
    }
    delete s.toggleHold;
    saveSettings();
  }
  const set = avatar && id ? setsOf(toggleStore.peek() ?? {}, preset).find((x) => x.id === id) : undefined;
  if (!set || !avatar) return null;
  const before = current();
  const plan = planNow(set.states);
  s.toggleHold = { avatar, preset, id: set.id, before: Object.fromEntries(Object.keys(plan.changes).map((x) => [x, before[x]])), after: plan.changes, active: activeRec(preset) ?? null };
  if (Object.keys(plan.changes).length) write(plan.changes);
  setActive(preset, { id: set.id, rest: plan.rest });
  saveSettings();
  return { name: set.name, missing: plan.missing.length };
}

// —— 操作 ——

export function applySet(preset: string, set: ToggleSet): void {
  if (!usable(preset)) return;
  const before = current(), was = activeRec(preset) ?? null;
  const plan = planNow(set.states);
  const st = settings(), held = st.toggleHold;
  // 在卡里自己换了别的组合：算自己改的，离卡时不换回
  if (held && held.preset === preset && held.id !== set.id) st.toggleHold = { ...held, before: {}, after: {} };
  const n = Object.keys(plan.changes).length, fresh = Object.keys(plan.rest).length;
  if (n) write(plan.changes);
  setActive(preset, { id: set.id, rest: plan.rest });
  const notes = [
    n ? t('已套用「{name}」，改了 {n} 条的开关。', { name: set.name, n }) : t('已套用「{name}」，开关本来就一样。', { name: set.name }),
    plan.missing.length ? t('有 {n} 条在预设里已经找不到，跳过了。', { n: plan.missing.length }) : '',
    fresh ? t('有 {n} 条不在这个组合里，保持原样。', { n: fresh }) : '',
    n ? t('点这里撤销。') : '',
  ].filter(Boolean).join(' ');
  let undone = false;
  toast(plan.missing.length ? 'warning' : 'success', notes, t('开关组合'), !n ? {} : {
    timeOut: 10000,
    onclick: () => {
      if (undone) return;
      undone = true;
      if (!usable(preset)) { toast('info', t('已经换了预设，没有撤销。'), t('开关组合')); return; }
      write(Object.fromEntries(Object.keys(plan.changes).map((id) => [id, before[id]])));
      if (held && settings().toggleHold?.avatar === held.avatar) settings().toggleHold = held;
      setActive(preset, was);
    },
  });
}

export async function createSet(preset: string, name: string): Promise<void> {
  if (!usable(preset)) return;
  const set: ToggleSet = { id: newId(), name, states: current(), at: stamp() };
  if (!(await edit((s) => addSet(s, preset, set)))) return;
  setActive(preset, { id: set.id, rest: {} });
  toast('success', t('已存成组合「{name}」。', { name }), t('开关组合'));
}
export async function overwriteSet(preset: string, set: ToggleSet): Promise<void> {
  if (!usable(preset)) return;
  const states = current();
  const was = { ...activeRec(preset)?.rest, ...set.states };
  if (!(await edit((s) => patchSet(s, preset, set.id, { states, at: stamp() })))) return;
  const h = settings().toggleHold;
  if (h && h.preset === preset && h.id === set.id) settings().toggleHold = foldHold(h, states, was);
  setActive(preset, { id: set.id, rest: {} });
  toast('success', t('已用现在的开关覆盖组合「{name}」。', { name: set.name }), t('开关组合'));
}
export const renameSet = (preset: string, set: ToggleSet, name: string): Promise<boolean> => edit((s) => patchSet(s, preset, set.id, { name }));
export async function deleteSet(preset: string, set: ToggleSet): Promise<void> {
  if (!(await edit((s) => removeSet(s, preset, set.id)))) return;
  if (activeRec(preset)?.id === set.id) setActive(preset, null);
  toast('success', t('已删除组合「{name}」。', { name: set.name }), t('开关组合'));
}

/** 读 Custom Preset Manager 存的组合：扩展关着、卸载了也读得到。只留现在还有的预设 */
export async function findCpm(): Promise<{ data: CpmPresets; presets: string[]; orphans: number } | null> {
  try {
    const data = readCpm(await readJson(CPM_FILE), (ctx().extensionSettings?.[CPM_KEY] as Any)?.togglePresets);
    const names = new Set(Object.keys(loaded.openai?.openai_setting_names ?? {}));
    const all = Object.keys(data);
    const presets = all.filter((x) => names.has(x));
    return { data, presets, orphans: all.length - presets.length };
  } catch (e) { failed(e); return null; }
}
export async function copyCpm(data: CpmPresets, presets: string[]): Promise<boolean> {
  let added = 0, same = 0;
  if (!(await edit((s) => { const r = importCpm(s, data, presets, t('基本@@开关组合'), newId, stamp()); ({ added, same } = r); return r.store; }))) return false;
  adopt();
  toast('success', [t('已复制 {n} 个组合。', { n: added }), same ? t('{n} 个已经有了，没有重复加。', { n: same }) : ''].filter(Boolean).join(' '), t('开关组合'));
  return true;
}

// —— 跟着预设走 ——

let installed = false;
export function installToggleSets(): void {
  if (installed) return;
  installed = true;
  const c = ctx();
  const e = c.eventTypes ?? c.event_types ?? {};
  const look = () => JSON.stringify([currentPresetName(), ready() ? current() : null]);
  let before: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const settle = async () => {
    const same = before === look();
    before = null;
    // 重新选了同一个预设、开关也没变（比如在酒馆面板里点了「更新预设」）：不动
    if (same || !ready()) return;
    const preset = currentPresetName();
    if (!toggleStore.peek()) { if (!activeRec(preset)) return; await loadToggleSets(); }
    if (toggleStore.peek() && usable(preset)) rematch(preset);
  };
  // 换预设会把开关换成文件里存的样子：重新认一次，不把它当成玩家改的
  if (e.OAI_PRESET_CHANGED_BEFORE) c.eventSource?.on?.(e.OAI_PRESET_CHANGED_BEFORE, () => { before ??= look(); });
  if (e.OAI_PRESET_CHANGED_AFTER) c.eventSource?.on?.(e.OAI_PRESET_CHANGED_AFTER, () => { clearTimeout(timer); timer = setTimeout(() => { timer = undefined; void settle().then(() => settled()); }, 150); });
  flushPreset = async () => { if (timer === undefined) return; clearTimeout(timer); timer = undefined; await settle(); };
  if (e.PRESET_RENAMED) c.eventSource?.on?.(e.PRESET_RENAMED, async (x: { apiId?: string; oldName?: string; newName?: string }) => {
    if (x?.apiId !== 'openai' || !x.oldName || !x.newName) return;
    const { oldName, newName } = x as { oldName: string; newName: string };
    clearTimeout(timer); timer = undefined; before = null;
    const h = settings().toggleHold;
    if (h?.preset === oldName) { h.preset = newName; saveSettings(); }
    const was = activeRec(oldName);
    if (was) { setActive(newName, was); setActive(oldName, null); }
    // 一份组合都没有的预设不用写文件
    await loadToggleSets();
    if (toggleStore.peek() && setsOf(toggleStore.peek()!, oldName).length) await edit((s) => movePreset(s, oldName, newName));
  });
}
