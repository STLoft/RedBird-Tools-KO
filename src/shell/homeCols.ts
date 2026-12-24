/**
 * 首页大图一行最多几张（韩文版新增，原版没有）。0 = 自动，和原版一样按宽度排。
 * 电脑和手机分开记，存在这台设备上，和排序、大图 / 列表一样。
 * 放不下时会少于选的张数，卡片不会挤得太小（shell.css「.rbt-home-grid.cols」）。
 */
const KEY = { wide: 'rbt-shell-char-cols', phone: 'rbt-shell-char-cols-phone' };
const CHOICES = { wide: [3, 4, 5, 6, 7, 8], phone: [1, 2, 3, 4] };

const kind = (phone: boolean): 'wide' | 'phone' => (phone ? 'phone' : 'wide');

export const colChoices = (phone: boolean): number[] => CHOICES[kind(phone)];

export function readCols(phone: boolean): number {
  try {
    const v = Number(localStorage.getItem(KEY[kind(phone)]));
    return colChoices(phone).includes(v) ? v : 0;
  } catch { return 0; }
}

export function saveCols(phone: boolean, v: number): void {
  try {
    if (v) localStorage.setItem(KEY[kind(phone)], String(v));
    else localStorage.removeItem(KEY[kind(phone)]);
  } catch { /* 存不下就算了 */ }
}
