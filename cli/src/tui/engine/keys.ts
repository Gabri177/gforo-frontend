import { StringDecoder } from "node:string_decoder";

export type KeyName = "enter" | "tab" | "escape" | "backspace" | "delete" | "insert" | "up" | "down" | "left" | "right" | "home" | "end" | "pageup" | "pagedown" | "f1" | "space" | (string & {});
/** 人按的，和终端自己说的 */
export type Input =
  /** 单个字母的快捷键，name 就是那个小写字母 */
  | { is: "key"; name: KeyName; ctrl: boolean; alt: boolean; shift: boolean }
  | { is: "text"; text: string }
  | { is: "paste"; text: string }
  | { is: "mouse"; what: "press" | "release" | "drag" | "up" | "down"; x: number; y: number }
  | { is: "focus"; on: boolean }
  /** 终端回答的话，见 terminal.ts */
  | { is: "answer"; about: "position"; x: number; y: number }
  | { is: "answer"; about: "mode"; mode: number; state: number }
  | { is: "answer"; about: "keyboard" }
  | { is: "answer"; about: "background"; color: number }
  | { is: "answer"; about: "device" };

const LETTERS: Record<string, KeyName> = { A: "up", B: "down", C: "right", D: "left", H: "home", F: "end", P: "f1", Q: "f2", R: "f3", S: "f4", Z: "tab" };
const NUMBERS: Record<string, KeyName> = { 1: "home", 2: "insert", 3: "delete", 4: "end", 5: "pageup", 6: "pagedown", 7: "home", 8: "end", 11: "f1", 12: "f2", 13: "f3", 14: "f4", 15: "f5", 17: "f6", 18: "f7", 19: "f8", 20: "f9", 21: "f10", 23: "f11", 24: "f12" };
const CODES: Record<number, KeyName> = { 9: "tab", 13: "enter", 27: "escape", 32: "space", 127: "backspace", 57414: "enter" };
const PASTE_END = "\x1b[201~";
/** 单独一个 Esc 要等这么久，才知道后面没有别的了。网慢时终端会分两次送来 */
const ALONE_MS = 40;
/** 看不懂的一长串，到这么长就不等了 */
const LONGEST = 4096;

const key = (name: KeyName, modifiers = 1): Input => { const bits = Math.max(0, modifiers - 1); return { is: "key", name, shift: (bits & 1) > 0, alt: (bits & 2) > 0, ctrl: (bits & 4) > 0 }; };

/** 把终端送来的字节认成按键。一个键可能分几次到，一次也可能来好多个。 */
export class Keys {
  private readonly decoder = new StringDecoder("utf8");
  private readonly emit: (input: Input) => void;
  private rest = "";
  private pasted: string | null = null;
  private timer: NodeJS.Timeout | undefined;

  constructor(emit: (input: Input) => void) {
    this.emit = emit;
  }

  feed(chunk: Uint8Array): void {
    clearTimeout(this.timer);
    this.rest += this.decoder.write(chunk);
    this.read();
    // 停在一半的：如果是人按的 Esc，后面不会再有了
    if (this.rest && this.pasted === null) this.timer = setTimeout(() => this.giveUp(), ALONE_MS);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.rest = "";
    this.pasted = null;
  }

