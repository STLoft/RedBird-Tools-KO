/**
 * 把提示词复制到另一个预设：只算结果，不碰酒馆（能单独测）。
 * 复制过去的都换新编号、先关着；那个预设里原来的条目、先后和开关一样都不动。
 */
import { readGroups, type OrderEntry, type Prompt } from '../preset/model';

/** 预设文件里和提示词有关的几项 */
export interface PromptFile { prompts?: Prompt[]; prompt_order?: { character_id: number | string; order: OrderEntry[] }[]; extensions?: Record<string, unknown> }

/** 自动填内容的（聊天记录、角色描述）每个预设都有，复制没有意义 */
export const canCopy = (p: Prompt): boolean => !p.marker;

/** 换上新编号。酒馆自带的几条（主提示词等）复制过去就是普通的一条，能改能删 */
export const copyOf = (p: Prompt, id: string): Prompt => ({ ...structuredClone(p), identifier: id, system_prompt: false, marker: false });

/**
 * 按面板里排好的先后（want）把复制的插进原来的顺序表：各自跟在 want 里排在它前面的那一条后面。
 * 原来的几条之间不重排（同一组的条目在面板里会画在一起，文件里不一定挨着）。
 */
export function insertOrder(raw: OrderEntry[], want: string[], added: ReadonlySet<string>): OrderEntry[] {
  const out = raw.slice();
  const known = new Set(raw.map((e) => e?.identifier));
  let prev: string | null = null;
  for (const id of want) {
    if (added.has(id)) {
      const at: number = prev === null ? 0 : out.findIndex((e) => e?.identifier === prev) + 1;
      out.splice(at, 0, { identifier: id, enabled: false });
      prev = id;
    } else if (known.has(id)) prev = id;
  }
  return out;
}

/** 现在用的那份顺序表。酒馆只认编号对得上的 */
export const orderFor = (file: PromptFile | null | undefined, character: number | string): OrderEntry[] | null => {
  const e = Array.isArray(file?.prompt_order) ? file.prompt_order.find((x) => String(x?.character_id) === String(character)) : undefined;
  return Array.isArray(e?.order) && e.order.length ? e.order : null;
};

export interface CopyPlan { copies: Prompt[]; /** 全部条目排好的先后 */ want: string[]; /** 复制的 → 放进哪一组 */ groupOf: Record<string, string | undefined> }
type Kit = { presetPromptGroups?: { prompts?: Record<string, unknown> } } | undefined;
const kitOf = (file: PromptFile): Kit => file.extensions?.baibaiToolkit as Kit;

/** 返回加好的一份新的；没有顺序表是 null（写进去的话，酒馆会以为只有这几条） */
export function addToFile<T extends PromptFile>(file: T, character: number | string, plan: CopyPlan): T | null {
  const body = structuredClone(file);
  const order = orderFor(body, character);
  if (!Array.isArray(body.prompts) || !order) return null;
  body.prompts.push(...structuredClone(plan.copies));
  order.splice(0, order.length, ...insertOrder(order, plan.want, new Set(plan.copies.map((p) => p.identifier))));
  const raw = kitOf(body)?.presetPromptGroups;
  const known = new Set(readGroups(raw).groups.map((g) => g.id));
  for (const { identifier } of plan.copies) {
    const g = plan.groupOf[identifier];
    if (raw && g && known.has(g)) (raw.prompts ??= {})[identifier] = { groupId: g };
  }
  return body;
}

/** 撤销：只拿掉这几条，后来改的别的都留着。一条都没有了是 null */
export function dropFromFile<T extends PromptFile>(file: T, ids: string[]): T | null {
  const gone = new Set(ids);
  if (!file.prompts?.some((p) => p && gone.has(p.identifier))) return null;
  const body = structuredClone(file);
  body.prompts = body.prompts!.filter((p) => !p || !gone.has(p.identifier));
  for (const x of body.prompt_order ?? []) if (Array.isArray(x?.order)) x.order = x.order.filter((e) => !gone.has(e?.identifier));
  const members = kitOf(body)?.presetPromptGroups?.prompts;
  if (members) for (const id of ids) delete members[id];
  return body;
}
