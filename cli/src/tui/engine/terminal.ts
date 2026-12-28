import { writeSync } from "node:fs";
import { type Depth, depthOf } from "./color.ts";
import { type Input, Keys } from "./keys.ts";
import { Frame, paint } from "./screen.ts";
import { remeasured, USUAL } from "./width.ts";

/** 进来时打开的：另一块屏幕、不自动换行、整段粘贴、窗口在不在前面；标题先存起来 */
const ENTER = "\x1b[22;0t\x1b[?1049h\x1b[?7l\x1b[?2004h\x1b[?1004h";
/** 走的时候全部还原。多关一次没有坏处，所以不管开没开都关。标题先清空：不会存标题的终端就回到它自己的 */
const LEAVE = "\x1b[?2026l\x1b[0m\x1b[?1000l\x1b[?1002l\x1b[?1006l\x1b[?1004l\x1b[?2004l\x1b[?7h\x1b[0 q\x1b[?25h\x1b[?1049l\x1b]2;\x07\x1b[23;0t";
/** 量一量这几样实际占几格 */
const SAMPLES = [["ambiguous", "\u2500"], ["joined", "👩‍👩‍👧"], ["toned", "👍🏽"], ["styled", "❤️"], ["flag", "🇨🇳"]] as const;
/** 等终端回答这么久。慢的后面到了也会用上 */
const ANSWER_MS = 250;
const FRAME_MS = 16;

export type TerminalEvents = {
  input: (input: Input) => void;
  /** 要画了。把东西画进 frame；now 是现在的毫秒数。返回 true 是动画没完，下一帧接着叫 */
  draw: (frame: Frame, now: number) => boolean;
  /** 终端的底色知道了，或者宽窄量好了，要重新排 */
  learned: () => void;
  /** 被系统要求退出，或者窗口关了 */
  ended: (why: string) => void;
};

/** 和终端打交道的全在这里：进来、画、还原。同一时间只有一个。 */
export class Terminal {
  readonly env: NodeJS.ProcessEnv;
  depth: Depth;
  /** 终端的底色，没说就是 null */
  background: number | null = null;
  /** 问一句到回答用了多少毫秒，看得出网慢不慢 */
  delay: number | null = null;
  private readonly events: TerminalEvents;
  private readonly keys: Keys;
  private readonly out = process.stdout;
  private readonly in = process.stdin;
  private shown: Frame | null = null;
  private next: Frame;
  private open = false;
  private synced = false;
  private keyboard = false;
  private mouse = false;
  private blocked = false;
  private wanted = false;
  private timer: NodeJS.Timeout | undefined;
  private back: NodeJS.Timeout | undefined;
  private lastDraw = 0;
  private samples: { asked: number; answers: number[]; done: () => void } | null = null;

  constructor(events: TerminalEvents, env: NodeJS.ProcessEnv = process.env) {
    this.events = events;
    this.env = env;
    this.depth = depthOf(this.out, env);
    this.next = new Frame(this.out.columns || 80, this.out.rows || 24);
    this.keys = new Keys((input) => this.heard(input));
  }

  /** 现在屏幕上的 */
  get current(): Frame | null { return this.shown; }
  get width(): number { return this.next.width; }
  get height(): number { return this.next.height; }
  /** 出错时能不能擦掉一行剩下的：老的 screen 擦完不是当前的底色 */
  private get erases(): boolean { return !(this.env.TERM ?? "").startsWith("screen") || Boolean(this.env.TMUX); }

  /** 进来。返回时，该问终端的都问好了（或者等够了）。 */
  async enter(): Promise<void> {
    remeasured(USUAL);
    process.on("exit", this.restore);
    process.on("uncaughtExceptionMonitor", this.restore);
    for (const signal of ["SIGTERM", "SIGHUP", "SIGINT"] as const) process.on(signal, this.told);
    process.on("SIGCONT", this.resume);
    process.on("SIGTSTP", this.paused);
    this.out.on("resize", this.resized);
    this.out.on("error", this.broken);
    this.in.on("error", this.broken);
    this.in.on("end", this.broken);
    this.take();
    await this.ask();
  }

  private take(): void {
    this.open = true;
    this.in.setRawMode?.(true);
    this.in.on("data", this.read);
    this.in.resume();
    this.out.write(ENTER + (this.mouse ? "\x1b[?1000h\x1b[?1002h\x1b[?1006h" : "") + (this.keyboard ? "\x1b[>1u" : ""));
  }

  /** 走。能走多少次都行，第二次什么都不做 */
  leave(): void {
    this.restore();
    clearTimeout(this.timer);
    clearTimeout(this.back);
    this.keys.stop();
    process.off("exit", this.restore);
    process.off("uncaughtExceptionMonitor", this.restore);
    for (const signal of ["SIGTERM", "SIGHUP", "SIGINT"] as const) process.off(signal, this.told);
    process.off("SIGCONT", this.resume);
    process.off("SIGTSTP", this.paused);
    this.out.off("resize", this.resized);
    this.out.off("error", this.broken);
    this.in.off("error", this.broken);
    this.in.off("end", this.broken);
    this.in.pause();
  }

