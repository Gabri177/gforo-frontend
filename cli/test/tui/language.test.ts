import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { langNamed } from "../../src/text/words.ts";
import { connected, file, setUp } from "../help.ts";
import { Terminal } from "../terminal.ts";

setUp();
const DOWN = "\u001b[B", ESC = "\u001b";
const kept = () => (JSON.parse(fs.readFileSync(file("settings.json"), "utf8")) as { lang?: string }).lang;
const open = async () => {
  await (await connected()).close();
  const term = new Terminal([], { columns: 110, rows: 30 });
  await term.see("好友");
  return term;
};

test("语言的名字，两种写法都认", () => {
  for (const name of ["zh", "中文", "中", "Chinese"]) assert.equal(langNamed(name), "zh", name);
  for (const name of ["en", "EN", "English", "英文", "英语"]) assert.equal(langNamed(name), "en", name);
  for (const name of ["", "fr", "日本語"]) assert.equal(langNamed(name), undefined, name);
});

test("/language：上下选的时候整个屏幕先换给人看，Esc 退回去，回车才记住", async () => {
  const term = await open(), was = kept();
  await term.type("/language");
  await term.see("English");
  term.paste(DOWN);
  await term.see("Friends");
  assert.doesNotMatch(term.text, /好友/);
  term.paste(ESC);
  await term.see("好友");
  assert.equal(kept(), was);
  await term.type("/语言");
  await term.see("English");
  term.paste(DOWN);
  await term.see("Friends");
  term.press("enter");
  await term.see("OK, English from now on");
  assert.equal(kept(), "en");
  term.press("ctrl+c");
  term.press("ctrl+c");
  await term.ended();
  // 电脑还是中文的，再打开也是英文
  const again = new Terminal([], { columns: 110, rows: 30 });
  await again.see("Friends");
  await again.type("/language 中文");
  await again.see("好，以后都说中文");
  await again.see("好友");
  assert.equal(kept(), "zh");
});
