import assert from "node:assert/strict";
import { test } from "node:test";
import { contrast, from256, to256 } from "../../src/tui/engine/color.ts";
import { clean, cleanLine, cleanTitle } from "../../src/tui/engine/clean.ts";
import { type Input, Keys } from "../../src/tui/engine/keys.ts";
import { Frame, paint } from "../../src/tui/engine/screen.ts";
import { styleOf } from "../../src/tui/engine/style.ts";
import { fit, glyphs, glyphWidth, textWidth } from "../../src/tui/engine/width.ts";
import { THEMES } from "../../src/tui/themes.ts";

test("宽度：中文、表情、叠起来的字", () => {
  for (const [text, width] of [["abc", 3], ["中文", 4], ["，。", 4], ["ｆｕｌｌ", 8], ["한국어", 6], ["カタカナ", 8], ["👍", 2], ["👩‍👩‍👧", 2], ["👍🏽", 2], ["❤️", 2], ["❤", 1], ["🇨🇳", 2], ["1️⃣", 2], ["é", 1], ["e\u0301", 1], ["ไทย", 3], ["𠮷", 2], ["—", 1], ["─", 1], ["⠿", 1], ["", 0], ["ะ", 1]] as const)
    assert.equal(textWidth(text), width, JSON.stringify(text));
  assert.equal(fit("你好世界", 5), "你好…");
  assert.equal(fit("你好世界", 8), "你好世界");
  assert.equal(fit("你好世界", 1), "…");
  assert.equal(fit("abc", 0), "");
  assert.deepEqual(glyphs("a中👩‍👩‍👧"), ["a", "中", "👩‍👩‍👧"]);
});

test("洗字：控制的都拿掉，正常的不动", () => {
  const nasty = ["\x1b[31mred\x1b[0m", "\x1b]0;title\x07x", "\x1b]52;c;aGk=\x07", "\x9b31m", "a\rb", "\u202eabc\u202c", "a\u200bb", "\x1bP+q\x1b\\", "\x00\x08\x7f", "a\u{e0041}b", "\ud800x"];
  for (const text of nasty) assert.doesNotMatch(clean(text), /[\x00-\x09\x0b-\x1f\x7f-\x9f\u200b\u202a-\u202e\u{e0000}-\u{e0fff}]/u, JSON.stringify(text));
  for (const text of ["你好，世界！", "hello\nworld", "👩‍👩‍👧 ❤️‍🔥 🏴‍☠️ 🇨🇳", "naïve café", "नमस्ते", "می‌خواهم"]) assert.equal(clean(text), text.normalize("NFC"));
  assert.ok(clean("a" + "\u0301".repeat(50)).length <= 6);
  assert.equal(clean("\x1b[1;31mred\x1b[0m \x1b]8;;http://x\x1b\\link\x1b]8;;\x07 \x9b2Kok"), "red link ok");
  assert.equal(clean("\x1b]0;没写完的不会吃掉后面的字"), "]0;没写完的不会吃掉后面的字");
  assert.equal(cleanLine("  a \n b\t"), "a b");
  assert.doesNotMatch(cleanTitle("a;b\\c\x07\x1b"), /[;\\\x07\x1b]/);
});

const heard = (...chunks: (string | Buffer)[]) => { const got: Input[] = [], keys = new Keys((input) => got.push(input)); for (const chunk of chunks) keys.feed(Buffer.from(chunk)); keys.stop(); return got; };
const brief = (input: Input) => (input.is === "key" ? `${input.ctrl ? "C-" : ""}${input.alt ? "A-" : ""}${input.shift ? "S-" : ""}${input.name}` : input.is === "text" || input.is === "paste" ? `${input.is}:${input.text}` : input.is);

