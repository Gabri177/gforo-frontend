import path from "node:path";
import { Problem, toProblem, type Client, type Friend, type Message, type Page, type User } from "../core/index.ts";
import { bold, dim, join, lines, red, show } from "../text/style.ts";
import { w } from "../text/words.ts";
import { asWord, eventView, messageView } from "../view/events.ts";
import { nameOf } from "../view/people.ts";
import { friendList } from "../view/posts.ts";
import type { Command } from "./command.ts";
import { findPerson, pickFriend } from "./find.ts";
import { usage } from "./parse.ts";
import { sentence } from "./say.ts";
import { ask, good, hint, json, mode, next, note, out, person, ring, room, typing } from "./terminal.ts";
import { checkFile, deliver, droppedFiles, givenText } from "./write.ts";

async function everyone(load: (page: number) => Promise<Page<Friend>>): Promise<Friend[]> {
  const all: Friend[] = [];
  for (let page = 1; page <= 10; page++) {
    const { items, total } = await load(page);
    all.push(...items);
    if (!items.length || all.length >= total) break;
  }
  return all;
}

export const friends: Command = {
  name: "friends", also: ["好友", "friend"], group: "people", options: {},
  examples: [{ zh: "friends", en: "friends" }, { zh: "friends add 阿哲", en: "friends add mochi" }],
  async run({ client, words, signal }) {
    if (/^(add|follow|加|关注)$/i.test(words[0] ?? "")) return follow(client, words.slice(1).join(" "), signal);
    if (words[0]) throw usage(`${w.usage.command(`friends ${words[0]}`)} ${w.usage.meant(`friends add ${words[0]}`)}`);
    const [mine, waiting] = await Promise.all([everyone((page) => client.friends({ page, size: 50, signal })), client.waiting({ size: 20, signal })]);
    if (mode.json) return json({ friends: mine, waiting: waiting.items });
    out(mine.length ? friendList(mine) : show`  ${w.friends.none}`);
    if (waiting.items.length) {
      note(show`\n  ${bold(w.friends.waiting(waiting.total))}`);
      out(join(waiting.items.map(({ user }) => show`  ${nameOf(user)}  ${dim("→")} ${hint(`friends add ${asWord(user.username ?? "")}`)}`)));
    }
    const first = mine[0]?.user.username;
    next(!!first && [w.friends.chat, `chat ${asWord(first)}`], [w.friends.add, "friends add"]);
  },
};
async function follow(client: Client, given: string, signal: AbortSignal) {
  let wanted = given;
  while (!wanted) {
    if (!person()) throw usage(w.usage.missing(w.help.args.chat!));
    wanted = await ask(show`  ${w.friends.who}`, { signal });
  }
  const user = await findPerson(client, wanted, false, signal), before = await client.person(user.id, { signal });
  if (!before.friend) await client.follow({ user: user.id }, true, { signal });
  const { friend } = before.friend ? before : await client.person(user.id, { signal });
  if (mode.json) return json({ user, following: true, friend });
  const name = nameOf(user);
  out(show`  ${before.friend ? lines(w.friends.already(name)) : good(friend ? w.friends.became(name) : w.friends.followed(name))}`);
  if (friend) next([w.friends.chat, `chat ${asWord(user.username ?? "")}`]);
}

const MOST = 500;
export const chat: Command = {
  name: "chat", also: ["聊", "聊天", "私信", "message", "msg", "dm"], group: "people",
  options: { text: "text", file: "file" },
  examples: [{ zh: "chat 阿哲", en: "chat mochi" }, { zh: "chat 阿哲 晚上见", en: "chat mochi See you tonight" }, { zh: "chat 阿哲 --file 照片.jpg", en: "chat mochi --file photo.jpg" }],
  async run({ client, words, options, signal, screen }) {
    const text = await givenText(options.text, words.slice(1)), files = options.file as string[] | undefined;
    if ((text?.length ?? 0) > MOST) throw usage(w.chat.long(text!.length, MOST));
    for (const file of files ?? []) {
      const problem = checkFile(file);
      if (problem) throw new Problem(problem, { what: file });
    }
    const user = words[0] ? await findPerson(client, words[0], true, signal) : await pickFriend(client, signal);
    if (text || files?.length) {
      const sent = await deliver(client, { kind: "message", userId: user.id, content: text ?? "", files }, signal);
      if (mode.json) return json(sent);
      out(show`  ${good(w.chat.sent(nameOf(user)))}`);
      return next([w.chat.reply, `chat ${asWord(user.username ?? "")}`]);
    }
    if (screen && await screen(user.id)) return;
    const history = await client.history(user.id, { size: person() ? 20 : 50, signal });
    if (mode.json) return json(history);
    if (!person()) return out(join(history.items.slice().reverse().map((message) => messageView(message, nameOf(user), { room: room(), site: client.site }))));
    return talk(client, user, history.items, signal);
  },
};

