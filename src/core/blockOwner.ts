/**
 * 名字对不上的设置块，看它的 id 和 class 写在哪个扩展的文件里（韩文版新增）。这里只算结果，读文件在 ext/blockOwners.ts。
 */
/** 酒馆和图标库的，谁都在用 */
const COMMON = /^(?:inline-drawer|fa-|menu_|text_pole|checkbox_label|flex|margin|padding|wide|width|justify|align|note-link|right_menu|range-block|neutral_range|interactable|se-|rbt-|select2)/;
/** 像扩展自己起的名字：带连字符或下划线，或者大小写混着 */
const OWN = /[-_]|[a-z][A-Z]/;
export const tokensOf = (names: string[]): string[] => [...new Set(names)].filter((x) => x.length >= 5 && OWN.test(x) && !COMMON.test(x)).slice(0, 40);

/** 文件里出现了 wanted 里的哪几个：要整个名字一样，不是别的名字的一截 */
export function namesIn(text: string, wanted: ReadonlySet<string>): Set<string> {
  const hit = new Set<string>();
  for (const w of wanted) {
    for (let i = text.indexOf(w); i >= 0; i = text.indexOf(w, i + 1)) {
      if (/[\w-]/.test(text[i - 1] ?? '') || /[\w-]/.test(text[i + w.length] ?? '')) continue;
      hit.add(w);
      break;
    }
  }
  return hit;
}

/**
 * 写着最多的那个扩展是主人。别的扩展也可能提到一两个（专门适配它的），所以：
 * 至少对上两个（块里一共只有一个名字时一个就够），而且要明显比第二名多。说不准是 null，照旧写「没认出」。
 */
export function pickOwner(tokens: string[], found: ReadonlyMap<string, ReadonlySet<string>>): string | null {
  const score = [...found].map(([key, set]) => [key, tokens.filter((x) => set.has(x)).length] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const [first, second] = score;
  if (!first || first[1] < Math.min(2, tokens.length)) return null;
  return second && first[1] < second[1] * 1.5 ? null : first[0];
}

/** 入口文件直接引用的同一个扩展里的文件（./settings.js、./templates.js） */
export const importsIn = (text: string): string[] => [...new Set([...text.matchAll(/(?:from|import)\s*\(?\s*['"](\.\/[^'"?]+\.m?js(?:\?[^'"]*)?)['"]/g)].map((m) => m[1].slice(2)))].slice(0, 30);
