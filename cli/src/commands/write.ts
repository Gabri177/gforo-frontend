import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Problem, toProblem, type Client, type Created, type Draft, type Message, type Outgoing } from "../core/index.ts";
import { bold, dim, join, lines, red, show, underline, type Shown } from "../text/style.ts";
import { w } from "../text/words.ts";
import { markdown } from "../view/markdown.ts";
import { boardNames } from "../view/posts.ts";
import type { Command } from "./command.ts";
import { connect } from "./connect.ts";
import { findBoard, findPost } from "./find.ts";
import { split, usage } from "./parse.ts";
import { plain } from "./say.ts";
import { ask, askText, confirm, good, json, mode, next, note, out, person, piped, progress, room, Unfinished } from "./terminal.ts";

/** 论坛自己也查，这里先查是为了不让人白等一趟 */
const MOST = { title: 50, post: 5000, reply: 2000, about: 500 };
const count = (text: string) => text.length;

/** 拖进来的文件：引号、反斜杠、file:// 都认；~ 是自己的家 */
export function droppedFiles(line: string): string[] {
  const real = (word: string) => (word.startsWith("file://") ? fileURLToPath(word) : word.replace(/^~(?=[/\\])/, process.env.HOME ?? "~"));
  const whole = line.trim();
  // 没有加引号、自己打的、中间有空格的路径
  if (whole && fs.existsSync(real(whole))) return [real(whole)];
  return split(whole).map(real);
}

/** 正文从哪里来：--text，或者后面的词，- 是从管道里读 */
export async function givenText(option: unknown, words: string[]): Promise<string | undefined> {
  const text = typeof option === "string" ? option : words.length ? words.join(" ") : undefined;
  return text === "-" ? (await piped()).trim() : text?.trim();
}

/** 发出去，等到有结果。断网时它自己一直试，按 Ctrl+C 内容也还在 */
export async function deliver(client: Client, draft: Draft | string, signal: AbortSignal): Promise<Created | Message> {
  const bar = progress(), { outbox } = client;
  let said = false, sending: Outgoing | undefined;
  const off = outbox.on("change", (item) => {
    if (item.id !== sending?.id) return;
    if (item.upload) bar.update(path.basename(item.upload.file), item.upload.sent, item.upload.total);
    else bar.end();
    if (item.why && item.state !== "failed" && !said) { said = true; note(show`  ${dim(w.retrying)}`); }
  });
  try {
    sending = typeof draft === "string" ? outbox.retry(draft)! : outbox.send(draft);
    for (let asked = false; ; asked = true) {
      try {
        return (await outbox.done(sending.id, { signal })).result!;
      } catch (error) {
        const why = toProblem(error);
        bar.end();
        // 连上的时候没打开这一项：请他点一下，接着发，不用重写
        if (why.code === "missing_scope" && !asked && person()) {
          await connect(client, { why, signal });
          sending = outbox.retry(sending.id)!;
          continue;
        }
        // 说清楚为什么没成就行了，留着下次再问只会更乱；断了的和取消的留着
        if (!["cancelled", "unreachable", "timeout", "unavailable", "busy", "server_error", "approval_needed", "not_connected", "rate_limited"].includes(why.code)) outbox.discard(sending.id);
        throw why;
      }
    }
  } finally {
    off();
    bar.end();
  }
}

/** 写到一半的帖子和回复，下次打开还在 */
type Kept = { kind: "post"; title: string; board?: number; text: string; files: string[] } | { kind: "reply"; post: number; text: string; files: string[] };
const keptFile = (client: Client) => path.join(client.folder, "draft.json");
function readKept(client: Client): Kept | null { try { return JSON.parse(fs.readFileSync(keptFile(client), "utf8")) as Kept; } catch { return null; } }
function keep(client: Client, kept: Kept | null) {
  if (!kept) return fs.rmSync(keptFile(client), { force: true });
  fs.writeFileSync(keptFile(client), JSON.stringify(kept), { mode: 0o600 });
}

