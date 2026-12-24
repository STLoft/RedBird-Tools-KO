/** 没在用的预设：提示词只能看，「管理」里能选几条复制到别的预设。读的是预设文件里存的那份。 */
import { useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../i18n/i18n';
import { Empty, ManageBar, ManageBtn, pickState } from '../ui/common';
import { ListBar } from '../ui/SidePanel';
import { Chev } from '../wi/Editor';
import { pm, rawGroups, savedPreset } from './bridge';
import { CopySheet } from './CopySheet';
import { buildUnits, filterUnits, flatten, readGroups, rowsOf, sends, type Filter, type Group, type Item, type OneUnit, type Prompt, type Unit } from './model';
import { boards, Cols, nameOf, PickLine, placeOf, roleName, SOURCE, special } from './Panel';

/** 预设文件里的提示词，排成列表。文件里没有提示词是 null */
export function savedUnits(name: string): Unit[] | null {
  const saved = savedPreset(name);
  if (!Array.isArray(saved?.prompts)) return null;
  const orders = Array.isArray(saved.prompt_order) ? saved.prompt_order : [];
  const mine = orders.find((x: { character_id?: unknown }) => String(x?.character_id) === String(pm()?.activeCharacter?.id ?? 100001)) ?? orders[0];
  return buildUnits(saved.prompts, mine?.order ?? [], readGroups(rawGroups(saved.extensions)));
}

export function ViewPrompts({ name, units, phone, managing, setManaging }: { name: string; units: Unit[]; phone: boolean; managing: boolean; setManaging: (v: boolean) => void }) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [copying, setCopying] = useState<Prompt[] | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const flip = (id: string) => { const x = new Set(open); if (!x.delete(id)) x.add(id); setOpen(x); };
  const all = flatten(units);
  const seq = useMemo(() => new Map(all.filter((i) => !i.loose).map((i, k) => [i.p.identifier, k + 1])), [units]);
  const searching = !!q.trim() || filter !== 'all';
  const hits = filterUnits(units, q, 'all');
  const nAll = flatten(hits).length;
  const nOn = flatten(filterUnits(units, q, 'on')).length;
  const shown = filterUnits(units, q, filter);
  const row = (it: Item, g?: Group) => <ViewRow key={it.p.identifier} it={it} g={g} seq={seq.get(it.p.identifier)} phone={phone} open={open.has(it.p.identifier)} onFold={() => flip(it.p.identifier)} />;
  const found = flatten(shown);
  const act = found.filter((i) => picked.has(i.p.identifier));
  const state = pickState(act.length, found.length);
  const stop = () => { setManaging(false); setPicked(new Set()); };
  const pick = (ids: string[]) => { const x = new Set(picked); const on = !ids.every((i) => x.has(i)); for (const i of ids) if (on) x.add(i); else x.delete(i); setPicked(x); };
  const pickRows = () => {
    const isOpen = (g: string) => searching || open.has(`g:${g}`);
    const rows = rowsOf(shown, isOpen);
    return boards(rows, rows.length, ({ row: r, u, item }, i) => {
      if (u.kind === 'group' && r.kind === 'group') {
        const ids = u.items.map((x) => x.p.identifier);
        return <PickLine key={`g:${r.id}`} i={i} id={`group:${r.id}`} name={u.g.name} sub={t('{n} 条', { n: ids.length })} group open={isOpen(r.id)} state={pickState(ids.filter((x) => picked.has(x)).length, ids.length)} onPick={() => pick(ids)} onFold={searching ? undefined : () => flip(`g:${r.id}`)} total={rows.length} list={list} />;
      }
      const p = item!.p, id = p.identifier, g = u.kind === 'group' ? u.g : undefined;
      return <PickLine key={id} i={i} id={`item:${id}`} seq={seq.get(id)} name={nameOf(p)} sub={special(p)} off={!sends(item!, g)} inner={!!g} state={picked.has(id) ? 'all' : 'none'} onPick={() => pick([id])} total={rows.length} list={list} />;
    });
  };
  return (
    <>
      <ListBar cls="rbt-ps-tools" phone={phone} managing={managing} onManage={() => (managing ? stop() : setManaging(true))} q={q} setQ={setQ} placeholder={t('搜索提示词')}
        filter={filter} onFilter={setFilter} filters={[{ value: 'all', label: `${t('全部')} ${nAll}` }, { value: 'on', label: t('已开启 {n}', { n: nOn }) }, { value: 'off', label: t('已关闭 {n}', { n: nAll - nOn }) }]} />
      <div class={`rbt-ps-list ${managing ? '' : 'view'}`} role="list" ref={list}>
        {!shown.length && <Empty>{t('没有符合的提示词。')}</Empty>}
        {managing ? pickRows() : shown.map((u, i) => {
          if (u.kind === 'one') {
            // 没分组的，连着的几条是一块底板
            if (shown[i - 1]?.kind === 'one') return null;
            const end = shown.findIndex((x, k) => k > i && x.kind !== 'one');
            const run = shown.slice(i, end < 0 ? undefined : end) as OneUnit[];
            return <div key={u.item.p.identifier} class="rbt-ps-ones" role="presentation">{!phone && shown.findIndex((x) => x.kind === 'one') === i && <Cols view />}{run.map((x) => row(x.item))}</div>;
          }
          const id = `g:${u.g.id}`; const yes = searching || open.has(id);
          return (
            <div key={id} class="rbt-ps-wrap" role="presentation">
              <div class={`rbt-ps-group ${yes ? 'open' : ''} ${u.g.enabled === false ? 'off' : ''}`} role="listitem">
                <Chev open={yes} disabled={searching} onClick={() => flip(id)} />
                <button type="button" class="rbt-ps-fold" disabled={searching} aria-expanded={yes} onClick={() => flip(id)}>
                  <span class="rbt-ps-gname">{u.g.name || t('（没有名字）')}</span>
                  <span class="rbt-ps-n">{u.items.filter((x) => x.on).length}/{u.items.length}{u.g.enabled === false && ` · ${t('整组已关闭')}`}</span>
                </button>
              </div>
              {yes && u.items.length > 0 && <div class="rbt-ps-inner" role="presentation">{!phone && <Cols view />}{u.items.map((it) => row(it, u.g))}</div>}
            </div>
          );
        })}
      </div>
      {managing && (
        <ManageBar label={t('对选中的提示词')} count={act.length ? t('已选 {n} 条', { n: act.length }) : undefined} all={{ state, disabled: !found.length, onClick: () => setPicked(state === 'all' ? new Set() : new Set(found.map((x) => x.p.identifier))) }} onExit={stop}>
          <ManageBtn icon="fa-copy" disabled={!act.length} onClick={() => setCopying(act.map((i) => i.p))}>{t('复制到其他预设')}</ManageBtn>
        </ManageBar>
      )}
      {copying && <CopySheet from={name} items={copying} onClose={() => setCopying(null)} onDone={() => setPicked(new Set())} />}
    </>
  );
}

