/**
 * 开关组合（纯函数，可单测）：把一个预设里哪些提示词开着、哪些关着存成几份，随时换。
 * 按预设名分开存，条目用酒馆的 identifier 认，不看名字和先后。
 */
export type States = Record<string, boolean>;
export interface ToggleSet { id: string; name: string; states: States; at: string }
/** 预设名 → 它的组合，按加进来的先后 */
export type ToggleStore = Record<string, ToggleSet[]>;
/** 现在用着哪一份。rest：套用时组合里没有的条目当时开没开，之后玩家动了它们也算「已修改」 */
export interface ActiveSet { id: string; rest: States }

export const TOGGLE_FORMAT = 'redbird-toggle-sets';

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);
/** 名字可能是 __proto__ 这类：用 fromEntries 写，不直接赋值 */
const put = <T>(o: Record<string, T>, k: string, v: T): Record<string, T> => (has(o, k)
  ? Object.fromEntries(Object.entries(o).map(([x, y]) => [x, x === k ? v : y])) : Object.fromEntries([...Object.entries(o), [k, v]]));
const drop = <T>(o: Record<string, T>, k: string): Record<string, T> => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k));

const cleanStates = (v: unknown): States => (isObj(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, boolean] => typeof e[1] === 'boolean')) : {});

export const setsOf = (store: ToggleStore, preset: string): ToggleSet[] => (has(store, preset) ? store[preset] : []);

/** 读自己的文件。格式不对就报错：不能当成空的，不然下一次保存会把它盖掉 */
export function parseToggleStore(j: unknown): ToggleStore {
  if (!isObj(j) || j.format !== TOGGLE_FORMAT || j.version !== 1 || !isObj(j.presets)) throw new Error('bad toggle set file');
  return Object.fromEntries(Object.entries(j.presets).map(([preset, list]) => [preset, (Array.isArray(list) ? list : [])
    .filter((s) => isObj(s) && s.id && isObj(s.states))
    .map((s): ToggleSet => ({ id: String(s.id), name: String(s.name ?? ''), states: cleanStates(s.states), at: String(s.at ?? '') }))]));
}
export const packToggleStore = (store: ToggleStore) => ({ format: TOGGLE_FORMAT, version: 1, presets: store });

export const nameTaken = (list: ToggleSet[], name: string, except = ''): ToggleSet | undefined => list.find((s) => s.name === name && s.id !== except);

export const addSet = (store: ToggleStore, preset: string, set: ToggleSet): ToggleStore => put(store, preset, [...setsOf(store, preset), set]);
export const patchSet = (store: ToggleStore, preset: string, id: string, patch: Partial<Omit<ToggleSet, 'id'>>): ToggleStore =>
  (setsOf(store, preset).some((s) => s.id === id) ? put(store, preset, setsOf(store, preset).map((s) => (s.id === id ? { ...s, ...patch } : s))) : store);
export function removeSet(store: ToggleStore, preset: string, id: string): ToggleStore {
  const left = setsOf(store, preset).filter((s) => s.id !== id);
  return left.length ? put(store, preset, left) : drop(store, preset);
}

const sameStates = (a: States, b: States): boolean => {
  const k = Object.keys(a);
  return k.length === Object.keys(b).length && k.every((x) => has(b, x) && a[x] === b[x]);
};
const freeName = (list: ToggleSet[], name: string): string => {
  let out = name;
  for (let n = 2; nameTaken(list, out); n++) out = `${name} (${n})`;
  return out;
};
/** 加进去：内容一样的同名组合不再加，内容不一样的换个名字，不盖掉已有的 */
function merge(list: ToggleSet[], more: ToggleSet[]): ToggleSet[] {
  const out = [...list];
  for (const s of more) {
    const twin = out.some((x) => (x.name === s.name || (x.name.startsWith(`${s.name} (`) && /^ \(\d+\)$/.test(x.name.slice(s.name.length)))) && sameStates(x.states, s.states));
    if (!twin) out.push({ ...s, name: freeName(out, s.name) });
  }
  return out;
}

/** 预设改了名：组合跟过去 */
export function movePreset(store: ToggleStore, from: string, to: string): ToggleStore {
  if (from === to || !has(store, from)) return store;
  return put(drop(store, from), to, merge(setsOf(store, to), store[from]));
}

