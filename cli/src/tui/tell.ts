import { cleanTitle } from "./engine/clean.ts";
import type { Terminal } from "./engine/terminal.ts";

/** 同一个地方，这么久里只提醒一次 */
const AGAIN_MS = 4000;

/** 终端自己的提醒有好几种写法，不认识的就只响一下铃 */
function wayOf(env: NodeJS.ProcessEnv): "osc9" | "osc99" | "osc777" | "bell" {
  const program = env.TERM_PROGRAM ?? "", term = env.TERM ?? "";
  // tmux、screen 会把看不懂的吃掉，响铃它们自己会标出来
  if (env.TMUX || /^(screen|tmux)/.test(term)) return "bell";
  if (/kitty/.test(term) || env.KITTY_WINDOW_ID) return "osc99";
  if (/^(iTerm\.app|WezTerm|ghostty)$/i.test(program) || /ghostty|wezterm/i.test(term)) return "osc9";
  if (/rxvt|foot|contour/.test(term)) return "osc777";
  return "bell";
}

/** 窗口不在前面时告诉人一声：系统提醒或响铃，还有标题上的数字。 */
export class Teller {
  private readonly terminal: Terminal;
  private readonly last = new Map<string, number>();
  private title = "";

  constructor(terminal: Terminal) {
    this.terminal = terminal;
  }

  /** from 是哪里来的，用来合并；title、body 是给人看的字，这里会再洗一遍 */
  tell(from: string, title: string, body: string): void {
    const now = Date.now();
    if (now - (this.last.get(from) ?? 0) < AGAIN_MS) return;
    this.last.set(from, now);
    if (this.last.size > 200) this.last.delete(this.last.keys().next().value!);
    const head = cleanTitle(title, 60), text = cleanTitle(body, 120), way = wayOf(this.terminal.env);
    // 数字开头的 OSC 9 在有的终端里是别的命令（比如进度条），所以前面总有名字
    if (way === "osc9") this.terminal.say(`\x1b]9;${/^\d/.test(head) ? " " : ""}${text ? `${head}: ${text}` : head}\x07`);
    else if (way === "osc99") this.terminal.say(`\x1b]99;i=gforo:d=0;${head}\x1b\\\x1b]99;i=gforo:p=body;${text}\x1b\\`);
    else if (way === "osc777") this.terminal.say(`\x1b]777;notify;${head};${text}\x1b\\`);
    this.terminal.say("\x07");
  }

  setTitle(text: string): void {
    const title = cleanTitle(text, 80);
    if (title === this.title) return;
    this.title = title;
    this.terminal.say(`\x1b]2;${title}\x07`);
  }
}