async function askFiles(signal: AbortSignal, already: string[]): Promise<string[]> {
  const files = [...already];
  for (;;) {
    const answer = await ask(show`  ${files.length ? w.post.another : w.post.files}`, { signal });
    if (!answer) return files;
    for (const file of droppedFiles(answer)) {
      const problem = checkFile(file);
      if (problem) note(show`  ${red("✗")} ${lines(w.problems[problem]!({ file }))}`);
      else {
        files.push(file);
        note(show`  ${good(path.basename(file))}`);
      }
    }
  }
}
export function checkFile(file: string): "file_missing" | "file_is_folder" | "file_empty" | null {
  try {
    const { size, isDirectory } = { size: fs.statSync(file).size, isDirectory: fs.statSync(file).isDirectory() };
    return isDirectory ? "file_is_folder" : size === 0 ? "file_empty" : null;
  } catch {
    return "file_missing";
  }
}
function checked(files: string[] | undefined): string[] {
  for (const file of files ?? []) {
    const problem = checkFile(file);
    if (problem) throw new Problem(problem, { what: file });
  }
  return files ?? [];
}

const box = (title: Shown | null, text: string, files: string[], site: string): Shown => join([
  title && show`  ${dim("│")} ${title}`,
  text && markdown(text, { site, room: room(), before: show`  ${dim("│")} `, spoilers: true }),
  ...files.map((file) => show`  ${dim("│")} ${dim("+")} ${path.basename(file)}`),
]);

export const post: Command = {
  name: "post", also: ["发帖", "发", "new"], group: "write",
  options: { board: "text", text: "text", file: "file" },
  examples: [{ zh: "post", en: "post" }, { zh: "post \"周末去看海\" --board 旅行 --file 海.jpg", en: "post \"Off to the sea\" --board Travel --file sea.jpg" }, { zh: "post \"日报\" --board 1 --text - < 日报.md", en: "post \"Notes\" --board 1 --text - < notes.md" }],
  async run({ client, words, options, signal }) {
    let title = words[0]?.trim() ?? "", text = await givenText(options.text, words.slice(1)) ?? "", files = checked(options.file as string[] | undefined);
    let board = typeof options.board === "string" ? await findBoard(client, options.board, signal) : undefined;
    // 人只打了 post，或者只写了标题：一样一样问
    const asking = person() && !text && !files.length;
    if (!title && !person()) throw usage(w.post.needTitle);
    if (!text && !files.length && !person()) throw usage(w.post.needText);
    if (asking && !title) {
      const kept = readKept(client);
      if (kept?.kind === "post") {
        if (await confirm(show`  ${w.post.draft(kept.title || w.post.noTitle)}`)) {
          ({ title, text, files } = kept);
          board ??= (await client.boards({ signal })).find(({ id }) => id === kept.board);
          if (text) note(show`\n${box(null, text, files, client.site)}\n`);
        } else keep(client, null);
      }
    }
    try {
      while (!title || count(title) > MOST.title) {
        if (title) note(show`  ${w.post.titleLong(count(title), MOST.title)}`);
        if (!person()) throw usage(title ? w.post.titleLong(count(title), MOST.title) : w.post.needTitle);
        title = await ask(show`  ${w.post.title}`, { signal });
      }
      board ??= await findBoard(client, undefined, signal);
      while (asking && !text) {
        text = await askText(show`\n  ${w.post.content}`, signal);
        files = await askFiles(signal, files);
        if (!text && !files.length) plain(w.usage.empty);
        else break;
      }
      if (count(text) > MOST.post) throw usage(w.post.textLong(count(text), MOST.post));
      if (person() && !mode.yes) {
        note(show`\n  ${w.post.preview}\n\n${box(bold(title), text, files, client.site)}\n\n  ${dim(board.anonymous ? w.post.publicAnon(board.name) : w.post.publicAs(board.name))}`);
        if (!(await confirm(show`  ${w.post.ask}`))) {
          keep(client, { kind: "post", title, board: board.id, text, files });
          note(show`  ${w.nothingSent} ${w.post.kept}`);
          return next([w.help.commands.post!, "post"]);
        }
      }
    } catch (error) {
      if (toProblem(error).code === "cancelled" && person() && (title || text)) {
        if (error instanceof Unfinished) text = text ? `${text}\n${error.text}` : error.text;
        keep(client, { kind: "post", title, board: board?.id, text, files });
        note(show`  ${w.post.kept}`);
      }
      throw error;
    }
    const made = await deliver(client, { kind: "post", boardId: board.id, title, content: text, files }, signal) as Created;
    keep(client, null);
    finish(client, made, made.id, w.post.done);
  },
};

