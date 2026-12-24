/**
 * 预设详情里的「开关组合」：选一份就换开关；存成新的、覆盖、改名、删除、从 Custom Preset Manager 复制。
 * 没在用的预设只列出它存了哪些，能改名、删除、复制，不能套用，也不会换预设。
 */
import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n/i18n';
import { askText, confirmText, toast } from '../st/st';
import { Sheet } from '../ui/Sheet';
import { Tag } from '../ui/common';
import { MenuAct, MenuLine, Popup } from '../ui/pages/setupParts';
import { nameTaken, setsOf, type CpmPresets, type ToggleSet } from '../core/toggleSets';
import { psTick } from './bridge';
import { activeSet, applySet, copyCpm, createSet, deleteSet, findCpm, loadToggleSets, overwriteSet, renameSet, toggleBusy, toggleStore } from './toggleSets';

export function ToggleSetRow({ name, live, compact }: { name: string; /** 正在用 */ live: boolean; /** 放在全局工具箱的「全局预设」卡片里：不要底板，上下排 */ compact?: boolean }) {
  void psTick.value;
  const [open, setOpen] = useState(false);
  const [cpm, setCpm] = useState<{ data: CpmPresets; presets: string[]; orphans: number } | null>(null);
  useEffect(() => { void loadToggleSets(); }, []);
  useEffect(() => { setOpen(false); setCpm(null); }, [name]);
  const store = toggleStore.value;
  const busy = toggleBusy.value;
  const list = setsOf(store ?? {}, name);
  const now = live ? activeSet(name) : null;
  const close = () => setOpen(false);

  const create = async () => {
    close();
    const v = await askText(t('把现在的开关存成新组合'), '', t('保存组合'));
    if (!v) return;
    const twin = nameTaken(setsOf(toggleStore.peek() ?? {}, name), v);
    if (!twin) { await createSet(name, v); return; }
    if (await confirmText(t('覆盖组合「{name}」？', { name: v }), t('已经有这个名字的组合。它存的开关会换成现在的。'), t('覆盖组合'))) await overwriteSet(name, twin);
  };
  const overwrite = async (s: ToggleSet) => {
    if (await confirmText(t('覆盖组合「{name}」？', { name: s.name }), t('它存的开关会换成现在的。预设文件不变。'), t('覆盖组合'))) await overwriteSet(name, s);
  };
  const rename = async (s: ToggleSet) => {
    close();
    const v = await askText(t('重命名组合'), s.name, t('确定'));
    if (!v || v === s.name) return;
    if (nameTaken(setsOf(toggleStore.peek() ?? {}, name), v, s.id)) { toast('info', t('已经有叫「{name}」的组合，换个名字。', { name: v }), t('开关组合')); return; }
    await renameSet(name, s, v);
  };
  const remove = async (s: ToggleSet) => {
    close();
    if (await confirmText(t('删除组合「{name}」？', { name: s.name }), t('只删这份组合，提示词和现在的开关都不变。不能撤销。'), t('删除'))) await deleteSet(name, s);
  };
  const look = async () => {
    close();
    const r = await findCpm();
    if (!r) return;
    if (!r.presets.length) { toast('info', t('没有找到 Custom Preset Manager 存的组合。'), t('开关组合')); return; }
    setCpm(r);
  };

  return (
    <div class={`rbt-ps-sets ${compact ? 'compact' : ''}`}>
      <div class="rbt-ps-setrow">
        <b>{t('开关组合')}</b>
        <Popup title={t('开关组合')} placeholder={t('搜索组合')} open={open} onClose={close} cls="rbt-ps-setpick"
          options={open ? list.map((s) => ({
            key: s.id, title: s.name, selected: now?.set.id === s.id, disabled: !live || busy,
            sub: t('开着 {n} 条，共 {all} 条', { n: Object.values(s.states).filter(Boolean).length, all: Object.keys(s.states).length }),
            onPick: () => { close(); applySet(name, s); },
            side: <>
              <button type="button" class="rbt-iconbtn" disabled={busy} title={t('重命名')} aria-label={t('重命名「{name}」', { name: s.name })} onClick={() => { void rename(s); }}><i class="fa-solid fa-pen" /></button>
              <button type="button" class="rbt-iconbtn" disabled={busy} title={t('删除')} aria-label={t('删除「{name}」', { name: s.name })} onClick={() => { void remove(s); }}><i class="fa-solid fa-trash-can" /></button>
            </>,
          })) : []}
          bottom={<>
            {!list.length && <div class="rbt-menu-empty">{t('这个预设还没有组合。')}</div>}
            {!live && list.length > 0 && <div class="rbt-menu-empty">{t('换成这个预设后才能套用。')}</div>}
            <MenuLine />
            {live && <MenuAct icon="fa-plus" title={t('把现在的开关存成新组合')} next onPick={() => { void create(); }} />}
            <MenuAct icon="fa-copy" title={t('从 Custom Preset Manager 复制')} next onPick={() => { void look(); }} />
          </>}>
          <button type="button" class={`rbt-pick-box sm ${open ? 'open' : ''}`} disabled={!store} aria-haspopup="listbox" aria-expanded={open} aria-label={t('开关组合')} onClick={() => setOpen(!open)}>
            <span class={`rbt-pick-v ${now ? '' : 'rbt-muted'}`}>{now ? now.set.name : live && list.length ? t('没有选') : t('{n} 个组合', { n: list.length })}</span>
            {now?.modified && <Tag tone="warn">{t('已修改')}</Tag>}
            <i class={`fa-solid ${open ? 'fa-chevron-up' : 'fa-chevron-down'} rbt-pick-ar`} aria-hidden="true" />
          </button>
        </Popup>
        {live && <span class="rbt-ps-setbtns">
          {now?.modified && <button type="button" class="rbt-btn rbt-btn-small" disabled={busy} onClick={() => { void overwrite(now.set); }}>{t('覆盖组合')}</button>}
          <button type="button" class="rbt-btn rbt-btn-small" disabled={busy || !store} onClick={() => { void create(); }}>{t('存成新组合')}</button>
        </span>}
      </div>
      <small class="rbt-muted">{live && compact ? t('组合只记每条提示词开没开，存在红鸟里。要写进预设文件，点下面的「提示词」再保存。') : live ? t('组合只记每条提示词开没开，存在红鸟里。要写进预设文件，点上面的「保存」。') : t('组合只记每条提示词开没开，存在红鸟里。')}</small>
      {cpm && <CpmSheet name={name} found={cpm} onClose={() => setCpm(null)} />}
    </div>
  );
}

