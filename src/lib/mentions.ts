import type { Author } from "./api/types";

/** 能被 @ 的名字，和后端一致。注册时用了别的符号的人 @ 不到。 */
export const MENTIONABLE = /^[\p{L}\p{N}_-]{1,20}$/u;
const AT = /(^|[^A-Za-z0-9_@/.])@([\p{L}\p{N}_-]{1,20})/gu;

/** 把一段文字按 @ 到的人切开。名字后面常常直接接着中文，所以从最长的开始试。 */
export function splitMentions(text: string, people: Author[] | null | undefined): (string | Author)[] {
  if (!people?.length || !text.includes("@")) return [text];
  const known = new Map(people.map((person) => [person.username.toLowerCase(), person]));
  const parts: (string | Author)[] = [];
  let done = 0;
  for (const match of text.matchAll(AT)) {
    const start = match.index + match[1].length;
    for (let length = match[2].length; length > 0; length--) {
      const person = known.get(match[2].slice(0, length).toLowerCase());
      if (!person) continue;
      if (start > done) parts.push(text.slice(done, start));
      parts.push(person);
      done = start + 1 + length;
      break;
    }
  }
  if (done < text.length) parts.push(text.slice(done));
  return parts;
}
