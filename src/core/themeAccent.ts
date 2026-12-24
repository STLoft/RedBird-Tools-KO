/**
 * 强调色「主题色」（韩文版新增）：用现在这套酒馆主题的引号颜色。
 * 半透明的叠在面板底色上算成实色；和面板几乎同色时按钮会看不见，改用正文颜色。
 */
type Rgb = readonly number[];

/** accent 底色；on 底色上的字；ink 直接写在面板上的强调色字（链接） */
export interface ThemeAccent { accent: string; on: string; ink: string }

export function pickThemeAccent(quote: Rgb | null, text: Rgb | null, panel: Rgb | null, contrast: (a: number[], b: number[]) => number): ThemeAccent | null {
  const bg = panel ? panel.slice(0, 3) : null;
  const solid = (c: Rgb | null): number[] | null => {
    if (!c) return null;
    const a = c[3] ?? 1;
    return c.slice(0, 3).map((x, i) => Math.round(bg ? x * a + bg[i] * (1 - a) : x));
  };
  const visible = (c: number[] | null): c is number[] => !!c && (!bg || contrast(c, bg) >= 1.5);
  const c = [solid(quote), solid(text)].find(visible);
  if (!c) return null;
  // 按钮上的字：白字看得清就用白字，底色太浅时换成深色字
  const accent = `rgb(${c.join(', ')})`;
  // 链接这类小字：和面板对比不够 4.5:1 时，一点点往正文颜色靠
  const to = solid(text);
  let ink = c;
  if (bg && to) for (let a = 0.9; a > -0.05 && contrast(ink, bg) < 4.5; a -= 0.1) ink = c.map((x, i) => Math.round(x * a + to[i] * (1 - a)));
  return { accent, ink: `rgb(${ink.join(', ')})`, on: contrast(c, [255, 255, 255]) >= 3 ? '#fff' : '#1d1d1f' };
}