function finish(client: Client, made: Created, postNumber: number, words: string) {
  const url = made.url.startsWith("/") ? client.site + made.url : made.url;
  if (mode.json) return json({ ...made, url });
  note(show`  ${good(words)}`);
  out(show`  ${underline(url)}`);
  next([w.post.see, `read ${postNumber}`]);
}

export const reply: Command = {
  name: "reply", also: ["回复", "回", "comment", "answer"], group: "write",
  options: { text: "text", file: "file", to: "number", quote: "text" },
  examples: [{ zh: "reply 128 我也想去", en: "reply 128 Count me in" }, { zh: "reply 128 --to 7051 好的", en: "reply 128 --to 7051 Sure" }],
  async run({ client, words, options, signal }) {
    const id = await findPost(client, words[0], w.reply.which, signal), files = checked(options.file as string[] | undefined);
    let text = await givenText(options.text, words.slice(1)) ?? "";
    const to = options.to as number | undefined, quote = options.quote as string | undefined, most = to !== undefined || quote ? MOST.about : MOST.reply;
    if (!text && !files.length && !person()) throw usage(w.reply.needText);
    // 先看看这个帖子在不在、能不能回，别让人白写
    const target = person() && !mode.yes ? await client.post(id, { size: 1, signal }) : null;
    if (target?.locked) throw new Problem("post_locked");
    try {
      if (!text && !files.length) {
        const kept = readKept(client);
        if (kept?.kind === "reply" && kept.post === id && await confirm(show`  ${w.post.draft(kept.text.split("\n")[0]!.slice(0, 20))}`)) text = kept.text;
        while (!text) {
          text = await askText(show`\n  ${bold(target?.title ?? "")}\n  ${w.reply.content}`, signal);
          if (!text) plain(w.usage.empty);
        }
      }
      if (count(text) > most) throw usage(w.post.textLong(count(text), most));
      if (target) {
        note(show`\n  ${w.reply.preview(target.title)}\n\n${box(quote ? dim(`“${quote}”`) : null, text, files, client.site)}\n`);
        if (!(await confirm(show`  ${w.post.ask}`))) {
          keep(client, { kind: "reply", post: id, text, files });
          return note(show`  ${w.nothingSent}`);
        }
      }
    } catch (error) {
      if (toProblem(error).code === "cancelled" && person() && (text || error instanceof Unfinished)) {
        keep(client, { kind: "reply", post: id, text: error instanceof Unfinished ? error.text : text, files });
        note(show`  ${w.post.kept.replace("post", `reply ${id}`)}`);
      }
      throw error;
    }
    const made = await deliver(client, { kind: "reply", postId: id, content: text, to, quote, files }, signal) as Created;
    if (readKept(client)?.kind === "reply") keep(client, null);
    finish(client, made, id, w.reply.done);
  },
};

export const like: Command = {
  name: "like", also: ["赞", "点赞"], group: "write",
  options: { reply: "number", undo: "flag" },
  examples: [{ zh: "like 128", en: "like 128" }, { zh: "like --reply 7051", en: "like --reply 7051" }, { zh: "like 128 --undo", en: "like 128 --undo" }],
  async run({ client, words, options, signal }) {
    const reply = options.reply as number | undefined, on = !options.undo;
    const what = reply !== undefined ? { reply } : { post: await findPost(client, words[0], w.like.which, signal) };
    await client.like(what, on, { signal });
    if (mode.json) return json({ ...what, liked: on });
    out(show`  ${good(on ? w.like.done : w.like.undone)}`);
    if (on) next([w.like.undo, `like ${"post" in what ? what.post : `--reply ${what.reply}`} --undo`]);
  },
};

/** 上次没发完的，用一行说是什么 */
export async function describe(client: Client, { draft }: Outgoing): Promise<Shown> {
  const text = (draft.kind === "post" ? draft.title : draft.content).replace(/\s+/g, " ");
  const where = draft.kind === "post" ? boardNames(await client.boards().catch(() => [])).get(draft.boardId) : draft.kind === "reply" ? `#${draft.postId}` : (await client.person(draft.userId).catch(() => null))?.name;
  return show`${bold([...text].slice(0, 40).join("") || path.basename(draft.files?.[0] ?? ""))}${where ? show`  ${dim(`→ ${where}`)}` : null}`;
}
