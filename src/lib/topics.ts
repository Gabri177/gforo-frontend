/** 正文里的 #话题。规则和后端的 Topics.java 一致，改一边要改两边。 */

/** 话题最长几个字。连着写了更长的一串，多半只是忘了空格，不当成话题。 */
const MAX_LENGTH = 30;
/** 一条内容最多算几个话题，再多的只是普通的字。 */
export const MAX_TOPICS = 10;
// 字、数字、下划线；英文里还可以有 Node.js、vue-router、C++ 这样的写法
const NAME = /(?:[\p{L}\p{M}\p{N}_]|(?<=[A-Za-z0-9])[.-](?=[A-Za-z0-9])|(?<=[A-Za-z0-9+])\+)+/uy;
/** 网址里、单词中间、## 标题的井号都不算 */
const NOT_BEFORE = /[A-Za-z0-9_/&#＃.=?\\]/;
/** #fff、#3b82f6 是颜色 */
const COLOR = /^(?=.*\d|(.)\1+$)(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const CODE_WORDS = new Set(["include", "define", "undef", "ifdef", "ifndef", "endif", "pragma"]);
/** 正在打的话题：井号到光标为止。编辑框用。 */
export const TYPING_TOPIC = /(?:^|[^A-Za-z0-9_/&#＃.=?\\])[#＃]([\p{L}\p{M}\p{N}_+.-]{0,30})$/u;

const isHash = (char: string | undefined) => char === "#" || char === "＃";

/** 大小写、全半角不同的算同一个。 */
export const topicKey = (name: string) => name.normalize("NFKC").toLowerCase();

/** 从第几个字开始的一串，能连成话题名字的那一截。 */
function nameAt(text: string, index: number): string {
  NAME.lastIndex = index;
  return NAME.exec(text)?.[0] ?? "";
}

/** 名字能不能当话题。 */
export const isTopic = (name: string) =>
  nameAt(name, 0) === name && /\p{L}/u.test(name) && Array.from(name).length <= MAX_LENGTH && topicKey(name).length <= 40 && !COLOR.test(name) && !CODE_WORDS.has(name);

export type TopicPart = { /** 不带井号 */ name: string; /** 原文里的样子 */ text: string };

/** 把一段文字按话题切开。seen 记着这条内容里已经有过哪些，超过上限的不再算。 */
export function splitTopics(text: string, seen = new Set<string>()): (string | TopicPart)[] {
  const parts: (string | TopicPart)[] = [];
  let done = 0;
  let end = -1; // 上一个话题在哪里结束，#露营#爬山 这样连着写也认
  for (let i = text.search(/[#＃]/); i >= 0 && i < text.length; i++) {
    if (!isHash(text[i]) || (i > 0 && i !== end && NOT_BEFORE.test(text[i - 1]))) continue;
    const name = nameAt(text, i + 1);
    if (!name || !isTopic(name)) continue;
    const key = topicKey(name);
    if (!seen.has(key) && seen.size >= MAX_TOPICS) continue;
    seen.add(key);
    end = i + 1 + name.length;
    // #话题# 后面那个井号也算它的
    const stop = isHash(text[end]) && !isHash(text[end + 1]) && !nameAt(text, end + 1) ? end + 1 : end;
    if (i > done) parts.push(text.slice(done, i));
    parts.push({ name, text: text.slice(i, stop) });
    done = stop;
    i = stop - 1;
  }
  if (done < text.length) parts.push(text.slice(done));
  return parts;
}

/** 搜索框里只写了一个话题时，返回它的名字。 */
export function onlyTopic(keyword: string): string | null {
  const word = keyword.trim();
  if (word.length < 2 || !isHash(word[0])) return null;
  const name = word.slice(1, isHash(word.at(-1)) ? -1 : undefined);
  return isTopic(name) ? name : null;
}

export const topicHref = (name: string) => `/search?${new URLSearchParams({ q: `#${name}` })}`;