function ViewRow({ it, g, seq, phone, open, onFold }: { it: Item; g?: Group; seq?: number; phone: boolean; open: boolean; onFold: () => void }) {
  const p = it.p;
  const sub = [phone ? special(p) : '', it.on ? '' : t('已关闭')].filter(Boolean).join(' · ');
  return (
    <div class="rbt-ps-viewitem" role="listitem">
      <div class={`rbt-ps-row ${sends(it, g) ? '' : 'off'}`}>
        <Chev open={open} onClick={onFold} />
        <button type="button" class="rbt-wi-main rbt-ps-main" aria-expanded={open} onClick={onFold}>
          <span class="rbt-ps-seq">{seq}</span>
          <span class="rbt-ps-names"><span class="rbt-wi-name">{nameOf(p)}</span>{sub && <span class="rbt-ps-sub">{sub}</span>}</span>
        </button>
        {!phone && <><span class="rbt-ps-c">{roleName(p.role)}</span><span class="rbt-ps-c">{placeOf(p)}</span></>}
      </div>
      {open && <div class="rbt-ps-cardbody">{p.marker ? <small class="rbt-muted">{SOURCE[p.identifier] ?? t('内容由酒馆自动填写。')}</small> : <pre class="rbt-ps-sent">{p.content || t('（空）')}</pre>}</div>}
    </div>
  );
}