/** 一行一行的聊天，给太小或不支持全屏的终端用 */
async function talk(client: Client, user: User & { id: number }, history: Message[], signal: AbortSignal) {
  const { live, outbox } = client, name = nameOf(user), say = (message: Message) => out(messageView(message, name, { room: room(), site: client.site }));
  const bad = (text: string) => note(show`  ${red("✗")} ${lines(text)}`), oldFirst = (items: Message[]) => items.slice().reverse();
  note(show`\n  ${bold(w.chat.with(name))}\n  ${dim(w.chat.how)}\n`);
  if (history.length) oldFirst(history).forEach(say);
  else note(show`  ${dim(w.chat.first)}`);
  const read = () => { client.readConversation(user.id).catch(() => {}); };
  live.shownMessages(history.map(({ id }) => id));
  read();

  let oldest = history.at(-1)?.id, lost = false, question: ((answer: string) => void) | null = null;
  const known = new Set(history.map(({ id }) => id)), failed: string[] = [];
  const offs = [
    live.on("event", (event, { missed }) => {
      if (event.type !== "message") return;
      const { message, from } = event.data;
      if (from.id === user.id) {
        if (!known.has(message.id)) say(message);
        known.add(message.id);
        read();
      } else out(eventView(event, { room: room(), site: client.site, hint }));
      live.shown(event);
      if (!missed) ring();
    }),
    live.on("state", (state) => {
      if (state.is === "retrying" && !lost) { lost = true; note(show`  ${dim(w.chat.lost)}`); }
      if (state.is === "on" && lost) { lost = false; note(show`  ${dim(w.chat.back)}`); }
      if (state.is === "stopped") bad(sentence(state.why));
    }),
    outbox.on("change", (item) => {
      if (item.draft.kind !== "message" || item.draft.userId !== user.id) return;
      if (item.state === "sent" && item.draft.files?.length) say(item.result as Message);
      if (item.state !== "failed") return;
      failed.push(item.id);
      bad(`${w.chat.failed}: ${sentence(item.why!)} ${w.chat.retry}`);
    }),
  ];
  const send = (content: string, files?: string[]) => {
    const item = outbox.send({ kind: "message", userId: user.id, content, files });
    // 自己打的马上显示，不等论坛回答；没发成会另外说
    if (files?.length) note(show`  ${dim(w.upload.sending(files.map((file) => path.basename(file)).join(", ")))}`);
    else say({ id: 0, from: 0, to: user.id, content, createdAt: new Date(item.at).toISOString(), mine: true, via: null });
  };
  const sure = (text: string, then: () => void) => {
    note(show`  ${text}`);
    question = (answer) => { if (!/^(n|no|不)/i.test(answer)) then(); };
  };
  const sendFiles = (files: string[]) => {
    for (const file of files) {
      const problem = checkFile(file);
      if (problem) return bad(w.problems[problem]!({ file }));
    }
    send("", files);
  };
  const older = async () => {
    try {
      const { items } = await client.history(user.id, { before: oldest, size: 20, signal });
      oldest = items.at(-1)?.id ?? oldest;
      oldFirst(items).forEach(say);
    } catch (error) {
      bad(sentence(toProblem(error)));
    }
  };

  const input = typing(show`  > `, (line, pasted) => {
    if (question) {
      const answered = question;
      question = null;
      return answered(line);
    }
    if (!line) return;
    const [, command, rest = ""] = /^\/(\p{L}+)(?:\s+([\s\S]*))?$/u.exec(line) ?? [];
    if (command) {
      if (/^(quit|exit|q|bye|离开|退出)$/i.test(command)) return input.close();
      if (/^(file|文件)$/i.test(command)) return rest ? sendFiles(droppedFiles(rest)) : note(show`  ${w.chat.which}`);
      if (/^(retry|重发)$/i.test(command)) return failed.splice(0).forEach((id) => outbox.retry(id));
      if (/^(older|更早)$/i.test(command)) return void older();
    }
    // 直接把文件拖进来，不打 /file 也行
    const dropped = pasted === 1 && /^['"]?(\/|~\/|[A-Za-z]:\\|file:\/\/)/.test(line) ? droppedFiles(line) : [];
    if (dropped.length && dropped.every((file) => checkFile(file) === null)) return sure(w.chat.drop(dropped.map((file) => path.basename(file)).join(", ")), () => send("", dropped));
    if (command) return note(show`  ${w.chat.unknown(`/${command}`)}`);
    if (line.length > MOST) return note(show`  ${w.chat.long(line.length, MOST)}`);
    if (pasted > 1) return sure(w.chat.whole(pasted), () => send(line));
    send(line);
  });
  signal.addEventListener("abort", input.close, { once: true });
  live.start("now");
  await input.done;
  offs.forEach((off) => off());
  // 刚打的那句可能还在路上，等一下它
  const open = outbox.list().filter(({ state }) => state !== "sent" && state !== "failed").map(({ id }) => outbox.done(id));
  await Promise.race([Promise.allSettled(open), new Promise((resolve) => setTimeout(resolve, 3000))]);
  const unsent = outbox.list().filter(({ draft, state }) => draft.kind === "message" && state !== "sent").length;
  if (unsent) note(show`  ${red("!")} ${w.chat.unsent(unsent)} ${hint("")}`);
  note(show`  ${dim(w.bye)}`);
}
