/**
 * 把提示词复制到另一个预设（规则在 core/promptCopy.ts）。
 * 目标正在用：加进现在的设置，点「保存」才写进文件，和面板里别的改动一样。
 * 目标没在用：直接写进它的文件，不换预设。写之前重新读一遍，和排位置时看到的不一样就不写。
 */
import { addToFile, dropFromFile, insertOrder, orderFor, type CopyPlan, type PromptFile } from '../core/promptCopy';
import { t } from '../i18n/i18n';
import { regexJob } from '../st/regexStore';
import { ctx, toast, type Any } from '../st/st';
import { currentPresetName } from '../tools/cards/cards';
import { bump, canEditGroups, changed, groups, oai, order, pm, prompts, rawGroups, ready, savedPreset, writeGroups } from './bridge';
import { readGroups, type Groups, type OrderEntry, type Prompt } from './model';

const character = (): number | string => pm()?.activeCharacter?.id ?? 100001;
const isLive = (name: string): boolean => name === currentPresetName() && ready();

export interface CopyTarget { name: string; live: boolean; prompts: Prompt[]; order: OrderEntry[]; groups: Groups; /** 能不能放进分组：正在用、分组归柏宝箱管时不能 */ canGroup: boolean }

/** 能不能往这个预设里加 */
export const canReceive = (name: string): boolean => isLive(name) || (Array.isArray(savedPreset(name)?.prompts) && !!orderFor(savedPreset(name), character()));

/** 目标预设现在的样子。不能往里加的是 null */
export function copyTarget(name: string): CopyTarget | null {
  if (!canReceive(name)) return null;
  if (isLive(name)) return { name, live: true, prompts: prompts().slice(), order: order().map((e) => ({ ...e })), groups: groups(), canGroup: canEditGroups() };
  const file = savedPreset(name) as PromptFile;
  return structuredClone({ name, live: false, prompts: file.prompts!.filter(Boolean), order: orderFor(file, character())!, groups: readGroups(rawGroups(file.extensions)), canGroup: true });
}
const stamp = (x: CopyTarget | null): string => JSON.stringify(x && [x.live, x.prompts.map((p) => p.identifier), x.order.map((e) => e?.identifier), x.groups.groups.map((g) => g.id), x.groups.prompts]);

/** 整份写进一个预设的文件。内存里的那份等存上了才换 */
async function writeFile(name: string, body: Any): Promise<void> {
  await ctx().getPresetManager('openai').savePreset(name, body, { skipUpdate: true });
  const o = savedPreset(name);
  if (o) Object.assign(o, body);
}

const failed = (e: unknown): void => {
  console.error('[RedBird] copy prompts', e);
  toast('error', t('没能写进预设，什么都没改。请再试一次。（{msg}）', { msg: (e as Error)?.message ?? String(e) }), t('预设'));
};

/** 复制。成功是 true */
export async function copyPrompts(to: CopyTarget, plan: CopyPlan): Promise<boolean> {
  const { name } = to;
  const ids = plan.copies.map((p) => p.identifier);
  const stale = () => { toast('warning', t('「{name}」刚才有变化，没有复制。请重新排一次位置。', { name }), t('预设')); return false; };
  if (to.live) {
    if (stamp(copyTarget(name)) !== stamp(to)) return stale();
    const s = oai();
    // 先换成新的一份再加：预设里没写提示词时，这就是酒馆自己的默认列表
    s.prompts = [...s.prompts];
    for (const p of plan.copies) pm().addPrompt(structuredClone(p), p.identifier);
    const list = order();
    list.splice(0, list.length, ...insertOrder(list, plan.want, new Set(ids)));
    if (canEditGroups() && ids.some((id) => plan.groupOf[id])) writeGroups((g) => { for (const id of ids) { const x = plan.groupOf[id]; if (x) g.prompts[id] = { groupId: x }; } });
    changed();
  } else {
    let ok: boolean;
    try {
      // 和别的「存整份预设」排一条队，免得互相盖掉
      ok = await regexJob(async () => {
        if (stamp(copyTarget(name)) !== stamp(to)) return false;
        const body = addToFile(savedPreset(name) as PromptFile, character(), plan);
        if (!body) return false;
        await writeFile(name, body);
        return true;
      });
    } catch (e) { failed(e); return false; }
    if (!ok) return stale();
    bump();
  }
  let undone = false;
  const n = ids.length;
  toast('success', to.live ? t('已把 {n} 条加进「{name}」，都先关着。点「保存」才写进预设文件。点这里撤销。', { n, name }) : t('已把 {n} 条复制到「{name}」，都先关着。点这里撤销。', { n, name }), t('预设'), {
    timeOut: 15000, extendedTimeOut: 8000,
    onclick: () => { if (undone) return; undone = true; void undo(name, ids, !to.live); },
  });
  return true;
}

/** 只拿掉复制过去的几条：预设后来换过、改过、存过，别的都不动 */
async function undo(name: string, ids: string[], wroteFile: boolean): Promise<void> {
  try {
    await regexJob(async () => {
      // 加进现在的设置的：文件归「保存」管。后来存过、又换走了的，也在文件里
      if (!wroteFile && isLive(name)) return;
      const file = savedPreset(name);
      const body = file && dropFromFile(file as PromptFile, ids);
      if (body) await writeFile(name, body);
    });
  } catch (e) { failed(e); return; }
  if (isLive(name)) {
    const gone = new Set(ids);
    oai().prompts = oai().prompts.filter((p: Prompt | null) => !p || !gone.has(p.identifier));
    const list = order();
    list.splice(0, list.length, ...list.filter((e) => !gone.has(e.identifier)));
    if (canEditGroups() && ids.some((id) => groups().prompts[id])) writeGroups((g) => { for (const id of ids) delete g.prompts[id]; });
    changed();
  } else bump();
  toast('info', t('已撤销，从「{name}」里拿掉了复制的 {n} 条。', { name, n: ids.length }), t('预设'));
}