  private giveUp(): void {
    const rest = this.rest;
    this.rest = "";
    if (rest === "\x1b") this.emit(key("escape"));
    else if (rest === "\x1b\x1b") this.emit(key("escape"));
    // 别的是没送完的控制串，不能当成字打进去；只认 Alt 加一个字
    else if (/^\x1b[[O]$/.test(rest)) this.emit({ is: "key", name: rest[1], alt: true, ctrl: false, shift: false });
  }

  private read(): void {
    while (this.rest) {
      if (this.pasted !== null) {
        const end = this.rest.indexOf(PASTE_END);
        if (end < 0) {
          // 结尾的记号可能正好被切成两半，留着最后几个字
          const keep = Math.min(this.rest.length, PASTE_END.length - 1);
          this.pasted += this.rest.slice(0, this.rest.length - keep);
          this.rest = this.rest.slice(this.rest.length - keep);
          return;
        }
        const text = this.pasted + this.rest.slice(0, end);
        this.rest = this.rest.slice(end + PASTE_END.length);
        this.pasted = null;
        this.emit({ is: "paste", text });
        continue;
      }
      const used = this.one(this.rest);
      if (used === 0) {
        if (this.rest.length <= LONGEST) return;
        this.rest = "";
        return;
      }
      this.rest = this.rest.slice(used);
    }
  }

  /** 认出开头的一个，返回用掉几个字；0 是还没送完 */
  private one(text: string): number {
    const code = text.charCodeAt(0);
    if (code === 0x1b) return this.escape(text);
    if (code < 0x20 || code === 0x7f) {
      if (code === 0x0d) this.emit(key("enter"));
      else if (code === 0x09) this.emit(key("tab"));
      else if (code === 0x7f || code === 0x08) this.emit(key("backspace"));
      // Ctrl+J 就是换行，每个终端都行
      else if (code === 0x0a) this.emit({ is: "key", name: "enter", ctrl: true, alt: false, shift: false });
      else if (code === 0) this.emit({ is: "key", name: "space", ctrl: true, alt: false, shift: false });
      else this.emit({ is: "key", name: code < 0x1b ? String.fromCharCode(code + 96) : ["\\", "]", "^", "_"][code - 0x1c], ctrl: true, alt: false, shift: false });
      return 1;
    }
    let end = 1;
    while (end < text.length && text.charCodeAt(end) >= 0x20 && text.charCodeAt(end) !== 0x7f) end++;
    const plain = text.slice(0, end).replace(/[\x80-\x9f]/g, "");
    if (plain) this.emit({ is: "text", text: plain });
    return end;
  }

  private escape(text: string): number {
    if (text.length === 1) return 0;
    const next = text[1];
    if (next === "[") return this.control(text);
    if (next === "O") {
      if (text.length < 3) return 0;
      if (LETTERS[text[2]]) this.emit(key(LETTERS[text[2]]));
      return 3;
    }
    // OSC、DCS、APC：终端的回答，到 BEL 或 ESC \ 为止
    if (next === "]" || next === "P" || next === "_") {
      const found = /^\x1b[\]P_]([^\x07\x1b]*)(\x07|\x1b\\)/.exec(text);
      if (!found) return /^\x1b[\]P_][^\x07\x1b]*\x1b?$/.test(text) ? 0 : 2;
      const color = /^11;rgba?:([\da-f]{1,4})\/([\da-f]{1,4})\/([\da-f]{1,4})/i.exec(found[1]);
      if (next === "]" && color) {
        const [r, g, b] = color.slice(1).map((part) => Math.round((Number.parseInt(part, 16) / (16 ** part.length - 1)) * 255));
        this.emit({ is: "answer", about: "background", color: (r << 16) | (g << 8) | b });
      }
      return found[0].length;
    }
    if (next === "\x1b") {
      // Esc 按得很快，或者 Alt 加方向键
      if (text.length === 2) return 0;
      this.emit(key("escape"));
      return 1;
    }
    if (next === "\r") this.emit({ is: "key", name: "enter", alt: true, ctrl: false, shift: false });
    else if (next === "\x7f" || next === "\b") this.emit({ is: "key", name: "backspace", alt: true, ctrl: false, shift: false });
    else if (next === "\t") this.emit({ is: "key", name: "tab", alt: true, ctrl: false, shift: false });
    else if (next >= " ") {
      const char = String.fromCodePoint(text.codePointAt(1) ?? 0x20);
      this.emit({ is: "key", name: char.toLowerCase(), alt: true, ctrl: false, shift: char !== char.toLowerCase() });
      return 1 + char.length;
    } else {
      this.emit(key("escape"));
      return 1;
    }
    return 2;
  }

  private control(text: string): number {
    const found = /^\x1b\[([<=>?]?)([\d;:]*)([ -/]*)([@-~])/.exec(text);
    if (!found) return /^\x1b\[[<=>?]?[\d;:]*[ -/]*$/.test(text) ? 0 : 2;
    const [all, sign, inside, between, last] = found;
    const numbers = inside.split(";").map((part) => Number.parseInt(part, 10) || 0), [first = 0, second = 1] = numbers;
    if (sign === "<" && (last === "M" || last === "m")) this.mouse(numbers, last === "m");
    else if (sign === "?") {
      if (between === "$" && last === "y") this.emit({ is: "answer", about: "mode", mode: first, state: second });
      else if (last === "u") this.emit({ is: "answer", about: "keyboard" });
      else if (last === "c") this.emit({ is: "answer", about: "device" });
    } else if (sign) return all.length;
    else if (last === "~") {
      if (first === 200) this.pasted = "";
      else if (first === 27 && numbers.length === 3) this.coded(numbers[2], second);
      else if (NUMBERS[first]) this.emit(key(NUMBERS[first], numbers.length > 1 ? second : 1));
    } else if (last === "u") this.coded(first, numbers.length > 1 ? second : 1);
    else if (last === "I" || last === "O") this.emit({ is: "focus", on: last === "I" });
    // Shift+F3 和“光标在哪”的回答长得一样，F3 没有用到，都当成回答
    else if (last === "R" && numbers.length === 2) this.emit({ is: "answer", about: "position", x: second - 1, y: first - 1 });
    else if (last === "Z") this.emit(key("tab", 2));
    else if (LETTERS[last]) this.emit(key(LETTERS[last], numbers.length > 1 ? second : 1));
    return all.length;
  }

  /** 新式的写法：编号加上按住了什么 */
  private coded(code: number, modifiers: number): void {
    // 老式写法里 Ctrl+J、Ctrl+M、Ctrl+H 就是换行、回车和退格，新式的也一样
    const same = (modifiers - 1) & 4 ? { 104: "backspace", 106: "enter", 109: "enter" }[code] : undefined;
    if (same) this.emit(key(same, code === 106 ? 5 : 1));
    else if (CODES[code]) this.emit(key(CODES[code], modifiers));
    else if (code >= 0x20 && code < 0xe000) {
      const pressed = key(String.fromCodePoint(code).toLowerCase(), modifiers);
      if (pressed.is === "key" && !pressed.ctrl && !pressed.alt) this.emit({ is: "text", text: pressed.shift ? pressed.name.toUpperCase() : pressed.name });
      else this.emit(pressed);
    }
  }

  private mouse([button, x, y]: number[], released: boolean): void {
    const at = { x: Math.max(0, (x ?? 1) - 1), y: Math.max(0, (y ?? 1) - 1) };
    if (button & 64) this.emit({ is: "mouse", what: (button & 3) === 0 ? "up" : "down", ...at });
    else if ((button & 3) === 0) this.emit({ is: "mouse", what: released ? "release" : button & 32 ? "drag" : "press", ...at });
  }
}
