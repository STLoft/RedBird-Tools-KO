/**
 * 角色卡专用的开关组合：进这张卡时换上，离开时换回进卡前的开关（玩家在卡里自己动过的条目不换回）。
 * 只改开关，不写预设文件。组合按 id 认，属于某一个预设：现在的预设里没有它就不套用。
 * 进卡、离卡走 autoapply.ts；换了预设由 preset/toggleSets.ts 通知。都排在 setup.ts 的 inTurn 里。
 */
import { t } from '../../i18n/i18n';
import { currentCharacter, settings, toast } from '../../st/st';
import { setsOf } from '../../core/toggleSets';
import { activeName, holdSet, loadToggleSets, onPresetSettled, toggleStore } from '../../preset/toggleSets';
import { currentPresetName, presetApi, presetNames } from '../cards/cards';
import { globalValue, inTurn, onProfileReset, profileOf, writeProfile } from './setup';

const here = (): string | null => { const a = currentCharacter()?.avatar; return a ? String(a) : null; };

/** 让现在的开关和正在聊的卡对上。已经对上了就什么都不做，可以随便调用。返回换了什么（没换是空的） */
export async function syncCardToggles(): Promise<string> {
  const avatar = here();
  const want = avatar ? profileOf(avatar)?.toggles : undefined;
  const r = await holdSet(avatar, want?.id, () => here() === avatar);
  if (!r) return '';
  return t('开关组合换成「{name}」', { name: r.name }) + (r.missing ? t('（{n} 条已经不在预设里，跳过）', { n: r.missing }) : '');
}

/** 这张卡会用哪个预设：专用的（还在的话），否则全局的 */
export function presetFor(avatar: string): string {
  const p = profileOf(avatar)?.preset;
  if (p && p.api === presetApi() && presetNames().includes(p.name)) return p.name;
  return String(globalValue('preset') ?? '');
}

/** 这张卡专用的组合。missing：它会用的预设里没有这一份 */
export function cardToggles(avatar: string): { id: string; name: string; missing: boolean } | null {
  const v = profileOf(avatar)?.toggles;
  if (!v) return null;
  const store = toggleStore.value;
  const set = setsOf(store ?? {}, presetFor(avatar)).find((s) => s.id === v.id);
  return { id: v.id, name: set?.name ?? v.name, missing: !!store && !set };
}

/** 全局现在用着哪一份（写在表头） */
export const globalToggles = (): string => activeName(String(globalValue('preset') ?? ''));

/** 设、取消（null）一张卡专用的组合。正在聊的卡马上换。返回是不是已经换上 */
export async function setCardToggles(avatar: string, cardName: string, v: { id: string; name: string } | null): Promise<boolean> {
  writeProfile(avatar, cardName, (p) => { if (v) p.toggles = { id: v.id, name: v.name }; else delete p.toggles; });
  if (here() !== avatar) return false;
  await inTurn(syncCardToggles);
  const h = settings().toggleHold;
  return !!v && h?.avatar === avatar && h.id === v.id && h.preset === currentPresetName();
}

export function installCardToggles(): void {
  onProfileReset(syncCardToggles);
  // 聊着的时候换了预设：新预设里有这张卡专用的那份就换上
  onPresetSettled(() => { void inTurn(syncCardToggles).then((s) => { if (s) toast('success', s, t('开关组合')); }); });
  // 先读好，进卡时不用等
  if (Object.values(settings().profiles).some((p) => p.toggles)) void loadToggleSets();
}
