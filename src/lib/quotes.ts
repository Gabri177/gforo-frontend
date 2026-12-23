/** 正文里引用的帖子写成 [标题](/post/编号)，后面可以带 ?reply= 或 #f- 指到某一层。 */
const PATH = "/post/(\\d{1,15})(?![\\w/-])(?:[?#][\\w=&%#-]*)?";
const QUOTED = new RegExp(`(?<!!)\\[([^\\]\\n]+)\\]\\((${PATH})\\)`, "g");
const QUOTED_HREF = new RegExp(`^${PATH}$`);

export type Quoted = { start: number; end: number; href: string; name: string; id: number };
export const quotesIn = (text: string): Quoted[] => Array.from(text.matchAll(QUOTED), (match) => ({
  start: match.index, end: match.index + match[0].length, href: match[2], name: match[1], id: Number(match[3]),
}));

/** 完整网址里属于这个网站的帖子。origin 像 https://gforo.com；前面可能有语言。 */
const siteLink = (origin: string) => new RegExp(`${origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:/(?:zh|en))?(${PATH})`, "gi");

/** 链接指向站内的帖子时，返回站内的地址和编号。 */
export function quotedPost(href: string, origin?: string): { href: string; id: number } | null {
  const path = origin && href.startsWith(origin) ? href.slice(origin.length).replace(/^\/(?:zh|en)(?=\/)/, "") : href;
  const id = Number(QUOTED_HREF.exec(path)?.[1]);
  return id > 0 ? { href: path, id } : null;
}

/** 这些正文里一共提到了哪些帖子。 */
export function quotedIds(texts: (string | null | undefined)[], origin?: string): number[] {
  const ids = new Set<number>();
  for (const text of texts) {
    if (!text?.includes("/post/")) continue;
    quotesIn(text).forEach(({ id }) => ids.add(id));
    if (origin) for (const match of text.matchAll(siteLink(origin))) ids.add(Number(match[2]));
  }
  ids.delete(0);
  return [...ids];
}

/** 标题里的符号会被当成排版，换成样子差不多的全角。@ 也换，不然引用一下就通知了标题里提到的人。 */
const WIDE: Record<string, string> = { "[": "【", "]": "】", "`": "｀" };
const safeName = (title: string) => title.replace(/[[\]\\`*_<>~|@]/g, (mark) => WIDE[mark] ?? String.fromCharCode(mark.charCodeAt(0) + 0xfee0)).trim();
export const quoteMarkdown = (id: number, title: string, href = `/post/${id}`) => `[${safeName(title) || id}](${href})`;

/** 把贴进来的完整网址换成引用。已经写在 [字](网址) 里的，只把网址变短。 */
export const shortenLinks = (text: string, origin: string, name: (id: number) => string): string => {
  const link = siteLink(origin);
  return text.replace(new RegExp(`(\\]\\()?${link.source}`, "gi"), (_, inside: string | undefined, href: string, id: string) => inside ? `${inside}${href}` : quoteMarkdown(Number(id), name(Number(id)), href));
};
