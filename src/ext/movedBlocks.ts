/**
 * 别的扩展把设置块挪走时的兼容（韩文版新增）。
 * Simple Extension 把两个设置容器里的块都搬到自己的列表里，加上自己的标题条和折叠样式。
 * 借来显示时先把它的样式类拿掉，还回去时原样加上；它自己的程序不改。
 */
/** 搬走的块上都有这个标记 */
export const MOVED = '[data-se-native-key]';
/** 包在设置外面的那一层：类名留着，不然它会再包一层 */
const KEEP = new Set(['se-panel-inset', 'se-native-custom-panel', 'se-ignore-native']);
const stripped = new Map<HTMLElement, [Element, string[]][]>();

/** 它为了折叠、收窄写在元素上的 !important：值对得上的才拿掉。它的界面再显示时会自己重新写 */
const ZERO = /^0(px)?$/;
const NARROW = /^calc\(100% - 16px\)$/;
const PAD = /^(0|9)(px)?$/;
const FORCED: Record<string, RegExp> = {
  height: ZERO, 'max-height': ZERO, 'min-height': ZERO, 'overflow-x': /^hidden$/, 'overflow-y': /^hidden$/,
  'margin-top': /^(0|4)(px)?$/, 'margin-bottom': /^(0|7)(px)?$/, 'margin-left': /^8px$/, 'margin-right': /^8px$/,
  'padding-top': PAD, 'padding-bottom': PAD, 'padding-left': PAD, 'padding-right': PAD,
  'border-top-width': ZERO, 'border-bottom-width': ZERO, width: NARROW, 'max-width': NARROW,
};

export function undress(block: HTMLElement): void {
  const saved = stripped.get(block) ?? [];
  for (const el of [block, ...block.querySelectorAll<HTMLElement>('*')]) {
    if (el.closest('.se-fixed-extension-header, .se-native-movebar')) continue;
    const cls = [...el.classList].filter((c) => c.startsWith('se-') && !KEEP.has(c));
    if (cls.length) { saved.push([el, cls]); el.classList.remove(...cls); }
    if (!el.style?.length) continue;
    for (const [k, v] of Object.entries(FORCED)) {
      if (el.style.getPropertyPriority(k) && v.test(el.style.getPropertyValue(k))) el.style.removeProperty(k);
    }
  }
  stripped.set(block, saved);
}

export function dress(block: HTMLElement): void {
  for (const [el, cls] of stripped.get(block) ?? []) el.classList.add(...cls);
  stripped.delete(block);
}
