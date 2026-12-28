import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Problem, toProblem, type Client } from "../core/index.ts";
import { bold, dim, join, pad, show, type Shown } from "../text/style.ts";
import { day } from "../text/time.ts";
import { lang, langNamed, setLang, w } from "../text/words.ts";
import { dataFolder, saveSettings, uninstall as removeAll, update as getNewest, VERSION } from "../setup/setup.ts";
import type { Command } from "./command.ts";
import { connect, siteLabel } from "./connect.ts";
import { usage } from "./parse.ts";
import { Said } from "./say.ts";
import { ask, confirm, good, json, mode, next, note, out, person } from "./terminal.ts";

const table = (rows: ([string, Shown] | false)[]): Shown => {
  const real = rows.filter((row): row is [string, Shown] => !!row), most = Math.max(...real.map(([name]) => show`${name}`.width));
  return join(real.map(([name, value]) => show`  ${dim(pad(show`${name}`, most))}  ${value}`));
};

export const status: Command = {
  name: "status", also: ["状态", "whoami", "me"], group: "more", options: {}, examples: [], offline: true,
  async run({ client, signal }) {
    const { login, site } = client, version = VERSION;
    if (login.is !== "in") {
      if (!mode.json) out(table([[w.status.forum, show`${siteLabel(site)}`], [w.status.version, show`${version}`]]));
      throw login.is === "approval" ? login.why : new Problem("not_connected", { what: site });
    }
    let me, offline: Problem | null = null;
    try {
      me = await client.me({ fresh: true, signal });
    } catch (error) {
      offline = toProblem(error);
      if (!["unreachable", "timeout", "unavailable", "busy", "server_error"].includes(offline.code)) throw offline;
    }
    const now = client.login, approveBy = now.is === "in" ? now.approveBy : null, scopes = me?.token.scopes ?? [];
    if (mode.json) {
      json({ site, connected: !offline, user: me && { id: me.id, username: me.username, name: me.name }, scopes: me && scopes, approveBy, version });
      if (offline) throw offline;
      return;
    }
    if (offline) note(show`  ${w.status.offline}\n`);
    const off = Object.keys(w.scopes).filter((scope) => !scopes.some((one) => one === scope)), names = (list: string[]) => list.map((one) => w.scopes[one] ?? one).join(lang === "zh" ? "、" : ", ");
    out(table([
      [w.status.forum, show`${siteLabel(site)}`],
      [w.status.who, me ? show`${bold(me.name || me.username)} ${dim(`@${me.username}`)}` : bold(login.name)],
      !!me && [w.status.can, show`${names(scopes)}`],
      !!me && off.length > 0 && [w.status.cannot, show`${names(off)}`],
      approveBy !== null && [w.status.since, show`${w.status.by(day(approveBy))}`],
      [w.status.kept, show`${dataFolder()}`],
      [w.status.version, show`${version}`],
    ]));
    if (offline) throw offline;
    if (me && off.length) next([w.problems.missing_scope!({}), "login"]);
  },
};

export const login: Command = {
  name: "login", also: ["连接", "登录", "connect"], group: "more", options: { scope: "text" }, examples: [], offline: true,
  async run({ client, options, signal, home }) {
    const scope = options.scope as string | undefined;
    // 已经连着，也没说要改什么，就问一句
    const at = client.login;
    if (at.is === "in" && !scope) {
      const me = await client.me({ signal }).catch((error: unknown) => { if (["approval_needed", "invalid_token"].includes(toProblem(error).code)) return null; throw error; });
      const soon = at.approveBy !== null && Date.parse(at.approveBy) - Date.now() < 7 * 86_400_000;
      if (me && !soon) {
        if (mode.json) return json({ status: "connected", user: { id: me.id, username: me.username, name: me.name } }, true);
        note(show`  ${good(w.connect.already(me.name || me.username))}`);
        if (process.env.GFORO_INSTALLER) return home?.();
        if (!person() || !(await confirm(show`  ${w.connect.again2}`, false))) return next([w.help.start, ""], [w.help.commands.logout!, "logout"]);
      }
    }
    const me = await connect(client, { signal, scope });
    if (mode.json) return json({ status: "connected", user: { id: me.id, username: me.username, name: me.name } }, true);
    // 刚装好的，直接进去，不用再打一次
    if (process.env.GFORO_INSTALLER && person() && home) {
      await ask(show`\n  ${w.connect.enter} ${dim(`(${w.connect.cancel})`)} `, { signal, fresh: true });
      return home();
    }
    next([w.help.start, ""], [w.help.commands.feed!, "feed"], [w.help.commands.help!, "help"]);
  },
};

