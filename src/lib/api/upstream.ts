import "server-only";
import { openStream } from "./backend";

/** 后端每 20 秒会送一次空消息，超过这么久没有动静就当断了。 */
const SILENT_MS = 50_000;
/** 没人看以后再等一会儿才断开，换页时不用重连。 */
const LINGER_MS = 30_000;
const READY_MS = 5_000;
const FIRST_RETRY_MS = 1_000;
const LAST_RETRY_MS = 30_000;

type Plan = {
  /** 后端推送的地址 */
  path: string;
  /** 刚连上，或者断开后，对一遍现在是什么样，把错过的补上 */
  catchUp: (signal: AbortSignal) => Promise<void>;
  message: (event: string, data: unknown) => void;
  /** 没有人看了 */
  forget: () => void;
};

/**
 * 后端推送的中转站：整个网站只和后端连一条，收到后分给所有正在看的浏览器。
 * 没有人看时断开，断线会自己重连。
 */
export class Upstream<Watcher> {
  readonly watchers = new Set<Watcher>();
  private watching = 0;
  private stop: AbortController | null = null;
  private ready: Promise<void> = Promise.resolve();
  private markReady = () => {};
  private leaving?: ReturnType<typeof setTimeout>;

  constructor(private readonly plan: Plan) {}

  /** 开始看，signal 中止时停下。start 是已经对过一遍、可以把现在的样子给对方了。 */
  async watch(watcher: Watcher, signal: AbortSignal, start: () => void) {
    this.watching += 1;
    clearTimeout(this.leaving);
    signal.addEventListener("abort", () => {
      this.watchers.delete(watcher);
      this.watching -= 1;
      if (this.watching > 0) return;
      this.leaving = setTimeout(() => { this.stop?.abort(); this.stop = null; this.plan.forget(); }, LINGER_MS);
      this.leaving.unref?.();
    }, { once: true });
    if (!this.stop) {
      this.stop = new AbortController();
      this.ready = new Promise((done) => { this.markReady = done; });
      void this.keepListening(this.stop.signal);
    }
    await Promise.race([this.ready, new Promise((done) => setTimeout(done, READY_MS))]);
    if (signal.aborted) return;
    start();
    this.watchers.add(watcher);
  }

  private async catchUp(signal: AbortSignal) {
    await this.plan.catchUp(signal);
    if (!signal.aborted) this.markReady();
  }

  /** 连上后端，一直听到断开为止。 */
  private async listen(signal: AbortSignal) {
    const silence = new AbortController();
    let timer = setTimeout(() => silence.abort(), SILENT_MS);
    try {
      const stream = await openStream(this.plan.path, AbortSignal.any([signal, silence.signal]));
      if (!stream) throw new Error("no stream");
      // 先连上再对一遍，中间发生的才不会漏
      await this.catchUp(signal);
      let buffer = "";
      const decoder = new TextDecoder();
      for await (const chunk of stream as unknown as AsyncIterable<Uint8Array>) {
        clearTimeout(timer);
        timer = setTimeout(() => silence.abort(), SILENT_MS);
        const messages = (buffer + decoder.decode(chunk, { stream: true })).split("\n\n");
        buffer = messages.pop() ?? "";
        messages.forEach((message) => this.receive(message));
      }
    } finally {
      clearTimeout(timer);
    }
  }

  private receive(message: string) {
    const field = (name: string) => message.split("\n").filter((line) => line.startsWith(`${name}:`)).map((line) => line.slice(name.length + 1).trimStart()).join("\n");
    const event = field("event");
    if (event) this.plan.message(event, JSON.parse(field("data")));
  }

  private async keepListening(signal: AbortSignal) {
    let wait = FIRST_RETRY_MS;
    while (!signal.aborted) {
      const since = Date.now();
      await this.listen(signal).catch(() => {});
      if (signal.aborted) return;
      await this.catchUp(signal).catch(() => {});
      wait = Date.now() - since > LAST_RETRY_MS ? FIRST_RETRY_MS : Math.min(wait * 2, LAST_RETRY_MS);
      await new Promise((done) => setTimeout(done, wait));
    }
  }
}

/** 整个进程共用一份，开发时改了代码也不会重复连。 */
export const onePerProcess = <T,>(name: string, make: () => T): T => ((globalThis as Record<symbol, unknown>)[Symbol.for(name)] ??= make()) as T;

/** 隔一会儿送一个空消息，中间的代理才不会当成没用的连接断掉。 */
const BEAT_MS = 25_000;

/** 推给浏览器（SSE）的那一头。begin 里开始看，用 send 往外送。 */
export function eventStream(request: Request, headers: HeadersInit, begin: (send: (event: string, data: unknown) => void, signal: AbortSignal) => void): Response {
  const stop = new AbortController();
  request.signal.addEventListener("abort", () => stop.abort());
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => {
        if (!stop.signal.aborted) controller.enqueue(encoder.encode(text));
      };
      const beat = setInterval(() => write(":\n\n"), BEAT_MS);
      stop.signal.addEventListener("abort", () => {
        clearInterval(beat);
        try { controller.close(); } catch { /* 浏览器已经先断开了 */ }
      }, { once: true });
      write(":\n\n");
      begin((event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`), stop.signal);
    },
    cancel: () => stop.abort(),
  });
  return new Response(body, { headers });
}
