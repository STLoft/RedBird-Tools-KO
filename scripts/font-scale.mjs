/**
 * 构建时把红鸟自己界面里的 `font-size: 13px` 换成 `calc(13px * var(--rbt-fs, 1))`（韩文版新增）。
 * 源文件不改，合并原版更新时不会冲突。没调字号时 --rbt-fs 不存在，效果和原来一样。
 *
 * 不换的：美化（look.css），以及聊天正文、输入栏、快捷回复、酒馆的通知——它们跟着酒馆的字体大小走。
 */
const PX = /^(\d*\.?\d+)px$/;
const KEEP = /#chat\b|\.mes\b|\.mes_|\.mesAvatarWrapper|\.rbt-mes|custom-rbt-think|TH-streaming|#send_form|#qr--|#toast-container/;
const INPUT = /\b(?:input|textarea|select)\b/;

export function scaleFont(value, selector) {
  const m = PX.exec(value.trim());
  if (!m || KEEP.test(selector)) return value;
  const scaled = `calc(${m[1]}px * var(--rbt-fs, 1))`;
  // iPhone 上输入框小于 16px，点进去会自动放大页面
  return Number(m[1]) >= 16 && INPUT.test(selector) ? `max(16px, ${scaled})` : scaled;
}

export default function fontScale() {
  return {
    postcssPlugin: 'rbt-font-scale',
    Once(root) {
      if (/[\\/]look\.css/.test(root.source?.input?.file ?? '')) return;
      root.walkDecls('font-size', (d) => { d.value = scaleFont(d.value, d.parent?.selector ?? ''); });
    },
  };
}
fontScale.postcss = true;
