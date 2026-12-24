/**
 * 「复制到其他预设」：选目标预设 → 在它的列表里把复制的几条拖到想要的位置 → 复制。
 * 只有复制的几条能拖，那个预设原来的条目不动。勾着的几条一起拖。
 */
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { canCopy, copyOf } from '../core/promptCopy';
import { t } from '../i18n/i18n';
import { toast } from '../st/st';
import { currentPresetName, presetNames } from '../tools/cards/cards';
import { isPhone } from '../ui/Menu';
import { Popup } from '../ui/pages/setupParts';
import { Sheet } from '../ui/Sheet';
import { Chev } from '../wi/Editor';
import { pm } from './bridge';
import { canReceive, copyPrompts, copyTarget, type CopyTarget } from './copyPrompts';
import { buildUnits, dropRows, flatten, rowsOf, type Prompt } from './model';
import { boards, nameOf, PickLine, special } from './Panel';

interface Plan { target: CopyTarget; want: string[]; groupOf: Record<string, string | undefined> }
/** 上次复制到哪个：接着复制时还是它 */
let lastTarget = '';

export function CopySheet({ from, items, onClose, onDone }: { from: string; items: Prompt[]; onClose: () => void; onDone?: () => void }) {
  // 打开那一刻的内容：排位置时列表会重画，编号和内容都不变
  const copies = useMemo(() => items.filter(canCopy).map((p) => ({ ...copyOf(p, String(pm().getUuidv4())), name: nameOf(p) })), []);
  const now = currentPresetName();
  const names = useMemo(() => presetNames().filter((x) => x !== from).sort((a, b) => Number(b === now) - Number(a === now)), []);
  const start = (name: string): Plan | null => {
    const target = name ? copyTarget(name) : null;
    return target && { target, want: [...target.order.map((e) => e.identifier), ...copies.map((p) => p.identifier)], groupOf: {} };
  };
  const [plan, setPlan] = useState<Plan | null>(() => start(names.includes(lastTarget) ? lastTarget : names[0] === now ? now : ''));
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(copies.map((p) => p.identifier)));
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const to = plan?.target;
  // 刚选好目标：复制的在最下面，滚过去
  useLayoutEffect(() => { if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight; }, [to]);

  const mine = new Set(copies.map((p) => p.identifier));
  const skipped = items.length - copies.length;
  const units = useMemo(() => {
    if (!plan) return [];
    const { target, want, groupOf } = plan;
    const on = new Map(target.order.map((e) => [e.identifier, e.enabled]));
    const member = { ...target.groups.prompts };
    for (const [id, g] of Object.entries(groupOf)) if (g) member[id] = { groupId: g };
    return buildUnits([...target.prompts, ...copies], want.map((identifier) => ({ identifier, enabled: !!on.get(identifier) })), { ...target.groups, prompts: member }).filter((u) => u.kind === 'group' || !u.item.loose); // 不在顺序表里的没有位置，不画
  }, [plan]);
  const isOpen = (g: string) => unfolded.has(g);
  const rows = rowsOf(units, isOpen);
  const seq = new Map(flatten(units).filter((i) => !i.loose).map((i, k) => [i.p.identifier, k + 1]));
  const move = (ids: string[], i: number, at: number, out = false) => {
    if (!plan) return;
    const r = dropRows(units, rows.map((x) => x.row), ids, i, at, isOpen, out);
    if (!r) return;
    const groupOf = Object.fromEntries(copies.map((p) => [p.identifier, r.groupOf[p.identifier]]));
    if (!plan.target.canGroup && Object.values(groupOf).some(Boolean)) { toast('info', t('装了柏宝箱时，把提示词移进、移出分组要在「原版界面」里做。')); return; }
    setPlan({ ...plan, want: r.order, groupOf });
  };
  const drop = (i: number, at: number, out = false) => { const { id } = rows[i].row; move(picked.has(id) ? [...picked] : [id], i, at, out); };
  const nudge = (i: number, dir: 1 | -1) => {
    const { id } = rows[i].row;
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(`item:${id}`)}"] .rbt-ps-grip`)?.focus());
    if (i + dir >= 0 && i + dir < rows.length) move([id], i, dir < 0 ? i - 1 : i + 2);
  };
  const flipIn = (s: ReadonlySet<string>, id: string) => { const x = new Set(s); if (!x.delete(id)) x.add(id); return x; };
  const fold = (g: string) => setUnfolded(flipIn(unfolded, g));
  const choose = (name: string) => { setOpen(false); lastTarget = name; setUnfolded(new Set()); setPlan(start(name)); };
  const go = async () => {
    if (!plan || busy) return;
    setBusy(true);
    try {
      if (await copyPrompts(plan.target, { copies, want: plan.want, groupOf: plan.groupOf })) { lastTarget = plan.target.name; onDone?.(); onClose(); }
      // 预设变了：按现在的样子重新排。只是没存上的，排好的位置留着
      else if (JSON.stringify(copyTarget(plan.target.name)) !== JSON.stringify(plan.target)) setPlan(start(plan.target.name));
    } finally { setBusy(false); }
  };
  // 拖到一半按 Esc 只取消拖动
  const close = () => { if (!busy && !document.querySelector('.rbt-ps-dropline')) onClose(); };

  return (
    <Sheet title={t('复制到其他预设')} sub={from} onClose={close}>
      <div class={`rbt-ps rbt-ps-copy ${isPhone() ? 'phone' : ''}`}>
        {!copies.length ? <p class="rbt-muted">{t('选中的内容都由酒馆自动填写，不能复制。')}</p> : <>
          <Popup title={t('选择目标预设')} placeholder={t('搜索预设')} open={open} onClose={() => setOpen(false)} cls="rbt-ps-setpick"
            options={open ? names.map((x) => {
              const ok = canReceive(x);
              return { key: x, title: x, selected: x === to?.name, disabled: !ok, sub: !ok ? t('文件里没有存顺序。先换成它、保存一次，再复制。') : x === now ? t('正在用') : undefined, onPick: () => choose(x) };
            }) : []}
            bottom={!names.length && <div class="rbt-menu-empty">{t('没有其他预设。')}</div>}>
            <button type="button" class={`rbt-pick-box sm ${open ? 'open' : ''}`} disabled={busy} aria-haspopup="listbox" aria-expanded={open} aria-label={t('选择目标预设')} onClick={() => setOpen(!open)}>
              <span class={`rbt-pick-v ${to ? '' : 'rbt-muted'}`}>{to?.name ?? t('选择目标预设')}</span>
              <i class={`fa-solid ${open ? 'fa-chevron-up' : 'fa-chevron-down'} rbt-pick-ar`} aria-hidden="true" />
            </button>
          </Popup>
          {plan && <>
            <small class="rbt-muted">{copies.length > 1 ? t('拖右边的把手放到想要的位置。勾着的一起移动。') : t('拖右边的把手放到想要的位置。')}</small>
            <div class="rbt-ps-copyscroll" ref={scroller}>
              <div class="rbt-ps-list" role="list" ref={list}>
                {boards(rows, rows.length, ({ row, u, item }, i) => {
                  if (row.kind === 'group') return (
                    <div key={`g:${row.id}`} class="rbt-ps-pick group" role="listitem" data-row={i} data-key={`group:${row.id}`}>
                      <Chev open={isOpen(row.id)} onClick={() => fold(row.id)} />
                      {u.kind === 'group' && <button type="button" class="rbt-ps-fold" aria-expanded={isOpen(row.id)} onClick={() => fold(row.id)}><span class="rbt-ps-gname">{u.g.name || t('（没有名字）')}</span><span class="rbt-ps-n">{t('{n} 条', { n: u.items.length })}</span></button>}
                    </div>
                  );
                  const p = item!.p, id = p.identifier, on = picked.has(id);
                  if (mine.has(id)) return <PickLine key={id} i={i} id={`item:${id}`} seq={seq.get(id)} name={nameOf(p)} sub={special(p)} inner={!!row.group} fresh state={on ? 'all' : 'none'} onPick={() => setPicked(flipIn(picked, id))} onDrop={busy ? undefined : drop} onNudge={nudge} total={rows.length} list={list} many={on ? picked.size : 1} />;
                  return <div key={id} class={`rbt-ps-pick still ${row.group ? 'inner' : ''} ${item!.on ? '' : 'off'}`} role="listitem" data-row={i} data-key={`item:${id}`}><span class="rbt-ps-seq">{seq.get(id)}</span><span class="rbt-wi-main"><span class="rbt-wi-name">{nameOf(p)}</span></span></div>;
                })}
              </div>
            </div>
          </>}
          <div class="rbt-ps-copyend">
            <small class="rbt-muted">{[t('复制过去的先关着，原来的提示词不变。'), to?.live ? t('要写进预设文件，复制后点「保存」。') : '', skipped ? t('{n} 条由酒馆自动填写，不复制。', { n: skipped }) : ''].filter(Boolean).join(' ')}</small>
            <button type="button" class="rbt-btn rbt-btn-primary" disabled={!plan || busy} onClick={() => { void go(); }}>{t('复制 {n} 条', { n: copies.length })}</button>
          </div>
        </>}
      </div>
    </Sheet>
  );
}
