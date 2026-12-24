/** 顶栏自动收起：每次滚动后决定收还是出（韩文版新增，用在 shell/navAuto.ts） */
export interface NavState { y: number; shape: string; run: number; hidden: boolean }

/** 往下读这么多就收；往上滑这么多才出来：手指抖一下不会来回闪 */
export const HIDE_AFTER = 12;
export const SHOW_AFTER = 24;

/**
 * y 滚动位置；max 最多能滚到哪；shape 聊天区的尺寸（变了说明是加载、生成、键盘让位置动的，不是玩家在滚）；
 * topZone 离最上面多近时一直显示。
 */
export function navStep(s: NavState, y: number, max: number, shape: string, topZone: number): NavState {
  const at = Math.min(Math.max(y, 0), Math.max(max, 0)); // iPhone 拉过头再弹回来不算
  if (at <= topZone) return { y: at, shape, run: 0, hidden: false };
  if (shape !== s.shape) return { y: at, shape, run: 0, hidden: s.hidden };
  const d = at - s.y;
  if (!d) return s;
  const run = Math.sign(d) === Math.sign(s.run) ? s.run + d : d;
  const hidden = run >= HIDE_AFTER ? true : run <= -SHOW_AFTER ? false : s.hidden;
  return { y: at, shape, run, hidden };
}
