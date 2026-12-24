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
export const ownerOf = (el: HTMLElement): string | undefined => owners.get(el);

const namesOf = (el: HTMLElement): string[] => tokensOf([el, ...el.querySelectorAll<HTMLElement>('[id], [class]')].flatMap((x) => [x.id, ...x.classList]));

async function read(key: string, file: unknown): Promise<string> {
  if (typeof file !== 'string' || !file) return '';
  try {
    const res = await fetch(`/scripts/extensions/${key}/${file}`, { cache: 'force-cache' });
    return res.ok ? await res.text() : '';
  } catch { return ''; }
}

let running = false;
/** blocks：认不出的块；keys：开着的、自己装的扩展；bare：其中一块设置都没有的 */
export async function findOwners(blocks: HTMLElement[], keys: string[], bare: ReadonlySet<string>): Promise<void> {
  if (running) return;
  const todo = blocks.filter((el) => !tried.has(el)).map((el) => ({ el, tokens: namesOf(el) }));
  if (!todo.length) return;
  running = true;
  try {
    todo.forEach((x) => tried.add(x.el));
    const wanted = new Set(todo.flatMap((x) => x.tokens));
    const found = new Map<string, Set<string>>();
    const imports = new Map<string, string[]>();
    const look = (key: string, text: string) => { const set = found.get(key) ?? new Set(); for (const x of namesIn(text, wanted)) set.add(x); found.set(key, set); };
    /** 一次四个，读完一个查一个：不一口气占住页面 */
    const each = async (list: string[], job: (key: string) => Promise<void>) => { const rest = [...list]; await Promise.all([1, 2, 3, 4].map(async () => { for (let k = rest.shift(); k; k = rest.shift()) await job(k); })); };
    const settle = () => { for (const x of todo) { const key = owners.has(x.el) ? null : pickOwner(x.tokens, found); if (key) owners.set(x.el, key); } };
    if (!wanted.size) return;
    await each(keys, async (key) => {
      const m = loaded.extensions?.getExtensionManifest?.(key) ?? {};
      const js = await read(key, m.js);
      look(key, js);
      look(key, await read(key, m.css));
      imports.set(key, importsIn(js).map((x) => String(m.js).replace(/[^/]*$/, '') + x));
    });
    settle();
    // 设置写在别的文件里的：再看入口文件引用的那几个
    if (todo.some((x) => !owners.has(x.el))) {
      const taken = new Set(todo.map((x) => owners.get(x.el)));
      await each(keys.filter((k) => bare.has(k) && !taken.has(k)), async (key) => { for (const f of imports.get(key) ?? []) look(key, await read(key, f)); });
      settle();
    }
    if (todo.some((x) => owners.has(x.el))) ownersTick.value++;
  } finally { running = false; }
}
