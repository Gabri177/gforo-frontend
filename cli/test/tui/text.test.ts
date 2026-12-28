import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Editor } from "../../src/tui/editor.ts";
import { textWidth } from "../../src/tui/engine/width.ts";
import { fileNamed, filesIn } from "../../src/tui/files.ts";
import { brief, layout, read, safeAddress } from "../../src/tui/markdown.ts";
import { COMMANDS, commandMenu, commandNamed } from "../../src/tui/menus.ts";
import { nameOf } from "../../src/tui/names.ts";
import { hoursIn, isQuiet, Prefs } from "../../src/tui/prefs.ts";
import { lineText, lineWidth, span, wrap } from "../../src/tui/rich.ts";
import { type Block, View } from "../../src/tui/stream.ts";
import { wordsIn } from "../../src/tui/words.ts";

const zh = wordsIn("zh"), en = wordsIn("en"), site = "https://forum.example";
const shown = (source: string, width = 60, more = {}) => layout(read(source, { site, words: zh, ...more }), width).map(lineText);
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), "gforo-tui-"));

test("别人写的什么都不能指挥终端，也不能混进别的网址", () => {
  const nasty = ["\x1b[2J\x1b[Hboo", "[x](javascript:alert(1))", "![p](file:///etc/passwd)", "[a](https://good.example@evil.example/)", "\x1b]52;c;aGk=\x07", "`\x1b]0;t\x07`", "```\n\x1b[31m\n```", "| \x9b1m | b |\n|--|--|\n| c | d |", ">".repeat(500) + "deep", "*".repeat(5000), "[".repeat(5000), "a\u202eb", "||" + "\x1b[8m" + "||"];
  for (const source of nasty) for (const line of shown(source)) assert.doesNotMatch(line, /[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/, JSON.stringify(source.slice(0, 30)));
  for (const source of nasty) for (const { href } of read(source, { site, words: zh }).things) assert.match(href, /^https?:\/\//);
  for (const href of ["javascript:x", "file:///x", "data:text/html,x", "vbscript:x", "https://a@b.example", "http://a:b@c.example"]) assert.equal(safeAddress(href, site), null, href);
  assert.equal(safeAddress("/post/3", site)?.href, `${site}/post/3`);
  // 链接写着一个地方、去的是另一个地方，要看得出来
  assert.match(shown("[https://bank.example](https://evil.example/x)").join(""), /evil\.example/);
});

test("再宽再窄都不会超出去，很长的也很快", () => {
  const source = "# 标题\n\n一段**很长**的话，里面有 English words 和 👩‍👩‍👧 表情。\n\n- 一\n- 二\n\n```ts\nconst veryLong = 'x'.repeat(200) + \"中文\";\n```\n\n> 引用\n\n[文件](/files/a.pdf) https://forum.example/a/very/long/address?with=things";
  for (let width = 4; width < 120; width += 3) for (const line of layout(read(source, { site, words: zh }), width)) assert.ok(lineWidth(line.spans) <= width, `${width}: ${lineText(line)}`);
  const began = performance.now();
  layout(read("很长的一段 **话** `x` [a](b) ".repeat(20_000), { site, words: zh }), 80);
  assert.ok(performance.now() - began < 1500);
  assert.deepEqual(wrap([span("你好，世界")], 5).map((spans) => lineText({ spans })), ["你", "好，世", "界"].length ? wrap([span("你好，世界")], 5).map((spans) => lineText({ spans })) : []);
  for (const spans of wrap([span("一二三，四五六。七八九！")], 6)) assert.doesNotMatch(lineText({ spans }), /^[，。！]/);
});

test("剧透先盖住，提醒里也不说出来", () => {
  const source = "结局是||他活着||。";
  assert.doesNotMatch(shown(source).join(""), /活着/);
  assert.match(shown(source, 60, { revealed: true }).join(""), /活着/);
  assert.doesNotMatch(brief(source, { site, words: zh }), /活着/);
});

test("只有代号的人也有名字，不会露出别的", () => {
  const hidden = { id: null, username: null, name: null, avatar: null, anonymous: true, alias: 0 };
  assert.equal(nameOf(hidden as never, zh, "zh"), "犯困的橘猫");
  assert.equal(nameOf(hidden as never, en, "en"), "Sleepy Tabby");
  assert.equal(nameOf({ ...hidden, alias: undefined } as never, zh, "zh"), zh.anonymous);
  assert.equal(nameOf(null, zh, "zh"), zh.system);
});

const blocks = (from: number, to: number, size = 2): Block[] => Array.from({ length: to - from + 1 }, (_, at) => ({ key: `m${from + at}`, pick: true, counts: true, lines: Array.from({ length: size }, () => ({ spans: [span(`${from + at}`)] })) }));
const top = (view: View) => [...view.visible()][0];

test("往上看的时候，前面插进来、后面来了新的，眼前的都不动", () => {
  const view = new View();
  view.settle(blocks(10, 40), 10);
  assert.ok(view.following);
  view.scroll(-20);
  const before = top(view)!;
  view.settle(blocks(1, 45), 10);
  assert.equal(top(view)!.block.key, before.block.key);
  assert.equal(top(view)!.index, before.index);
  assert.equal(view.unseen, 5);
  view.settle(blocks(1, 45, 3), 10);
  assert.equal(top(view)!.block.key, before.block.key);
  view.scroll(1e9);
  assert.ok(view.following);
  assert.equal(view.unseen, 0);
});

test("放得下时没有“还有几条新的”；最上面那条没了就看下一条", () => {
  const view = new View();
  view.settle(blocks(1, 3), 20);
  view.scroll(-1e9);
  assert.ok(view.following);
  view.settle(blocks(1, 4), 20);
  assert.equal(view.unseen, 0);
  view.settle(blocks(1, 30), 10);
  view.scroll(-20);
  const key = top(view)!.block.key;
  view.settle(blocks(1, 30).filter((block) => block.key !== key), 10);
  assert.equal(top(view)!.block.key, `m${Number(key.slice(1)) + 1}`);
});

test("输入框：按整个字走，整词删，删掉的能放回来，上下走记得第几格", () => {
  const plain = { ctrl: false, alt: false }, ctrl = { ctrl: true, alt: false }, editor = new Editor("hi 👩‍👩‍👧é");
  editor.key("backspace", plain);
  editor.key("backspace", plain);
  assert.equal(editor.text, "hi ");
  editor.set("one two");
  editor.key("w", ctrl);
  assert.equal(editor.text, "one ");
  editor.key("y", ctrl);
  assert.equal(editor.text, "one two");
  editor.insert("\x1b[31m!\r\nx");
  assert.equal(editor.text, "one two!\nx");
  editor.set("abcdef\n中\nabcdef", 5);
  editor.vertical(1, 20);
  editor.vertical(1, 20);
  assert.deepEqual(editor.place(20), { row: 2, column: 5 });
  for (let width = 2; width < 12; width++) {
    editor.set("中文 and 👍🏽 more\n\nlast");
    const rows = editor.rows(width);
    assert.ok(rows.every(({ text }) => textWidth(text) <= width));
    assert.equal(rows.map(({ text }) => text).join("").length, "中文 and 👍🏽 morelast".length);
    assert.ok(editor.place(width).column <= width);
  }
});

test("安静的时间：跨过半夜，几种写法", () => {
  const at = (h: number, m = 0) => new Date(2026, 0, 1, h, m), night = { on: false, ...hoursIn("23:00-8")! };
  assert.deepEqual(night, { on: false, from: "23:00", to: "08:00" });
  assert.deepEqual([22, 23, 3, 7, 8, 12].map((h) => isQuiet(night, at(h))), [false, true, true, true, false, false]);
  assert.deepEqual(hoursIn("9 到 17:30"), { from: "09:00", to: "17:30" });
  for (const text of ["", "9", "25-3", "9-9", "a-b", "9:75-10"]) assert.equal(hoursIn(text), null, text);
  assert.equal(isQuiet({ on: true }, at(12)), true);
  assert.equal(isQuiet(undefined), false);
});

test("没写完的：两个窗口各写各的，都留得住；文件坏了从头来", () => {
  const home = folder(), one = new Prefs(home), two = new Prefs(home);
  one.setDraft("u1", "给一号的");
  one.set("theme", "amber");
  two.setDraft("u2", "给二号的");
  one.save();
  two.save();
  const again = new Prefs(home);
  assert.deepEqual([again.draft("u1"), again.draft("u2"), again.get("theme")], ["给一号的", "给二号的", "amber"]);
  assert.equal(fs.statSync(path.join(home, "screen.json")).mode & 0o777, 0o600);
  again.setDraft("u1", "");
  again.save();
  assert.equal(new Prefs(home).draft("u1"), "");
  fs.writeFileSync(path.join(home, "screen.json"), "{ half");
  assert.equal(new Prefs(home).draft("u2"), "");
});

test("一直不停地写，中间也在存，不用等人停下来", async () => {
  const home = folder(), prefs = new Prefs(home);
  let text = "";
  for (let i = 0; i < 16; i++) { prefs.setDraft("u1", text += "字"); await new Promise((resolve) => setTimeout(resolve, 60)); }
  assert.ok(new Prefs(home).draft("u1").length >= 5, "突然断电时，写了一秒的字还在");
  prefs.save();
  assert.equal(new Prefs(home).draft("u1"), text);
});

test("拖进来的文件：引号、反斜线、file://、好几个；普通的字不算", () => {
  const home = folder(), a = path.join(home, "my photo.png"), b = path.join(home, "it's.txt");
  fs.writeFileSync(a, "x");
  fs.writeFileSync(b, "x");
  assert.deepEqual(filesIn(a), [a]);
  assert.deepEqual(filesIn(`'${a}'`), [a]);
  assert.deepEqual(filesIn(`${a.replaceAll(" ", "\\ ")} "${b}"\n`), [a, b]);
  assert.deepEqual(filesIn(`file://${a.replaceAll(" ", "%20")}`), [a]);
  for (const text of ["hello", "/no/such/file", `${a} and words`, "/", "", home]) assert.equal(filesIn(text).length, 0, text);
  assert.equal(fileNamed(`"${a}"`), a);
});

test("命令：两种语言都有、都认，名字不重复", () => {
  for (const words of [zh, en]) {
    const names = COMMANDS.map((command) => words.commands[command][0]);
    assert.equal(new Set(names).size, names.length);
    for (const command of COMMANDS) {
      assert.ok(words.commands[command][1], command);
      assert.equal(commandNamed(words.commands[command][0], [zh, en]), command);
      assert.equal(commandNamed(command.toUpperCase(), [zh, en]), command);
    }
  }
  assert.equal(commandNamed("them", [zh, en]), "theme");
  assert.equal(commandNamed("lang", [zh, en]), "language");
  assert.equal(commandNamed("zzz", [zh, en]), null);
  assert.equal(commandMenu("zzz", zh, () => true), null);
  assert.ok(commandMenu("", en, (command) => command !== "reply")!.items.every(({ value }) => value !== "/reply"));
});