test("按键：老式和新式的写法，切碎了也认得", () => {
  const cases: [string, string[]][] = [
    ["a", ["text:a"]], ["你好", ["text:你好"]], ["\r", ["enter"]], ["\n", ["C-enter"]], ["\x1b\r", ["A-enter"]], ["\x1b[13;2u", ["S-enter"]], ["\x1b[27;2;13~", ["S-enter"]], ["\x1b[A", ["up"]], ["\x1bOA", ["up"]], ["\x1b[1;5C", ["C-right"]],
    ["\x03", ["C-c"]], ["\x1b[99;5u", ["C-c"]], ["\x1b[106;5u", ["C-enter"]], ["\x1b[Z", ["S-tab"]], ["\x1b[5~", ["pageup"]], ["\x1b[3~", ["delete"]], ["\x1bb", ["A-b"]], ["\x7f", ["backspace"]], ["\x1b\x7f", ["A-backspace"]], ["\x1b[I", ["focus"]],
    ["\x1b[200~a\nb\x1b[31mc\x1b[201~d", ["paste:a\nb\x1b[31mc", "text:d"]], ["\x1b[<0;5;6M", ["mouse"]], ["\x1b[?2026;2$y", ["answer"]], ["\x1b]11;rgb:1111/2222/3333\x1b\\", ["answer"]], ["\x1b[24;80R", ["answer"]], ["x\x1b[Ay", ["text:x", "up", "text:y"]],
  ];
  for (const [bytes, wanted] of cases) {
    assert.deepEqual(heard(bytes).map(brief), wanted, JSON.stringify(bytes));
    const raw = Buffer.from(bytes);
    const split = heard(...Array.from(raw, (_, index) => raw.subarray(index, index + 1))).map(brief);
    // 字是一个一个到的，连起来看
    assert.equal(split.join("").replaceAll("text:", ""), wanted.join("").replaceAll("text:", ""), `split ${JSON.stringify(bytes)}`);
  }
  const color = heard("\x1b]11;rgb:ffff/8080/0000\x07")[0];
  assert.ok(color.is === "answer" && color.about === "background" && color.color === 0xff8000);
});

test("按键：乱七八糟的字节不会出错，也不会混进控制字符", () => {
  let seed = 7;
  const random = (most: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % most; };
  for (let round = 0; round < 400; round++) {
    const bytes = Buffer.from(Array.from({ length: 1 + random(60) }, () => (random(3) === 0 ? 0x1b : random(4) === 0 ? 0x5b : random(256))));
    for (const input of heard(bytes)) if (input.is === "text") assert.doesNotMatch(input.text, /[\x00-\x1f\x7f-\x9f]/);
  }
});

test("单独的 Esc 过一会儿就算数", async () => {
  const got: Input[] = [], keys = new Keys((input) => got.push(input));
  keys.feed(Buffer.from("\x1b"));
  assert.equal(got.length, 0);
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.deepEqual(got.map(brief), ["escape"]);
});

test("只写变了的格子", () => {
  const options = { depth: "true", erases: true } as const, one = new Frame(40, 5), two = new Frame(40, 5);
  one.put(2, 1, "你好 world", styleOf({ fg: 0xffffff }));
  two.copyFrom(one);
  assert.equal(paint(one, two, options), "");
  two.put(8, 1, "W", styleOf({ fg: 0xffffff }));
  assert.ok(paint(one, two, options).length < 45);
  // 盖住半个中文，另一半变成空格
  two.put(3, 1, "x", 0);
  assert.equal(two.line(1).slice(0, 6), "   x好 ");
});

