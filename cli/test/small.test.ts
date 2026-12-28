import assert from "node:assert/strict";
import { test } from "node:test";
import { findName, nearest, parse, postId, split } from "../src/commands/parse.ts";
import { kindOf, withoutPlace } from "../src/core/photo.ts";
import { setColour, show, tidy } from "../src/text/style.ts";
import { fit, width, wrap } from "../src/text/width.ts";
import { systemLang } from "../src/text/words.ts";
import { markdown } from "../src/view/markdown.ts";

const bytes = (...parts: (number[] | string)[]) => Uint8Array.from(parts.flatMap((part) => (typeof part === "string" ? [...Buffer.from(part, "latin1")] : part)));
const segment = (mark: number, body: Uint8Array) => bytes([0xff, mark, (body.length + 2) >> 8, (body.length + 2) & 255], [...body]);

test("photos lose the place they were taken, keep the picture and which way is up", () => {
  const tiff = (turn: number) => bytes("MM", [0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0]), picture = bytes([0xff, 0xda, 0, 2], "the picture itself", [0xff, 0xd9]);
  const jfif = segment(0xe0, bytes("JFIF", [0, 1, 1, 0, 0, 1, 0, 1, 0, 0])), table = segment(0xdb, bytes("table"));
  const photo = (turn: number) => bytes([0xff, 0xd8], [...jfif], [...segment(0xe1, bytes("Exif", [0, 0], [...tiff(turn)], "GPS 41.38 N 2.17 E"))], [...segment(0xe1, bytes("http://ns.adobe.com/xap/1.0/ GPS"))], [...segment(0xed, bytes("IPTC Barcelona"))], [...table], [...picture]);
  for (const turn of [1, 6]) {
    const got = Buffer.from(withoutPlace(photo(turn))), said = got.toString("latin1");
    assert.equal(kindOf(got), "jpeg");
    assert.doesNotMatch(said, /GPS|Barcelona|adobe/);
    assert.ok(said.endsWith(Buffer.from(picture).toString("latin1")) && said.includes("table"));
    assert.equal(said.includes("Exif"), turn === 6);
    assert.deepEqual(Buffer.from(withoutPlace(got)).includes("GPS"), false);
  }
  const plain = bytes([0xff, 0xd8], [...jfif], [...table], [...picture]);
  assert.equal(withoutPlace(plain), plain, "nothing to remove: not touched");
  // 断了的、乱写的长度：原样传，由论坛去判断，绝不崩
  for (let size = 0; size < photo(6).length; size += 3) assert.doesNotThrow(() => withoutPlace(photo(6).slice(0, size)));
});

test("typed words: quotes, dropped files, typos, numbers and addresses of posts", () => {
  assert.deepEqual(split(`post "周末 看海" it\\'s 'a b' /a\\ b.png`), ["post", "周末 看海", "it's", "a b", "/a b.png"]);
  assert.equal(nearest("fede", ["feed", "read", "friends"]), "feed");
  assert.equal(nearest("chta", ["chat", "watch"]), "chat");
  assert.equal(nearest("完全不像", ["feed", "read"]), undefined);
  assert.deepEqual(findName(["--json", "feed", "x"]), { name: "feed", rest: ["--json", "x"] });
  for (const text of ["12", "#12", "https://a.example/post/12", "https://a.example/post/12#floor-3", "/post/12"]) assert.equal(postId(text), 12, text);
  for (const text of ["", "0", "abc", "-3", "12abc", "https://a.example/user/12"]) assert.throws(() => postId(text), text);
  assert.throws(() => parse(["--bord", "1"], { options: { board: "text" } }), (error: { info: { detail: string } }) => error.info.detail.includes("--board"));
  assert.deepEqual(parse(["--", "--json"], { options: {} }).words, ["--json"]);
});

test("what others wrote can't steer the terminal, whatever way it is hidden", () => {
  setColour(false);
  const evil = ["\u001b[2J", "\u001b]0;title\u0007", "\u001b]52;c;aGk=\u0007", "\u009b31m", "\u0090q\u009c", "\u202eabc", "\u2066x", "\r上一行没了", "\u0008\u0008", "\u001b]8;;http://bad\u001b\\link\u001b]8;;\u001b\\"];
  const harmful = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;
  for (const text of evil) {
    for (const where of [text, `**${text}**`, `\`${text}\``, `\`\`\`\n${text}\n\`\`\``, `[${text}](http://a.example/${text})`, `# ${text}`, `- ${text}`, `> ${text}`, `||${text}||`, `![${text}](/file/x)`]) {
      assert.doesNotMatch(markdown(where, { site: "http://a.example", room: 40, spoilers: true }).text, harmful, JSON.stringify(where));
    }
    assert.doesNotMatch(show`${text}`.text, harmful);
  }
});

test("nothing gets wider than the room, and no letter is lost", () => {
  const long = "今天天气真好，我们去看海吧！Let's go to the beach 👨‍👩‍👧‍👦 tomorrow, averyveryverylongwordwithoutspaces 好吗";
  for (let room = 4; room < 90; room++) {
    const rows = wrap(long, room);
    assert.ok(rows.every((row) => width(row) <= room), `${room}`);
    assert.equal(rows.join("").replace(/\s/g, ""), long.replace(/\s/g, ""));
    assert.ok(width(fit(long, room)) <= room);
    assert.equal(width(fit(long, room, true)), room);
    // 网址不折断，整个留着才点得开、复制得了；别的都不超出去
    if (room > 12) assert.ok(tidy(show`    ${long}`, room).text.split("\n").every((row) => row.startsWith("    ") && (width(row) <= room || row.trim() === "averyveryverylongwordwithoutspaces")));
  }
});

test("the language of the system", () => {
  assert.equal(systemLang({ LANG: "zh_CN.UTF-8" }), "zh");
  assert.equal(systemLang({ LC_ALL: "en_GB.UTF-8", LANG: "zh_CN.UTF-8" }), "en");
  assert.equal(systemLang({ LC_ALL: "C.UTF-8", LANG: "zh_TW.UTF-8" }), "zh");
});
