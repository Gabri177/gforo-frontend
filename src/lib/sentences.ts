/**
 * 段评：在排好版的正文里找到引的那一句。和后端的 QuoteCheck 一样，只比字和数字，标点、空格和换行都不管。
 */
const LETTER = /[\p{L}\p{N}]/u;
export const QUOTE_MAX = 200;

export const lettersOf = (text: string) => [...text].filter((char) => LETTER.test(char)).join("").toLowerCase();

/** 盖住的剧透、按钮上的字和代码右上角的按钮都不算正文。 */
const SKIP = ".spoiler:not([data-open]) .spoiler-inside, button, [data-no-quote]";

type Spot = { node: Text; at: number; size: number };
/** 正文里每个字在哪个节点的第几格。 */
function spotsIn(root: Element): { letters: string; spots: Spot[] } {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (node) => (node.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let letters = "";
  const spots: Spot[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    let at = 0;
    for (const char of node.data) {
      if (LETTER.test(char)) {
        const low = char.toLowerCase();
        letters += low;
        // 有的字变成小写后会变长，每一格都要对得上
        for (let i = 0; i < low.length; i++) spots.push({ node, at, size: char.length });
      }
      at += char.length;
    }
  }
  return { letters, spots };
}

/** 几句话各在正文的哪里，找不到的是 null（多半是后来改过了）。 */
export function findSentences(root: Element, quotes: string[]): (Range | null)[] {
  const { letters, spots } = spotsIn(root);
  return quotes.map((quote) => {
    const wanted = lettersOf(quote);
    const from = wanted ? letters.indexOf(wanted) : -1;
    if (from < 0) return null;
    const [first, last] = [spots[from], spots[from + wanted.length - 1]];
    const range = document.createRange();
    range.setStart(first.node, first.at);
    range.setEnd(last.node, last.at + last.size);
    return range;
  });
}
