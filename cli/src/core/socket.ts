import { createHash, randomBytes } from "node:crypto";
import http from "node:http";
import https from "node:https";
import type { Duplex } from "node:stream";

export type SocketEnd = { /** 关闭的编号；没说一声就断了是 1006 */ code: number; reason: string; /** 没连上时，对方的 HTTP 状态 */ status?: number; error?: Error };
type SocketOptions = { headers?: Record<string, string>; onText: (text: string) => void; onEnd: (end: SocketEnd) => void };

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MOST = 8 * 1024 * 1024;
const CONNECT_MS = 15_000;
/** 论坛每 25 秒问一声，这么久没动静就是断了 */
const SILENT_MS = 60_000;

/** 最小的 WebSocket 客户端（RFC 6455），只收文字。Node 20 还没有自带的，自带的也不能带 Authorization。 */
export class Socket {
  private stream: Duplex | null = null;
  private readonly request: http.ClientRequest;
  private ended = false;
  private waiting: Buffer = Buffer.alloc(0);
  private pieces: Buffer[] = [];
  private size = 0;
  private heard = Date.now();
  private readonly timer: NodeJS.Timeout;
  private readonly options: SocketOptions;

  constructor(address: string, options: SocketOptions) {
    this.options = options;
    const url = new URL(address), key = randomBytes(16).toString("base64");
    this.timer = setInterval(() => { if (Date.now() - this.heard > (this.stream ? SILENT_MS : CONNECT_MS)) this.finish({ code: 1006, reason: "silent" }); }, 2500);
    this.request = (url.protocol === "wss:" ? https : http).request({
      hostname: url.hostname.replace(/^\[|\]$/g, ""), port: url.port || undefined, path: url.pathname + url.search, method: "GET",
      headers: { Host: url.host, Upgrade: "websocket", Connection: "Upgrade", "Sec-WebSocket-Key": key, "Sec-WebSocket-Version": "13", "User-Agent": "gforo-cli", ...options.headers },
    });
    this.request.on("upgrade", (response, stream, head) => {
      stream.on("error", (error) => this.finish({ code: 1006, reason: "", error }));
      if (this.ended) return void stream.destroy();
      if (response.headers["sec-websocket-accept"] !== createHash("sha1").update(key + GUID).digest("base64")) {
        stream.destroy();
        return this.finish({ code: 1006, reason: "bad handshake", status: response.statusCode });
      }
      this.stream = stream;
      this.heard = Date.now();
      stream.on("close", () => this.finish({ code: 1006, reason: "" }));
      stream.on("end", () => this.finish({ code: 1006, reason: "" }));
      stream.on("data", (data: Buffer) => this.take(data));
      if (head.length) this.take(head);
    });
    this.request.on("response", (response) => {
      response.resume();
      this.finish({ code: 1006, reason: "refused", status: response.statusCode });
    });
    this.request.on("error", (error) => this.finish({ code: 1006, reason: "", error }));
    this.request.end();
  }

  send(text: string): void { this.frame(1, Buffer.from(text)); }
  close(code = 1000): void {
    this.frame(8, Buffer.from([code >> 8, code & 255]));
    this.finish({ code, reason: "" });
  }
  /** 不打招呼直接断：电脑刚睡醒，这条多半已经不通了 */
  drop(reason: string): void { this.finish({ code: 1006, reason }); }

  private finish(end: SocketEnd) {
    if (this.ended) return;
    this.ended = true;
    clearInterval(this.timer);
    const { stream } = this;
    if (stream) {
      stream.end();
      setTimeout(() => stream.destroy(), 300).unref();
    } else {
      this.request.destroy();
    }
    this.options.onEnd(end);
  }

  private frame(kind: number, content: Buffer) {
    if (!this.stream?.writable) return;
    const mask = randomBytes(4), size = content.length, long = size >= 65536 ? 8 : size >= 126 ? 2 : 0;
    const head = Buffer.alloc(2 + long);
    head[0] = 0x80 | kind;
    head[1] = 0x80 | (long === 8 ? 127 : long === 2 ? 126 : size);
    if (long === 2) head.writeUInt16BE(size, 2);
    if (long === 8) head.writeBigUInt64BE(BigInt(size), 2);
    this.stream.write(Buffer.concat([head, mask, content.map((byte, i) => byte ^ mask[i & 3]!)]));
  }

  private take(data: Buffer) {
    this.heard = Date.now();
    this.waiting = this.waiting.length ? Buffer.concat([this.waiting, data]) : data;
    while (!this.ended && this.waiting.length >= 2) {
      const [first, second] = this.waiting as unknown as [number, number];
      const short = second & 127, at = short === 127 ? 10 : short === 126 ? 4 : 2;
      if (this.waiting.length < at) return;
      const size = short === 127 ? Number(this.waiting.readBigUInt64BE(2)) : short === 126 ? this.waiting.readUInt16BE(2) : short;
      // 论坛发来的不该有掩码，也没有商量过扩展
      if (second & 0x80 || first & 0x70 || size > MOST) return this.finish({ code: 1002, reason: "bad frame" });
      if (this.waiting.length < at + size) return;
      const content = this.waiting.subarray(at, at + size);
      this.waiting = this.waiting.subarray(at + size);
      this.got(first & 15, (first & 0x80) !== 0, content);
    }
  }

  private got(kind: number, last: boolean, content: Buffer) {
    if (kind === 9) return this.frame(10, content);
    if (kind === 10) return;
    if (kind === 8) {
      this.frame(8, content.subarray(0, 2));
      return this.finish({ code: content.length >= 2 ? content.readUInt16BE(0) : 1005, reason: content.subarray(2).toString("utf8") });
    }
    this.pieces.push(Buffer.from(content));
    this.size += content.length;
    if (this.size > MOST) return this.finish({ code: 1009, reason: "too big" });
    if (!last) return;
    const text = Buffer.concat(this.pieces).toString("utf8");
    this.pieces = [];
    this.size = 0;
    this.options.onText(text);
  }
}