/** 一个很小的终端，只认画屏幕该用的几样。来了别的就是出错了 */
class Tiny {
  cells: string[][] = [];
  x = 0;
  y = 0;
  readonly width: number;
  constructor(width: number, height: number) { this.width = width; this.cells = Array.from({ length: height }, () => new Array<string>(width).fill(" ")); }
  write(bytes: string): void {
    for (const part of bytes.match(/\x1b\[[0-9;:?]*[A-Za-z]|[^\x1b]+|\x1b/g) ?? []) {
      const [, numbers = "", what = ""] = /^\x1b\[([0-9;:?]*)([A-Za-z])$/.exec(part) ?? [], [a = 1, b = 1] = numbers.split(";").map((n) => Number(n) || 1);
      if (what === "H") { this.y = a - 1; this.x = b - 1; }
      else if (what === "C") this.x += a;
      else if (what === "K") this.cells[this.y].fill(" ", this.x);
      else if (what === "J") for (const row of this.cells) row.fill(" ");
      else if (what === "m" || /^\?25/.test(numbers)) continue;
      else if (part.startsWith("\x1b")) assert.fail(`unexpected ${JSON.stringify(part)}`);
      else for (const glyph of glyphs(part)) {
        assert.doesNotMatch(glyph, /[\x00-\x1f\x7f-\x9f]/);
        const row = this.cells[this.y], wide = glyphWidth(glyph);
        if (row[this.x] === "") row[this.x - 1] = " ";
        if (row[this.x + wide] === "") row[this.x + wide] = " ";
        row[this.x] = glyph;
        if (wide === 2) row[this.x + 1] = "";
        this.x += wide;
        assert.ok(this.x <= this.width, "wrote past the edge");
      }
    }
  }
  text(): string[] { return this.cells.map((row) => row.join("")); }
}

test("随便画什么、随时变大小，终端上的和该有的一模一样", () => {
  let seed = 7;
  const random = (most: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % most; };
  const pool = ["a", "word", " ", "  ", "中文", "，", "↑↓", "⠶⠒", "👍", "👩‍👩‍👧", "e\u0301", "›", "\x1b[31m", "\x1b]0;x\x07", "\r\n", "\u202e", "\x9b2J", "ไทย", "🇨🇳"], looks = [styleOf({}), styleOf({ fg: 0xff0000 }), styleOf({ bg: 0x003300, bold: true })];
  let width = 30, height = 6, before: Frame | null = null, tiny = new Tiny(width, height);
  for (let n = 0; n < 3000; n++) {
    if (random(40) === 0) { width = 1 + random(60); height = 1 + random(12); before = null; tiny = new Tiny(width, height); }
    const frame = new Frame(width, height);
    if (before && random(3)) frame.copyFrom(before); else frame.clear(looks[random(3)]);
    for (let times = random(12); times >= 0; times--) frame.put(random(width + 4) - 2, random(height), Array.from({ length: 1 + random(6) }, () => pool[random(pool.length)]).join(""), looks[random(3)]);
    if (random(3) === 0) frame.fill(random(width), random(height), random(width), 1 + random(2), looks[random(3)]);
    frame.cursor = random(2) ? { x: random(width), y: random(height) } : null;
    tiny.write(paint(before, frame, { depth: "true", erases: random(2) === 0 }));
    assert.deepEqual(tiny.text(), Array.from({ length: height }, (_, y) => frame.line(y)), `step ${n}`);
    if (frame.cursor) assert.deepEqual([tiny.x, tiny.y], [frame.cursor.x, frame.cursor.y]);
    before = frame;
  }
});

test("每个主题都看得清：全部颜色，和换成 256 色以后", () => {
  for (const { name, colors } of THEMES)
    for (const convert of [(color: number) => color, (color: number) => from256(to256(color))])
      for (const on of ["bg", "selected", "raised"] as const) {
        const least = (role: string, color: number, ratio: number) => assert.ok(contrast(convert(color), convert(colors[on])) >= ratio, `${name} ${role} on ${on}: ${contrast(convert(color), convert(colors[on])).toFixed(2)}`);
        least("ink", colors.ink, 7);
        for (const role of ["muted", "accent", "fresh", "good", "bad", "link"] as const) least(role, colors[role], 4.5);
        colors.people.forEach((color, index) => least(`person ${index}`, color, 4.5));
        assert.ok(contrast(convert(colors.onAccent), convert(colors.accent)) >= 4.5, `${name} onAccent`);
      }
});
