/**
 * 红鸟界面字号（韩文版新增，原版没有）：75%–125%，一次 5%，默认 100%。
 * 只管红鸟自己的界面（左栏、首页、聊天 / 全局工具箱）；聊天正文用酒馆的「字体大小」。
 * 样式里的字号、留白、按钮高度在构建时乘上变量（scripts/font-scale.mjs），这里只改变量：
 * --rbt-fs 字号；--rbt-sp 留白和高度，只在缩小时跟着变。
 * 存在这台设备上，电脑和手机可以不一样。
 */
import { signal } from '@preact/signals';

export const FS_MIN = 75;
export const FS_MAX = 125;
export const FS_STEP = 5;
const KEY = 'rbt-ui-font-size';

export function clampFs(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 100;
  return Math.min(FS_MAX, Math.max(FS_MIN, Math.round(v / FS_STEP) * FS_STEP));
}

export function readFs(): number {
  try { return clampFs(Number(localStorage.getItem(KEY) ?? 100)); } catch { return 100; }
}

/** iPhone / iPad（新的 iPad 自称 Mac，但有触摸屏） */
function isIos(): boolean {
  const n = globalThis.navigator;
  return !!n && (/iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1));
}

/** 现在的字号：左栏 ⋯ 和扩展设置两处的按钮都看它 */
export const fsNow = signal(100);

export function applyFs(v = readFs()): void {
  fsNow.value = v;
  const st = document.documentElement.style;
  if (v === 100) st.removeProperty('--rbt-fs');
  else st.setProperty('--rbt-fs', String(v / 100));
  if (v < 100) st.setProperty('--rbt-sp', String(v / 100));
  else st.removeProperty('--rbt-sp');
  if (isIos()) st.setProperty('--rbt-in-min', '16px');
}

export function saveFs(v: number): number {
  const next = clampFs(v);
  try {
    if (next === 100) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(next));
  } catch { /* 存不下：这次打开期间仍然有效 */ }
  applyFs(next);
  return next;
}

/** 字号变了，上面的文字会变高变矮；把页面滚回来，让按钮留在手指下面 */
function keepInPlace(el: HTMLElement, change: () => void): void {
  const before = el.getBoundingClientRect().top;
  change();
  const moved = el.getBoundingClientRect().top - before;
  if (!moved) return;
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY)) { p.scrollTop += moved; return; }
  }
}

/** 设置里的 [↺] [−] 100% [+] */
export function bindFontSize(wrap: HTMLElement): void {
  const row = wrap.querySelector<HTMLElement>('#rbt_fs_row')!;
  const $ = (name: string) => row.querySelector<HTMLButtonElement>(`[data-fs="${name}"]`)!;
  const minus = $('minus'), plus = $('plus'), reset = $('reset');
  const out = row.querySelector<HTMLElement>('output')!;
  const show = (now: number) => {
    out.textContent = `${now}%`;
    minus.disabled = now <= FS_MIN;
    plus.disabled = now >= FS_MAX;
    reset.classList.toggle('off', now === 100);
    reset.disabled = now === 100;
  };
  const set = (v: number) => keepInPlace(row, () => { saveFs(v); });
  minus.addEventListener('click', () => set(fsNow.value - FS_STEP));
  plus.addEventListener('click', () => set(fsNow.value + FS_STEP));
  reset.addEventListener('click', () => set(100));
  fsNow.subscribe(show);
}