  /** 把终端还成原来的样子。要赶在进程没了之前写完，所以直接写，不排队 */
  private readonly restore = (): void => {
    if (!this.open) return;
    this.open = false;
    clearTimeout(this.timer);
    this.in.off("data", this.read);
    const bytes = Buffer.from((this.keyboard ? "\x1b[<u" : "") + LEAVE);
    let done = 0;
    for (let tries = 0; done < bytes.length && tries < 200; tries++) {
      try {
        done += writeSync(this.out.fd ?? 1, bytes, done);
      } catch (error) {
        // 终端一下子收不下，等一等再写；窗口已经没了就算了
        if ((error as NodeJS.ErrnoException).code !== "EAGAIN") break;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
      }
    }
    try { this.in.setRawMode?.(false); } catch { /* 窗口已经没了 */ }
  };

  /** Ctrl+Z：还原，停下，回来时接着用 */
  suspend(): void {
    if (process.platform === "win32") return;
    this.restore();
    process.off("SIGTSTP", this.paused);
    process.kill(0, "SIGTSTP");
    // 不是从命令行里打开的（比如窗口里直接就是它），系统不会让它停，那就接着用
    this.back = setTimeout(this.resume, 200);
  }
  private readonly paused = (): void => this.suspend();
  private readonly resume = (): void => {
    clearTimeout(this.back);
    if (this.open) this.restore();
    if (process.listenerCount("SIGTSTP") === 0) process.on("SIGTSTP", this.paused);
    this.take();
    this.wanted = this.blocked = false;
    this.resized();
  };

  private readonly told = (signal: NodeJS.Signals): void => this.events.ended(signal);
  private readonly broken = (): void => { if (this.open) this.events.ended("closed"); };
  private readonly read = (chunk: Buffer): void => this.keys.feed(chunk);

  private readonly resized = (): void => {
    const width = Math.max(1, this.out.columns || 80), height = Math.max(1, this.out.rows || 24);
    if (width !== this.next.width || height !== this.next.height) this.next = new Frame(width, height);
    this.shown = null;
    this.invalidate();
  };

  private heard(input: Input): void {
    if (input.is !== "answer") return this.events.input(input);
    if (input.about === "mode" && input.mode === 2026) this.synced = input.state === 1 || input.state === 2;
    if (input.about === "keyboard" && !this.keyboard && this.open) {
      this.keyboard = true;
      this.out.write("\x1b[>1u");
    }
    if (input.about === "background") {
      this.background = input.color;
      this.events.learned();
    }
    if (input.about === "position" && this.samples) this.samples.answers.push(input.x);
    // 每个终端都会回答“你是什么”，所以它放在最后：它到了，别的就都到了
    if (input.about === "device") {
      if (this.samples) this.measure(this.samples.asked, this.samples.answers);
      this.samples?.done();
      this.samples = null;
    }
  }

  /** 问终端：会不会一次画完、认不认新式按键、底色、几样字各占几格 */
  private ask(): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ANSWER_MS);
      this.samples = { asked: performance.now(), answers: [], done: () => { clearTimeout(timer); resolve(); } };
      this.out.write("\x1b[?25l\x1b[?2026$p\x1b[?u\x1b]11;?\x1b\\" + SAMPLES.map(([, sample]) => `\x1b[1;1H${sample}\x1b[6n`).join("") + "\x1b[1;1H\x1b[2K\x1b[c");
    });
  }

  private measure(asked: number, answers: number[]): void {
    this.delay = performance.now() - asked;
    if (answers.length !== SAMPLES.length) return;
    const [ambiguous, joined, toned, styled, flag] = answers;
    remeasured({ ambiguous: ambiguous || 1, joined: joined <= 2, toned: toned <= 2, styled: styled >= 2, flag: flag > 0 && flag <= 4 ? flag : 2 });
    this.shown = null;
    this.events.learned();
  }

  setMouse(on: boolean): void {
    this.mouse = on;
    if (this.open) this.out.write(on ? "\x1b[?1000h\x1b[?1002h\x1b[?1006h" : "\x1b[?1006l\x1b[?1002l\x1b[?1000l");
  }

  /** 直接写一段控制串：标题、提醒、剪贴板。只给写死的格式用，里面的字要先洗过 */
  say(text: string): void {
    if (this.open) this.out.write(text);
  }

  /** 要重画。同一帧里叫多少次都只画一次，闲着时什么都不做 */
  invalidate(all = false): void {
    if (all) this.shown = null;
    if (this.wanted || !this.open) return;
    this.wanted = true;
    if (this.blocked) return;
    this.timer = setTimeout(this.draw, Math.max(0, FRAME_MS - (performance.now() - this.lastDraw)));
  }

  private readonly draw = (): void => {
    if (!this.open) return;
    this.wanted = false;
    this.lastDraw = performance.now();
    const now = this.next, moving = this.events.draw(now, Date.now());
    const bytes = paint(this.shown, now, { depth: this.depth, erases: this.erases });
    this.next = this.shown ?? new Frame(now.width, now.height);
    this.shown = now;
    if (bytes) {
      const showing = now.cursor !== null;
      const whole = this.synced ? `\x1b[?2026h${bytes}\x1b[?2026l` : showing ? `\x1b[?25l${bytes}\x1b[?25h` : bytes;
      // 终端收得慢时先不画，等它收完了直接画最新的
      if (!this.out.write(whole)) {
        this.blocked = true;
        this.out.once("drain", () => {
          this.blocked = false;
          if (this.wanted) {
            this.wanted = false;
            this.invalidate();
          }
        });
      }
    }
    if (moving) this.invalidate();
  };
}