function CpmSheet({ name, found, onClose }: { name: string; found: { data: CpmPresets; presets: string[]; orphans: number }; onClose: () => void }) {
  const count = (list: string[]) => list.reduce((n, x) => n + Object.keys(found.data[x]).length, 0);
  const here = found.presets.includes(name);
  const go = (list: string[]) => { onClose(); void copyCpm(found.data, list); };
  return (
    <Sheet title={t('从 Custom Preset Manager 复制')} onClose={onClose}>
      <div class="rbt-ps-cpm">
        <p>{t('只是复制一份，它原来的数据不变。复制以后，关掉它也能在这里用。')}</p>
        <p class="rbt-muted">{t('同名但内容不同的会另外起名，不会盖掉已有的。')}{found.orphans > 0 && ` ${t('另有 {n} 个预设已经不在了，它们的组合不复制。', { n: found.orphans })}`}</p>
        <button type="button" class="rbt-btn rbt-btn-primary" disabled={!here} onClick={() => go([name])}>{here ? t('只复制这个预设的（{n} 个）', { n: count([name]) }) : t('这个预设没有可复制的')}</button>
        <button type="button" class="rbt-btn" onClick={() => go(found.presets)}>{t('复制全部 {p} 个预设的（{n} 个）', { p: found.presets.length, n: count(found.presets) })}</button>
      </div>
    </Sheet>
  );
}
