import { openClient, toProblem, type Client, type Problem } from "../core/index.ts";
import { toSite } from "../core/http.ts";
import { isInstalled, isNewest, newest, saveSettings, settings, VERSION } from "../setup/setup.ts";
import { bold, dim, show } from "../text/style.ts";
import { setLang, systemLang, w } from "../text/words.ts";
import { openScreen, screenFits } from "../tui/index.ts";
import type { Command } from "./command.ts";
import { connect, onApproval } from "./connect.ts";
import { exitCode } from "./exit.ts";
import { explain, overview } from "./help.ts";
import { home } from "./home.ts";
import { notifications, watch } from "./live.ts";
import { language, login, logout, status, uninstall, update } from "./more.ts";
import { findName, nearest, parse, usage } from "./parse.ts";
import { chat, friends } from "./people.ts";
import { boards, feed, read, search } from "./read.ts";
import { complain, Said } from "./say.ts";
import { confirm, hint, mode, note, out, person, setOutput, stopWith, unasked } from "./terminal.ts";
import { like, post, reply } from "./write.ts";

const help: Command = {
  name: "help", also: ["帮助", "?"], group: "more", options: {}, examples: [], offline: true,
  async run({ words }) {
    const command = words[0] ? find(words[0]) : undefined;
    if (words[0] && !command) throw unknownCommand(words[0]);
    if (command) explain(command); else overview(COMMANDS);
  },
};
export const COMMANDS: Command[] = [feed, read, search, boards, post, reply, like, chat, friends, watch, notifications, status, login, logout, language, update, uninstall, help];
const find = (name: string) => COMMANDS.find((command) => command.name === name.toLowerCase() || command.also.includes(name.toLowerCase()));
const guess = (name: string) => { const near = nearest(name, COMMANDS.flatMap((command) => [command.name, ...command.also])); return near && find(near)!.name; };
function unknownCommand(name: string): Problem {
  const near = guess(name);
  return usage([w.usage.command(name), near && w.usage.meant(near)].filter(Boolean).join(" "));
}

/** 从头到尾跑一次，返回结束的编号 */
export async function main(args: string[]): Promise<number> {
  const stopping = new AbortController();
  let presses = 0;
  process.on("SIGINT", () => {
    // 第一次好好收拾，再按一次马上走
    if (++presses > 1) process.exit(130);
    stopping.abort();
  });
  // 窗口关了：收拾一下就走，不能留在后台
  for (const signal of ["SIGTERM", "SIGHUP"] as const) process.on(signal, () => { stopping.abort(); setTimeout(() => process.exit(143), 2500).unref(); });
  stopWith(stopping.signal);
  let client: Client | undefined;
  try {
    // 装的时候看过系统设置，比终端说得准（苹果电脑的终端有时不说语言），记下来
    const heard = process.env.GFORO_INSTALLER;
    if ((heard === "zh" || heard === "en") && !settings().lang && heard !== systemLang()) saveSettings({ lang: heard });
    setLang(settings().lang ?? systemLang());
    // 只是先看看有没有 --json 和 --lang，写错的留给下面说
    setOutput(args.includes("--json"));
    const said = args.map((arg, i) => (arg === "--lang" ? args[i + 1] : /^--lang=(.*)$/.exec(arg)?.[1])).find((value) => value === "zh" || value === "en");
    if (said) setLang(said as "zh" | "en");
    const open = (site?: string): Client => {
      if (site !== undefined && !toSite(site)) throw usage(w.usage.badSite(site));
      try {
        return client ??= openClient({ site, onApproval: onApproval(stopping.signal), onWait: (seconds) => note(show`  ${dim(w.wait(seconds))}`) });
      } catch (error) {
        const problem = toProblem(error);
        throw problem.code === "not_a_forum" && !problem.info.what ? new Said("usage", w.usage.noSite) : problem;
      }
    };
    await once(args, open, stopping.signal);
    if (client && person()) await remind(client);
    return 0;
  } catch (error) {
    const problem = toProblem(error);
    if (problem.code === "unknown" && process.env.GFORO_DEBUG) process.stderr.write(`${error instanceof Error ? error.stack : ""}\n`);
    complain(problem);
    return exitCode(problem);
  } finally {
    await client?.close().catch(() => {});
  }
}

async function once(args: string[], open: (site?: string) => Client, signal: AbortSignal): Promise<void> {
  const { name, rest } = findName(args);
  let command = name === undefined ? undefined : find(name);
  if (name !== undefined && !command) {
    const near = guess(name);
    if (!near || !person() || mode.yes) throw unknownCommand(name);
    note(show`  ${w.usage.command(name)}`);
    if (!(await confirm(show`  ${w.usage.meant(near)}`))) return;
    command = find(near)!;
  }
  const { words, options } = parse(rest, command ?? null);
  mode.yes = !!options.yes;
  setOutput(!!options.json);
  if (options.version) return out(show`${VERSION}`);
  if (options.help) return command ? explain(command) : overview(COMMANDS);
  if (command === help) return help.run({ words, options, signal, client: undefined as never });

  const client = open(options.site as string | undefined);
  const screen = async (chatWith?: number): Promise<boolean> => {
    if (options.plain || !person() || !screenFits()) return false;
    await openScreen(client, { chatWith });
    return true;
  };
  const goHome = () => home({
    client, signal, screen,
    run: async (inner) => {
      try {
        await once(inner, () => client, signal);
      } catch (error) {
        const problem = toProblem(error);
        if (signal.aborted) throw problem;
        complain(problem);
      }
    },
  });
  if (!command) return mode.inside ? undefined : goHome();
  const run = () => command.run({ client, words, options, signal, screen: mode.inside ? undefined : screen, home: mode.inside ? undefined : goHome });
  try {
    await run();
  } catch (error) {
    const why = toProblem(error);
    // 连上的时候没打开这一项：请他点一下，再接着做。发东西的在 deliver 里已经这样做了
    if (why.code !== "missing_scope" || !person() || command.group === "write") throw why;
    await connect(client, { why, signal });
    unasked();
    await run();
  }
}

const today = () => new Date().toISOString().slice(0, 10);
/** 一天说一次：快要再点一次了，有新版本了 */
async function remind(client: Client): Promise<void> {
  const { login } = client, known = settings();
  if (login.is === "in" && login.approveBy) {
    const days = Math.floor((Date.parse(login.approveBy) - Date.now()) / 86_400_000);
    if (days < 7 && known.reminded !== today()) {
      note(show`\n  ${bold(w.connect.soon(Math.max(0, days)))} ${w.connect.soonHow}: ${hint("login")}`);
      saveSettings({ reminded: today() });
    }
  }
  if (!isInstalled() || known.checked === today()) return;
  try {
    saveSettings({ checked: today() });
    const about = await newest(client.site, undefined, 1200);
    if (!isNewest(about)) note(show`\n  ${w.home.newer} ${hint("update")}`);
  } catch { /* 明天再看 */ }
}