/** 写了没发出去的有几样：没发完的，和全屏界面里写到一半的 */
function unsent(client: Client): number {
  if (client.login.is === "none") return 0;
  let drafts = 0;
  for (const [name, count] of [["screen.json", (value: { drafts?: Record<string, string> }) => Object.values(value.drafts ?? {}).filter(Boolean).length], ["draft.json", () => 1]] as const) {
    try { drafts += count(JSON.parse(fs.readFileSync(path.join(client.folder, name), "utf8")) as { drafts?: Record<string, string> }); } catch { /* 没有 */ }
  }
  try { return drafts + client.outbox.left().length; } catch { return drafts; }
}
/** 要删掉没发出去的东西，先问 */
async function sureToDrop(client: Client): Promise<boolean> {
  const count = unsent(client);
  if (!count || mode.yes) return true;
  if (!person()) throw usage(w.logout.need);
  return confirm(show`  ${w.logout.drafts(count)}`, false);
}

export const logout: Command = {
  name: "logout", also: ["断开", "退出登录", "disconnect"], group: "more", options: {}, examples: [], offline: true,
  async run({ client, signal }) {
    if (client.login.is === "none") return mode.json ? json({ connected: false }) : out(show`  ${w.logout.none}`);
    if (!(await sureToDrop(client))) return;
    const told = await client.forget({ signal });
    if (mode.json) return json({ connected: false, told });
    out(show`  ${told ? good(w.logout.done) : w.logout.offline}`);
    next([w.logout.again, "login"]);
  },
};

export const update: Command = {
  name: "update", also: ["更新", "升级", "upgrade"], group: "more", options: {}, examples: [], offline: true,
  async run({ client, signal }) {
    const done = await getNewest(client.site, signal);
    if (mode.json) return json(done);
    if (done.result === "not_installed") return out(show`  ${w.update.notInstalled}`);
    if (done.result === "bad") throw new Said("file_changed", w.update.bad);
    out(show`  ${good(done.result === "same" ? w.update.latest(done.version) : w.update.done(done.version))}`);
  },
};

export const uninstall: Command = {
  name: "uninstall", also: ["卸载", "删除"], group: "more", options: {}, examples: [], offline: true,
  async run({ client, signal }) {
    if (!mode.yes) {
      if (!person()) throw usage(w.uninstall.need);
      if (!(await confirm(show`  ${w.uninstall.ask}`, false))) return;
    }
    if (!(await sureToDrop(client))) return;
    if (client.login.is !== "none") await client.forget({ signal }).catch(() => false);
    const { profile } = removeAll();
    if (mode.json) return json({ removed: true, profile });
    if (profile) note(show`  ${w.uninstall.profile(profile.startsWith(os.homedir() + path.sep) ? `~${profile.slice(os.homedir().length)}` : profile)}`);
    out(show`  ${good(w.uninstall.done)}`);
    // 在里面打的 uninstall：东西都没有了，不能再接着用，也不能再往回写
    if (mode.inside) process.exit(0);
  },
};

export const language: Command = {
  name: "language", also: ["语言", "lang"], group: "more", options: {}, examples: [{ zh: "language en", en: "language zh" }], offline: true,
  async run({ words }) {
    const wanted = langNamed(words[0] ?? "");
    if (!words[0]) return mode.json ? json({ language: lang }) : out(show`  ${w.language.now}`);
    if (!wanted) throw usage(w.language.choices);
    saveSettings({ lang: wanted });
    setLang(wanted);
    if (mode.json) return json({ language: wanted });
    out(show`  ${good(w.language.changed)}`);
  },
};
