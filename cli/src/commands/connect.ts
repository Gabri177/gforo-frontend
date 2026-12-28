import { hasBrowser, openBrowser, Problem, type Client, type Me, type Ticket } from "../core/index.ts";
import { bold, cyan, dim, show, underline } from "../text/style.ts";
import { w } from "../text/words.ts";
import { qr } from "../view/qr.ts";
import { sentence } from "./say.ts";
import { good, json, mode, note, person, waiting } from "./terminal.ts";

const local = (host: string) => /^(localhost|127\.|\[::1\])/.test(host);
/** 给人看的网站地址，不要 https:// */
export const siteLabel = (site: string): string => site.replace(/^https:\/\//, "");

type Options = { signal?: AbortSignal; scope?: string; /** 正做着别的事，连好了要接着做 */ why?: Problem };
/**
 * 请本人在网页上点一下“连上”。先给码，再开浏览器：码要先看到，核对才有意义。
 * 没有人坐在终端前面也能用（比如 agent 替人跑的）：网址写出来，等人在别处点。
 */
export async function connect(client: Client, { signal, scope, why }: Options = {}): Promise<Me> {
  const { site } = client;
  note(show``);
  if (why && why.code !== "not_connected") note(show`  ${sentence(why)}`);
  else note(show`  ${w.connect.first(siteLabel(site))}`);
  if (site.startsWith("http://") && !local(new URL(site).host)) note(show`  ${dim(w.connect.plain)}`);

  let stop = () => {}, tickets = 0;
  const show_ = async (ticket: Ticket) => {
    stop();
    if (mode.json) return json({ status: "waiting", code: ticket.code, url: ticket.url, link: ticket.link, expiresAt: new Date(ticket.until).toISOString() }, true);
    if (tickets++) note(show`\n  ${w.connect.newCode}`);
    note(show`\n  ${w.connect.code}\n\n      ${bold(cyan(ticket.code))}\n`);
    // 换新码时不再开一个新的网页，省得开出一堆
    const opened = tickets === 1 && person() && (await openBrowser(ticket.link));
    note(show`  ${opened ? w.connect.browser : w.connect.noBrowser}\n  ${underline(ticket.link)}`);
    if (!opened && !hasBrowser() && process.stderr.isTTY) {
      const picture = qr(ticket.link, process.stderr.columns || 80, process.stderr.rows || 24, process.stderr.getColorDepth() >= 8 && !process.env.NO_COLOR);
      if (picture) note(show`\n  ${w.connect.scan}\n\n${picture}`);
    }
    note(show``);
    if (!signal?.aborted && !done) stop = waiting(show`${w.connect.waiting}  ${dim(w.connect.cancel)}`);
  };
  let done = false, showing: Promise<void> = Promise.resolve();
  try {
    const me = await client.approve({ scope, signal, onTicket: (ticket) => { showing = showing.then(() => show_(ticket)); } });
    done = true;
    await showing;
    stop();
    note(show`  ${good(w.connect.done(me.name || me.username))}`);
    if (why) note(show`  ${w.connect.resumed}\n`);
    return me;
  } finally {
    done = true;
    stop();
  }
}

/** 正做着事发现没连上：有人在，就请他点一下再接着做；没有人在，就说清楚该怎么办 */
export const onApproval = (signal: AbortSignal) => async (why: Problem, client: Client): Promise<unknown> => {
  if (!person()) throw why;
  return connect(client, { why, signal });
};
