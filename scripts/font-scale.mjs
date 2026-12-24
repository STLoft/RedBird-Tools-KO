/**
 * 构建时让红鸟自己界面的字号、留白、按钮高度跟着「红鸟界面字号」变（韩文版新增）。
 *   字号        13px → calc(13px * var(--rbt-fs, 1))
 *   留白、高度   8px → calc(8px * var(--rbt-sp, 1))
 * --rbt-fs 是选的比例；--rbt-sp 只在缩小时跟着变，放大时留在 1（放大时留白也变大会挤掉文字）。
 * 源文件不改，合并原版更新时不会冲突。没调过时两个变量都不存在，效果和原来一样。
 *
 * 不换的：美化（look.css），以及聊天正文、输入栏、快捷回复、酒馆的通知——它们跟着酒馆的字体大小走。
 */
const PX = /^(\d*\.?\d+)px$/;
const KEEP = /#chat\b|\.mes\b|\.mes_|\.mesAvatarWrapper|\.rbt-mes|custom-rbt-think|TH-streaming|#send_form|#qr--|#toast-container/;
const INPUT = /\b(?:input|textarea|select)\b/;
/** 酒馆自己的元素（用 id 选的）和字号按钮本身：留白不动 */
const KEEP_SPACE = /#(?!rbt)[a-z_]|\.rbt-fs(?![\w-])/i;
const SPACE = /^(?:padding|margin|gap|row-gap|column-gap)(?:-|$)/;

export function scaleFont(value, selector) {
  const m = PX.exec(value.trim());
  if (!m || KEEP.test(selector)) return value;
  const scaled = `calc(${m[1]}px * var(--rbt-fs, 1))`;
  // iPhone 上输入框小于 16px，点进去会自动放大页面：--rbt-in-min 只在 iPhone / iPad 上设成 16px（fontSize.ts）
  return Number(m[1]) >= 16 && INPUT.test(selector) ? `max(var(--rbt-in-min, 0px), ${scaled})` : scaled;
}

/** square：同一条规则里宽高一样（图标按钮、头像），宽度也要一起变 */
export function scaleSpace(prop, value, selector, square = false) {
  if (KEEP.test(selector) || KEEP_SPACE.test(selector) || /\b(?:calc|min|max|clamp)\(/.test(value)) return value;
  if (SPACE.test(prop)) {
    // 1–2px 是对齐用的，不动
    return value.replace(/(-?\d*\.?\d+)px/g, (all, n) => (Math.abs(Number(n)) < 3 ? all : `calc(${n}px * var(--rbt-sp, 1))`));
  }
  const m = PX.exec(value.trim());
  const n = m ? Number(m[1]) : 0;
  // 26px 以下是开关、圆点、图标；64px 以上是图片、大块布局
  if (n < 26 || n > 64) return value;
  if (/^(?:min-)?height$/.test(prop) || (square && /^(?:min-)?width$/.test(prop))) return `max(24px, calc(${n}px * var(--rbt-sp, 1)))`;
  return value;
}

/** 强调色底上的白字：选「主题色」时底色可能很浅，字要能换成深色（见 src/core/themeAccent.ts） */
const ON_ACCENT = /^(?:var\(--(?:rbd-)?accent[,)]|color-mix\(in srgb, var\(--(?:rbd-)?accent[,)].*\b8\d%, #fff\)$)/;
export function onAccent(color, backgrounds) {
  // 强调色的字（链接）：浅色主题色直接当字看不清，用调深过的
  if (/^var\(--(?:rbd-)?accent(?:,[^()]*)?\)$/.test(color)) return `var(--rbd-accent-ink, ${color})`;
  return color === '#fff' && backgrounds.some((b) => ON_ACCENT.test(b)) ? 'var(--rbd-on-accent, #fff)' : color;
}

export default function fontScale() {
  return {
    postcssPlugin: 'rbt-font-scale',
    Once(root) {
      if (/[\\/]look\.css/.test(root.source?.input?.file ?? '')) return;
      root.walkRules((rule) => {
        const own = rule.nodes.filter((x) => x.type === 'decl');
        const heights = new Set(own.filter((x) => /^(?:min-)?height$/.test(x.prop)).map((x) => x.value));
        const squares = new Set(own.filter((x) => /^(?:min-)?width$/.test(x.prop) && heights.has(x.value)));
        const bgs = own.filter((x) => /^background(?:-color)?$/.test(x.prop)).map((x) => x.value);
        for (const d of own) {
          if (d.prop === 'font-size') d.value = scaleFont(d.value, rule.selector);
          else if (d.prop === 'color') d.value = onAccent(d.value, bgs);
          else if (!d.prop.startsWith('--')) d.value = scaleSpace(d.prop, d.value, rule.selector, squares.has(d));
        }
      });
    },
  };
}
fontScale.postcss = true;
