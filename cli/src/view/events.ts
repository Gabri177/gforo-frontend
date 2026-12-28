import type { LiveEvent, Message, Notice } from "../core/index.ts";
import { bold, cyan, dim, fit, green, indent, join, lines, magenta, show, type Shown } from "../text/style.ts";
import { clock } from "../text/time.ts";
import { w } from "../text/words.ts";
import { markdown } from "./markdown.ts";
import { nameOf } from "./people.ts";

/** 同一条回复会来两次：一次是关注的帖子有新回复，一次是给自己的通知。只显示先来的那次 */
export class Once {
  private readonly replies = new Set<number>();
  first(event: LiveEvent): boolean {
    const reply = event.type === "reply" ? event.data.id : event.type === "notification" ? event.data.replyId : null;
    if (reply === null) return true;
    if (this.replies.has(reply) && (event.type === "reply" || event.type === "notification" && ["reply", "mention", "quote", "followed_post_reply"].includes(event.data.type))) return false;
    this.replies.add(reply);
    return true;
  }
}

/** hint：接着该打什么，给一个命令，前面要不要写 gforo 由外面定 */
export type Look = { room: number; site: string; hint: (command: string) => Shown };
/** 能直接写进命令里的名字，有空格的加引号 */
export const asWord = (name: string): string => (/^[\p{L}\p{N}_.-]+$/u.test(name) ? name : `"${name.replace(/["\\$`]/g, "")}"`);

export const noticeText = (notice: Notice): string => w.notice[notice.type] ?? w.notice.other!;
/** 名字放在前面的那几种，“阿哲 回复了你”。别的是论坛自己说的 */
const BY_SOMEONE = ["reply", "mention", "quote", "like", "reaction", "follow", "friend", "followed_post_reply", "message"];
function noticeLine(notice: Notice, { room, hint }: Look, fresh = false): Shown {
  const from = notice.from && BY_SOMEONE.includes(notice.type) ? show`${bold(nameOf(notice.from))} ` : null;
  // 回应的内容是一个代号
  const said = notice.type === "reaction" && notice.text ? w.reactions[notice.text] ?? notice.text : notice.text, text = said && indent(lines(said), room, show`    `);
  return join([
    indent(show`${cyan("·")} ${from}${noticeText(notice)}${notice.postTitle ? show` ${dim("“")}${notice.postTitle}${dim("”")}` : null}  ${dim(clock(notice.createdAt))}${fresh ? show`  ${green(w.notices.fresh)}` : null}`, room, show`    `, { first: show`  ` }),
    text,
    notice.postId && show`    ${dim("→")} ${hint(`read ${notice.postId}`)}`,
  ]);
}

/** 一件事怎么显示。私信写全，别的一行说完 */
export function eventView(event: LiveEvent, { room, site, hint }: Look): Shown {
  if (event.type === "notification") return noticeLine(event.data, { room, site, hint });
  if (event.type === "message") {
    const { from, message } = event.data;
    return join([
      show`  ${magenta("◆")} ${bold(nameOf(from))}  ${dim(clock(message.createdAt))}`,
      markdown(message.content, { site, room, before: show`    ` }),
      from.username && show`    ${dim("→")} ${hint(`chat ${asWord(from.username)}`)}`,
    ]);
  }
  const { data } = event, post = event.type === "post";
  const title = post ? event.data.title : event.data.postTitle, text = post ? event.data.excerpt : event.data.content, id = post ? event.data.id : event.data.postId;
  return join([
    indent(show`${cyan("·")} ${dim(post ? w.watch.post : w.watch.reply)} ${bold(title)}  ${dim(`${nameOf(data.author)} ${clock(data.createdAt)}`)}`, room, show`    `, { first: show`  ` }),
    text && show`    ${fit(text, room - 4)}`,
    show`    ${dim("→")} ${hint(`read ${id}`)}`,
  ]);
}

export function noticeList(items: Notice[], look: Look): Shown {
  return join(items.map((item) => noticeLine(item, look, !item.read)));
}

/** 聊天里的一条，自己的和对方的颜色不同。短的写在一行上，长的另起一行 */
export function messageView(message: Message, name: string, { room, site }: Pick<Look, "room" | "site">): Shown {
  const head = show`  ${bold(message.mine ? cyan(w.me) : magenta(name))} ${dim(clock(message.createdAt))}  `, wide = room - head.width;
  const beside = wide > 8 ? markdown(message.content, { site, room: wide, before: show`` }) : null;
  return beside && !beside.text.includes("\n") && beside.width <= wide ? show`${head}${beside}` : join([head, markdown(message.content, { site, room, before: show`    ` })]);
}
