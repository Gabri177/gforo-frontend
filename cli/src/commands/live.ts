import { Problem, type LiveEvent, type LiveState } from "../core/index.ts";
import { bold, dim, show } from "../text/style.ts";
import { w } from "../text/words.ts";
import { eventView, noticeList, Once } from "../view/events.ts";
import { pages } from "../view/posts.ts";
import type { Command } from "./command.ts";
import { siteLabel } from "./connect.ts";
import { good, hint, json, mode, next, note, out, person, ring, room } from "./terminal.ts";

export const watch: Command = {
  name: "watch", also: ["等", "实时", "live", "tail"], group: "people",
  options: { now: "flag" }, examples: [{ zh: "watch", en: "watch" }, { zh: "watch --json", en: "watch --json" }],
  async run({ client, options, signal }) {
    const { live } = client, once = new Once();
    let heading: boolean | null = null, lost = false;
    const event = (one: LiveEvent, { missed }: { missed: boolean }) => {
      if (mode.json) json({ ...one, missed }, true);
      else if (once.first(one)) {
        // 不在的时候来的和刚刚来的分开，前面各写一句
        if (heading !== missed && (missed || heading !== null)) note(show`\n  ${dim(missed ? w.watch.missed : w.watch.now)}`);
        heading = missed;
        out(show`${eventView(one, { room: room(), site: client.site, hint })}\n`);
        if (!missed && one.type === "message") ring();
      }
      live.shown(one);
    };
    const state = (now: LiveState) => {
      if (now.is === "on") note(now.again || lost ? show`  ${dim(w.watch.back)}` : show`\n  ${dim(w.watch.ready)}\n`);
      if (now.is === "retrying" && !lost) note(show`  ${dim(w.watch.lost(Math.max(1, Math.round((now.nextAt - Date.now()) / 1000))))}`);
      if (now.is === "approval") note(show`  ${w.watch.approval}`);
      lost = now.is === "retrying" || (lost && now.is !== "on");
    };
    // 没连上的先连上，再开始收
    await client.me({ signal });
    note(show`  ${bold(siteLabel(client.site))}`);
    await new Promise<void>((_, reject) => {
      live.on("event", event);
      live.on("state", (now) => {
        state(now);
        // 要本人再点一次，可是没有人在终端前面（脚本、agent 在跑）：不能一声不响地等着，停下来说清楚
        if (now.is === "stopped" || (now.is === "approval" && !person())) reject(now.why);
      });
      signal.addEventListener("abort", () => reject(new Problem("cancelled")), { once: true });
      live.start(options.now ? "now" : "bookmark");
    });
  },
};

export const notifications: Command = {
  name: "notifications", also: ["通知", "提醒", "notices", "inbox"], group: "people",
  options: { unread: "flag", read: "flag", page: "number", size: "number" }, examples: [{ zh: "notifications --unread", en: "notifications --unread" }, { zh: "notifications --read", en: "notifications --read" }],
  async run({ client, options, signal }) {
    const { page, size = 20 } = options as { page?: number; size?: number };
    if (options.read) {
      await client.readNotice(undefined, { signal });
      return mode.json ? json({ read: true }) : out(show`  ${good(w.notices.marked)}`);
    }
    const found = await client.notices({ unread: !!options.unread || undefined, page, size, signal });
    if (mode.json) return json(found);
    if (!found.items.length) return out(show`  ${options.unread ? w.notices.noneUnread : w.notices.none}`);
    out(noticeList(found.items, { room: room(), site: client.site, hint }));
    next(found.page < pages(found) && [w.feed.next, `notifications${options.unread ? " --unread" : ""} --page ${found.page + 1}`], found.items.some(({ read }) => !read) && [w.notices.mark, "notifications --read"]);
  },
};
