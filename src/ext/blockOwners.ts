/**
 * 标题和扩展名对不上的设置块：到开着的扩展的文件里找它的 id 和 class（规则在 core/blockOwner.ts，韩文版新增）。
 * 打开扩展列表、而且真的有认不出的块时才找。文件浏览器都载入过，多半直接从缓存里拿；同一块只找一次。
 */
import { signal } from '@preact/signals';
import { importsIn, namesIn, pickOwner, tokensOf } from '../core/blockOwner';
import { loaded } from '../st/st';

const owners = new WeakMap<HTMLElement, string>();
const tried = new WeakSet<HTMLElement>();
/** 找到了就 +1，列表重画 */
export const ownersTick = signal(0);

/** 找到过的记在这台设备上：手机上读文件慢，下次打开直接认得 */
const KEY = 'rbt-block-owners';
const saved: Record<string, string> = (() => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } })();
/** 这一块自己的名字；自己没有的用里面第一个 id */
const markOf = (el: HTMLElement): string => el.id || tokensOf([...el.classList]).join('.') || el.querySelector('[id]')?.id || '';
export const ownerOf = (el: HTMLElement): string | undefined => owners.get(el) ?? saved[markOf(el)];
function remember(el: HTMLElement, key: string): void {
  owners.set(el, key);
  const mark = markOf(el);
  if (!mark) return;
  saved[mark] = key;
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* 存不下：下次再找 */ }
}

const namesOf = (el: HTMLElement): string[] => tokensOf([el, ...el.querySelectorAll<HTMLElement>('[id], [class]')].flatMap((x) => [x.id, ...x.classList]));

/** 读不到是 null */
async function read(key: string, file: unknown): Promise<string | null> {
  if (typeof file !== 'string' || !file) return '';
  try {
    const res = await fetch(`/scripts/extensions/${key}/${file}`, { cache: 'force-cache' });
    return res.ok ? await res.text() : res.status === 404 ? '' : null;
  } catch { return null; }
}

let running = false;
/**
 * blocks：认不出的块；keys：开着的、自己装的扩展；bare：其中一块设置都没有的。
 * 主人多半在 bare 里：先读它们的入口文件，再读它们引用的，都没有才读其余的。每一步找到的马上显示，全找到就不再往下读。
 */
export async function findOwners(blocks: HTMLElement[], keys: string[], bare: ReadonlySet<string>): Promise<void> {
  if (running) return;
  const todo = blocks.filter((el) => !tried.has(el)).map((el) => ({ el, tokens: namesOf(el) })).filter((x) => x.tokens.length);
  if (!todo.length) return;
  running = true;
  let missed = false; // 有文件没读到（手机断网）：下次打开再找
  try {
    todo.forEach((x) => tried.add(x.el));
    const wanted = new Set(todo.flatMap((x) => x.tokens));
    const found = new Map<string, Set<string>>();
    const imports = new Map<string, string[]>();
    const look = async (key: string, file: unknown): Promise<string> => {
      const text = await read(key, file);
      if (text === null) { missed = true; return ''; }
      const set = found.get(key) ?? new Set();
      for (const x of namesIn(text, wanted)) set.add(x);
      found.set(key, set);
      return text;
    };
    /** 一次四个，读完一个查一个：不一口气占住页面 */
    const each = async (list: string[], job: (key: string) => Promise<void>) => { const rest = [...list]; await Promise.all([1, 2, 3, 4].map(async () => { for (let k = rest.shift(); k; k = rest.shift()) await job(k); })); };
    /** 返回是不是全找到了 */
    const settle = (): boolean => {
      let hit = false;
      for (const x of todo) { const key = owners.has(x.el) ? null : pickOwner(x.tokens, found); if (key) { remember(x.el, key); hit = true; } }
      if (hit) ownersTick.value++;
      return todo.every((x) => owners.has(x.el));
    };
    const entry = async (key: string) => {
      const js = loaded.extensions?.getExtensionManifest?.(key)?.js;
      imports.set(key, importsIn(await look(key, js)).map((x) => String(js).replace(/[^/]*$/, '') + x));
    };
    const first = keys.filter((k) => bare.has(k));
    await each(first, entry);
    if (settle()) return;
    const taken = new Set(todo.map((x) => owners.get(x.el)));
    await each(first.filter((k) => !taken.has(k)), async (key) => { for (const f of imports.get(key) ?? []) await look(key, f); });
    if (settle()) return;
    await each(keys.filter((k) => !bare.has(k)), entry);
    settle();
  } finally {
    running = false;
    if (missed) for (const x of todo) if (!owners.has(x.el)) tried.delete(x.el);
  }
}