export interface ApplyPlan {
  /** 要改的条目 */
  changes: States;
  /** 组合里开着、预设里已经没有的条目 */
  missing: string[];
  /** 组合里没有的条目：保持现在这样 */
  rest: States;
}
/** now：现在能开关的条目；known：预设里有的全部条目（不能开关的也算） */
export function planApply(now: States, states: States, known: ReadonlySet<string>): ApplyPlan {
  return {
    changes: Object.fromEntries(Object.entries(now).filter(([id, on]) => has(states, id) && states[id] !== on).map(([id]) => [id, states[id]])),
    missing: Object.keys(states).filter((id) => states[id] && !known.has(id)),
    rest: Object.fromEntries(Object.entries(now).filter(([id]) => !has(states, id))),
  };
}
/** 套用以后有没有动过。预设里已经没有的条目、之后新加的条目不算 */
export const isModified = (now: States, states: States, rest: States = {}): boolean =>
  Object.entries(now).some(([id, on]) => (has(states, id) ? states[id] !== on : has(rest, id) && rest[id] !== on));

/** 换了预设以后，现在的开关正好是哪一份：原来那份优先；都对不上是 undefined */
export function matchSet(list: ToggleSet[], now: States, prefer = ''): ToggleSet | undefined {
  const fits = list.filter((s) => Object.keys(now).some((id) => has(s.states, id)) && !isModified(now, s.states));
  return fits.find((s) => s.id === prefer) ?? fits[0];
}

// —— 角色卡专用的组合 ——

/** 进卡时换上了哪张卡的哪一份：before / after 只记换过的条目，离卡时换回。active：进卡前用着的那份 */
export interface CardHold { avatar: string; preset: string; id: string; before: States; after: States; active: ActiveSet | null }

/** 离卡时要换回的：还是换上那样的才换回，玩家自己动过的不碰 */
export const releaseHold = (now: States, h: Pick<CardHold, 'before' | 'after'>): States =>
  Object.fromEntries(Object.entries(h.before).filter(([id, on]) => has(now, id) && now[id] === h.after[id] && now[id] !== on));

/** 在这张卡里覆盖了专用的那份：改动成了这份组合的一部分，离卡时也要换回。was：覆盖前应该是什么样 */
export function foldHold(h: CardHold, now: States, was: States): CardHold {
  const before = { ...h.before }, after = { ...h.after };
  for (const [id, on] of Object.entries(now)) {
    if (!has(was, id) || was[id] === on) continue;
    if (!has(before, id)) before[id] = was[id];
    if (before[id] === on) { delete before[id]; delete after[id]; } else after[id] = on;
  }
  return { ...h, before, after };
}

// —— 从 Custom Preset Manager 复制 ——

/** 它的格式：预设名 → 组合名 → { identifier: 开没开 }。文件里是 { version: 1, presets }；更早的版本在酒馆设置里，两边都有时以设置里的为准（和它自己一样） */
export type CpmPresets = Record<string, Record<string, States>>;
export function readCpm(file: unknown, legacy: unknown): CpmPresets {
  if (file !== null && (!isObj(file) || file.version !== 1 || !isObj(file.presets))) throw new Error('unknown Custom Preset Manager file');
  let out: CpmPresets = {};
  for (const src of [file === null ? {} : (file as { presets: Record<string, unknown> }).presets, isObj(legacy) ? legacy : {}]) {
    for (const [preset, group] of Object.entries(src)) {
      if (!isObj(group)) continue;
      let sets: Record<string, States> = has(out, preset) ? out[preset] : {};
      for (const [name, v] of Object.entries(group)) { const states = cleanStates(v); if (Object.keys(states).length) sets = put(sets, name, states); }
      if (Object.keys(sets).length) out = put(out, preset, sets);
    }
  }
  return out;
}

/** 把 presets 里这些预设的组合复制进来。它的 default 换成 defaultName，排在最前面 */
export function importCpm(store: ToggleStore, cpm: CpmPresets, presets: string[], defaultName: string, newId: () => string, at: string): { store: ToggleStore; added: number; same: number } {
  let out = store, added = 0, same = 0;
  for (const preset of presets) {
    if (!has(cpm, preset)) continue;
    const names = Object.keys(cpm[preset]).sort((a, b) => Number(b === 'default') - Number(a === 'default') || a.localeCompare(b));
    const before = setsOf(out, preset);
    const after = merge(before, names.map((n) => ({ id: newId(), name: n === 'default' ? defaultName : n, states: { ...cpm[preset][n] }, at })));
    const n = after.length - before.length;
    added += n; same += names.length - n;
    if (n) out = put(out, preset, after);
  }
  return { store: out, added, same };
}
