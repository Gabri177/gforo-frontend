import { Problem, toProblem, type Client } from "../core/index.ts";
import { bold, cyan, dim, show } from "../text/style.ts";
import { w } from "../text/words.ts";
import { eventView, Once } from "../view/events.ts";
import { connect, siteLabel } from "./connect.ts";
import { split } from "./parse.ts";
import { complain } from "./say.ts";
import { ask, confirm, good, hint, json, mode, next, note, out, person, room } from "./terminal.ts";
import { deliver, describe } from "./write.ts";

type Home = {
  client: Client;
  signal: AbortSignal;
  screen?: () => Promise<boolean>;
  /** 跑一个命令，和在外面打一样 */
  run: (args: string[]) => Promise<void>;
};

/** 什么都不写的 gforo：没连上就连，连上了就告诉他有什么新的、能做什么 */
export async function home({ client, signal, screen, run }: Home): Promise<void> {
  if (client.login.is !== "in") {
    if (!person()) throw client.login.is === "approval" ? client.login.why : new Problem("not_connected", { what: client.site });
    await connect(client, { signal, why: client.login.is === "approval" ? client.login.why : undefined });
  }
  if (screen && await screen()) return note(show`  ${dim(w.home.signOff)}`);

  const [me, { events, more }] = await Promise.all([client.me({ signal }), client.live.missed({ signal })]), once = new Once();
  if (mode.json) {
    json({ user: { id: me.id, username: me.username, name: me.name }, missed: events, more });
    return events.forEach((event) => client.live.shown(event));
  }
  note(show`\n  ${bold(w.hello(me.name || me.username))}  ${dim(siteLabel(client.site))}`);
  const news = events.filter((event) => once.first(event));
  if (news.length) {
    out(show`\n  ${bold(w.home.missed(news.length))}\n`);
    for (const event of news) out(show`${eventView(event, { room: room(), site: client.site, hint })}\n`);
    if (more) note(show`  ${dim(w.home.more)}`);
  } else out(show`  ${w.home.quiet}`);
  events.forEach((event) => client.live.shown(event));

  if (!person()) return next([w.help.commands.feed!, "feed"], [w.help.commands.help!, "help"]);
  await leftovers(client, signal);
  await inside(signal, run);
}

/** 上次没发完的：问一句要不要接着发 */
async function leftovers(client: Client, signal: AbortSignal) {
  const left = client.outbox.left();
  if (!left.length) return;
  note(show`\n  ${bold(w.home.left(left.length))}`);
  for (const item of left) {
    note(show`\n  ${await describe(client, item)}`);
    if (!item.sure) note(show`  ${dim(w.home.leftUnsure)}`);
    if (!(await confirm(show`  ${w.home.leftAsk}`, item.sure))) {
      client.outbox.discard(item.id);
      note(show`  ${w.home.dropped}`);
      continue;
    }
    try {
      await deliver(client, item.id, signal);
      note(show`  ${good(w.post.done)}`);
    } catch (error) {
      if (toProblem(error).code === "cancelled") throw error;
      complain(toProblem(error));
    }
  }
}

/** 在里面一个一个打命令，不用写 gforo */
async function inside(signal: AbortSignal, run: Home["run"]) {
  mode.inside = true;
  note(show`\n  ${w.home.what}\n`);
  const offers = Object.entries(w.home.offer), most = Math.max(...offers.map(([command]) => command.length));
  for (const [command, what] of offers) note(show`    ${cyan(command.padEnd(most))}  ${what}`);
  let list = "feed", page = 1;
  for (;;) {
    let line: string;
    try {
      line = await ask(show`\n${bold(cyan("gforo"))} ${dim("›")} `, { signal });
    } catch {
      break;
    }
    const args = split(line);
    if (args[0] === "gforo") args.shift();
    if (!args.length) continue;
    if (/^(exit|quit|q|bye|离开|退出)$/i.test(args[0]!)) break;
    if (/^#?\d+$/.test(line)) args.unshift("read");
    if (/^(more|下一页|更多)$/i.test(line)) args.splice(0, 1, ...split(list), "--page", String(++page));
    else if (/^(feed|search|看帖|找|搜|notifications|通知)$/i.test(args[0]!)) { list = line; page = 1; }
    note(show``);
    await run(args);
  }
  note(show`  ${dim(w.bye)} ${dim(w.home.signOff)}`);
}
