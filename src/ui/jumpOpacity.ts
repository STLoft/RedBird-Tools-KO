/**
 * 聊天里「到底 / 上一楼」按钮的浓淡（韩文版新增，原版没有）：20%–100%，一次 10%，默认 100%。
 * 只改变量 --rbt-jump，样子在 shell.css：底色按它变淡，图标淡得少一点；鼠标移上去时恢复。
 * 存在这台设备上，电脑和手机可以不一样。
 */
import { signal } from '@preact/signals';

export const JUMP_MIN = 20;
export const JUMP_MAX = 100;
export const JUMP_STEP = 10;
const KEY = 'rbt-jump-opacity';

export function clampJump(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 100;
  return Math.min(JUMP_MAX, Math.max(JUMP_MIN, Math.round(v / JUMP_STEP) * JUMP_STEP));
}

export function readJump(): number {
  try { return clampJump(Number(localStorage.getItem(KEY) ?? 100)); } catch { return 100; }
}

export const jumpNow = signal(100);

export function applyJump(v = readJump()): void {
  jumpNow.value = v;
  const st = document.documentElement.style;
  if (v === 100) st.removeProperty('--rbt-jump');
  else st.setProperty('--rbt-jump', String(v / 100));
}

export function saveJump(v: number): void {
  const next = clampJump(v);
  try {
    if (next === 100) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(next));
  } catch { /* 存不下：这次打开期间仍然有效 */ }
  applyJump(next);
}
