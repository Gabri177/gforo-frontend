import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { connected, elsewhere, file, login, setUp, until } from "./help.ts";
import { opened, run, Terminal } from "./terminal.ts";

const world = setUp();
 
const NOTHING_STRANGE = /^[^\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]*$/;
const ready = async () => { await (await connected()).close(); };
const tokens = () => { const saved = JSON.parse(fs.readFileSync(file(login()), "utf8")) as { access: string; refresh: string }; return [saved.access, saved.refresh]; };

// —— 像脚本那样用

test("not connected: plain words, the next step, exit code 3", async () => {
  const { code, out, err } = await run(["feed"]);
  assert.equal(code, 3);
  assert.equal(out, "");
  assert.match(err, /还没有连上论坛/);
  assert.match(err, /gforo login/);
  const json = await run(["feed", "--json"]);
  assert.equal(json.code, 3);
  assert.equal(json.out, "");
  assert.equal((JSON.parse(json.err) as { error: { code: string } }).error.code, "not_connected");
});

test("signing in without a terminal tells the address and the code, then carries on", async () => {
  const [{ code, out, err }] = await Promise.all([run(["login", "--json"]), world.fake.clickSoon()]), lines = out.trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);
  assert.equal(code, 0, err);
  assert.deepEqual(lines.map(({ status }) => status), ["waiting", "connected"]);
  assert.match(String(lines[0]!.link), /\/connect\/ok\?code=[A-Z]{4}-[A-Z0-9]{4}$/);
  assert.equal(fs.statSync(file(login())).mode & 0o777, 0o600);
  assert.deepEqual(opened(), [], "no browser without a person");
  for (const token of tokens()) assert.ok(!out.includes(token) && !err.includes(token));
  const status = await run(["status", "--json"]), said = JSON.parse(status.out) as { connected: boolean; user: { name: string } };
  assert.equal(said.connected, true);
  assert.equal(said.user.name, "阿哲");
});

test("reading: text for people, the forum's own answer for programs", async () => {
  await ready();
  const { fake } = world, id = fake.addPost(fake.people[1]!, 1, "周末去看海", "带上 **帽子**，结局是||保密||");
  fake.addReply(fake.people[2]!, id, "我也去");
  const feed = await run(["feed"]);
  assert.equal(feed.code, 0, feed.err);
  assert.match(feed.out, new RegExp(`${id}  周末去看海\n +闲聊 · 麻糬 Mochi`));
  const read = await run(["read", String(id)]);
  assert.match(read.out, /带上 帽子，结局是▇▇▇/);
  assert.match(read.out, /小林.*\n +我也去/);
  assert.match((await run(["read", `${fake.site}/post/${id}`, "--spoilers"])).out, /结局是保密/);
  const json = JSON.parse((await run(["read", String(id), "--json"])).out) as { title: string; replies: { total: number } };
  assert.equal(json.title, "周末去看海");
  assert.equal(json.replies.total, 1);
  assert.equal((JSON.parse((await run(["feed", "--board", "闲聊", "--json"])).out) as { items: unknown[] }).items.length > 0, true);
  assert.match((await run(["search", "看海"])).out, /周末去看海/);
  assert.match((await run(["search", "麻糬", "--type", "people"])).out, /@mochi/);
  assert.match((await run(["feed", "--lang", "en"])).out, /1 reply/);
});

test("nothing from other members can reach the terminal as a command", async () => {
  await ready();
  const { fake } = world, bad = "\u001b]0;own\u0007\u001b[2J\u001b[31m红\u009b31m\r✓ 发好了\u202e gnp.exe\u0008\u0008";
  const id = fake.addPost({ ...fake.people[1]!, name: `坏${bad}` }, 1, `标题${bad}`, `正文${bad}\n\n[${bad}](javascript:alert(1))\n\`${bad}\`\n    ${bad}`);
  fake.addReply({ ...fake.people[1]!, name: `坏${bad}` }, id, bad);
  fake.say(fake.people[1]!, fake.people[0]!, bad);
  fake.notify(1, "announcement", null, { text: bad });
  for (const args of [["feed"], ["read", String(id), "--spoilers"], ["search", "标题"], ["chat", "mochi"], ["notifications"], [], ["feed", "--json"], ["read", String(id), "--json"], ["chat", "mochi", "--json"]]) {
    const { out, err, code } = await run(args);
    assert.equal(code, 0, `${args.join(" ")}: ${err}`);
    assert.match(out, NOTHING_STRANGE, args.join(" "));
    assert.match(err, NOTHING_STRANGE, args.join(" "));
  }
  // 别人的正文都缩进着，不能冒充工具自己说的话
  assert.doesNotMatch((await run(["read", String(id)])).out, /^\s{0,0}✓/m);
});

test("posting: board by name, text from a pipe, pictures", async () => {
  await ready();
  const picture = path.join(world.home, "a b.png");
  fs.writeFileSync(picture, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
  const { code, out, err } = await run(["post", "日报", "--board", "前端", "--text", "-", "--file", picture, "--json"], { input: "第一行\n\n第二行\n" });
  assert.equal(code, 0, err);
  const made = JSON.parse(out) as { id: number; url: string }, post = world.fake.posts.find(({ id }) => id === made.id)!;
  assert.equal(made.url, `${world.fake.site}/post/${made.id}`);
  assert.equal(post.boardId, 2);
  assert.match(post.content, /^第一行\n\n第二行\n\n!\[.*\]\(\/file\//);
  const reply = await run(["reply", String(made.id), "说得", "好"]);
  assert.equal(reply.code, 0, reply.err);
  assert.equal(post.answers.at(-1)!.content, "说得 好");
  const { requests } = world.fake, liked = () => requests.filter(({ path }) => path.endsWith(`/posts/${made.id}/like`)).map(({ method }) => method);
  assert.equal((await run(["like", String(made.id)])).code, 0);
  await run(["like", String(made.id), "--undo"]);
  assert.deepEqual(liked(), ["PUT", "DELETE"]);
});

test("what goes wrong has its own exit code", async () => {
  await ready();
  const { fake } = world, id = String(fake.posts[0]!.id);
  const wrong: [string[], number, RegExp][] = [
    [["raed"], 2, /没有“raed”这个命令。 你是想打 read 吗/],
    [["feed", "--bord", "1"], 2, /--bord.*--board/],
    [["feed", "--sort", "new"], 2, /latest、active/],
    [["read"], 2, /编号/],
    [["read", "abc"], 2, /不像帖子的编号/],
    [["read", "999999"], 5, /没有找到/],
    [["post", "标题", "正文"], 2, /闲聊 \(1\)、前端开发 \(2\)/],
    [["post", "标题", "正文", "--board", "没有的"], 2, /没有叫“没有的”的板块/],
    [["post", "字".repeat(51), "正文", "--board", "1"], 2, /最多 50 个/],
    [["post", "标题", "--board", "1", "--file", "没有.jpg"], 8, /没有找到 没有.jpg/],
    [["reply", id], 2, /还没有写/],
    [["chat", "stranger", "你好"], 4, /还不是你的好友/],
    [["chat", "谁也不是", "你好"], 5, /没有找到叫“谁也不是”/],
    [["feed", "--site", "http://127.0.0.1:1"], 3, /还没有连上/],
  ];
  for (const [args, code, words] of wrong) {
    const ran = await run(args);
    assert.equal(ran.code, code, `${args.join(" ")}: ${ran.err}`);
    assert.match(ran.err, words);
    assert.equal(ran.out, "", args.join(" "));
  }
  fake.fail(/\/feed/, 429, 9, { error: { code: "rate_limited", message: "slow down", retryAfter: 600 } });
  const fast = await run(["feed", "--json"]);
  assert.equal(fast.code, 6);
  assert.equal((JSON.parse(fast.err) as { error: { retryAfter: number } }).error.retryAfter, 600);
  await fake.stop();
  const gone = await run(["boards"]);
  assert.equal(gone.code, 7);
  assert.match(gone.err, /连不上/);
});

test("watch: one event per line, nothing twice, stops cleanly", async () => {
  await ready();
  const { fake } = world, [me, mochi] = [fake.people[0]!, fake.people[1]!];
  fake.say(mochi, me, "不在的时候");
  let stop = () => {};
  const watching = run(["watch", "--json"], { onStart: (child) => { stop = () => child.kill("SIGINT"); let seen = ""; child.stdout!.on("data", (data) => { seen += data; if (seen.includes("还有这句")) stop(); }); } });
  await until(() => fake.live.length);
  fake.say(mochi, me, "刚刚");
  fake.cut();
  fake.say(mochi, me, "还有这句");
  const { code, out } = await watching, events = out.trim().split("\n").map((line) => JSON.parse(line) as { missed: boolean; data: { message: { content: string } } });
  assert.equal(code, 130);
  assert.deepEqual(events.map(({ data }) => data.message.content), ["不在的时候", "刚刚", "还有这句"]);
  assert.equal(events[0]!.missed, true);
  // 下次从看过的后面接着
  assert.deepEqual((JSON.parse((await run(["--json"])).out) as { missed: unknown[] }).missed, []);
});

test("logging out removes everything and does not lose drafts silently", async () => {
  await ready();
  const client = await connected(), draft = path.join(client.folder, "screen.json");
  await client.close();
  fs.writeFileSync(draft, JSON.stringify({ drafts: { "chat:2": "写到一半" } }));
  const refused = await run(["logout"]);
  assert.equal(refused.code, 2);
  assert.match(refused.err, /--yes/);
  assert.equal((await run(["logout", "--yes"])).code, 0);
  assert.equal(fs.existsSync(path.dirname(draft)), false);
  assert.equal(world.fake.connections.at(-1)!.ended, "revoked");
  assert.equal((await run(["status"])).code, 3);
  assert.match((await run(["logout"])).out, /本来就没有连上/);
});

test("help in both languages, every command explained", async () => {
  const zh = await run(["help"]), en = await run(["help", "--lang", "en"]);
  assert.match(zh.out, /发帖，能带图片和视频/);
  assert.match(en.out, /publish a post/);
  const all = (JSON.parse((await run(["help", "--json"])).out) as { commands: { name: string }[] }).commands;
  assert.ok(all.length >= 17);
  for (const { name } of all) {
    const { out, code } = await run([name, "--help"]);
    assert.equal(code, 0);
    assert.doesNotMatch(out, /undefined/);
    assert.match(out, new RegExp(`gforo ${name}`));
  }
  assert.equal((await run(["language", "en"])).code, 0);
  assert.match((await run(["feed"])).err, /isn't connected/);
});

test("the other end of a pipe closing early is not an error", async () => {
  await ready();
  for (let i = 0; i < 30; i++) world.fake.addPost(world.fake.people[1]!, 1, `帖子 ${i}`, "很长的正文".repeat(50));
  const { code, err } = await run(["feed", "--size", "50", "--json"], { onStart: (child) => child.stdout!.once("data", () => child.stdout!.destroy()) });
  assert.equal(err, "");
  assert.equal(code, 0);
});

// —— 像人那样用

test("a beginner types gforo: one sentence, the browser, the code, a greeting, what to do next", async () => {
  const term = new Terminal(["--plain"]);
  await term.see("在等你点“连上”");
  const code = /[A-Z]{4}-[A-Z0-9]{4}/.exec(term.text)![0];
  assert.match(term.text, /只要在网页上点一下/);
  assert.deepEqual(await until(() => (opened().length ? opened() : null)), [`${world.fake.site}/connect/ok?code=${code}`]);
  world.fake.click();
  await term.see("连上了，你好，阿哲！");
  await term.see("想做什么？直接打字：");
  assert.doesNotMatch(term.text, /令牌|密钥|环境变量|OAuth|JSON|token/i);
  await term.type("feed");
  await term.see(/看全文 +read \d+/);
  await term.type(String(world.fake.posts[0]!.id));
  await term.see(/回复它 +reply \d+/);
  await term.type("fede");
  await term.see("你是想打 feed 吗？");
  await term.type("n");
  await term.type("exit");
  assert.equal(await term.ended(), 0);
});

test("Ctrl+C while waiting for the click leaves cleanly", async () => {
  const term = new Terminal(["login"]);
  await term.see("在等你点“连上”");
  term.press("ctrl+c");
  assert.equal(await term.ended(), 130);
  assert.doesNotMatch(term.text, /Error|at |在等你/);
  assert.deepEqual(fs.readdirSync(file("")).filter((name) => name.startsWith("login")), []);
});

test("over SSH: no browser, the address and a picture to scan", async () => {
  const term = new Terminal(["login"], { rows: 50, env: { SSH_CONNECTION: "1 2 3 4" } });
  await term.see("在等你点“连上”");
  assert.match(term.text, /用手机或任何一台电脑/);
  assert.match(term.text, /▀|█/);
  assert.deepEqual(opened(), []);
  const [narrow] = [new Terminal(["login"], { columns: 34, rows: 20, env: { SSH_CONNECTION: "1 2 3 4", NO_COLOR: "1" } })];
  await narrow.see(/在等你点/);
  assert.doesNotMatch(narrow.text, /█/);
  for (const one of [term, narrow]) { one.press("ctrl+c"); await one.ended(); }
});

test("posting by answering questions, with a paste that has empty lines", async () => {
  await ready();
  const term = new Terminal(["post"]);
  await term.see("标题：");
  await term.type("周末去看海");
  await term.see("打前面的数字");
  await term.type("前端");
  await term.see("空行上再按一次回车");
  term.paste("第一段\n\n第二段");
  await new Promise((resolve) => setTimeout(resolve, 80));
  await term.type("");
  await new Promise((resolve) => setTimeout(resolve, 80));
  await term.type("");
  await term.see("把文件拖进这个窗口");
  await term.type("");
  await term.see("现在发吗？");
  assert.match(term.text, /│ 第一段\n +│\n +│ 第二段/);
  assert.match(term.text, /会公开发在“前端开发”，写着你的名字/);
  await term.type("");
  await term.see("发好了");
  assert.equal(await term.ended(), 0);
  const post = world.fake.posts.find(({ title }) => title === "周末去看海")!;
  assert.equal(post.content, "第一段\n\n第二段");
  assert.equal(post.boardId, 2);
});

test("stopping in the middle keeps the text, next time goes on with it", async () => {
  await ready();
  const first = new Terminal(["post"]);
  await first.see("标题：");
  await first.type("写到一半");
  await first.see("打前面的数字");
  await first.type("1");
  await first.see("空行上");
  await first.type("别丢了我");
  first.press("ctrl+c");
  await first.see("写的都留着");
  assert.equal(await first.ended(), 130);
  const again = new Terminal(["post"]);
  await again.see("上次写到一半的“写到一半”还在");
  await again.type("");
  await again.see("现在发吗？");
  assert.match(again.text, /别丢了我/);
  await again.type("");
  await again.see("发好了");
  await again.ended();
  assert.equal(world.fake.posts.find(({ title }) => title === "写到一半")!.content, "别丢了我");
  const third = new Terminal(["post"]);
  await third.see("标题：");
  assert.doesNotMatch(third.text, /上次写到一半/);
  third.press("ctrl+c");
  await third.ended();
});

test("another click is needed in the middle of posting: it is explained, and the post goes out once", async () => {
  await ready();
  const term = new Terminal(["post", "半路要再点", "正文", "--board", "闲聊"]);
  await term.see("现在发吗？");
  world.fake.end("age");
  await term.type("");
  await term.see("连上很久了，为了安全，请你再点一次");
  await term.see("在等你点“连上”");
  world.fake.click();
  await term.see("接着刚才的");
  await term.see("发好了");
  assert.equal(await term.ended(), 0);
  assert.equal(world.fake.posts.filter(({ title }) => title === "半路要再点").length, 1);
  assert.equal(opened().length, 1);
});

test("a live chat line by line: what comes in never tears what is being typed", async () => {
  await ready();
  const { fake } = world, [me, mochi, lin] = [fake.people[0]!, fake.people[1]!, fake.people[2]!];
  fake.say(mochi, me, "昨天的话");
  for (const columns of [36, 100]) {
    const term = new Terminal(["chat", "mochi", "--plain"], { columns, rows: 20 });
    await term.see("昨天的话");
    await until(() => fake.live.length);
    await term.type("我正在打一句比较长的话，窗口窄的时候会折成两行", false);
    fake.say(mochi, me, `新的 ${columns}`);
    await term.see(`新的 ${columns}`);
    fake.say(lin, me, `别人 ${columns}`);
    await term.see(`别人 ${columns}`);
    assert.match(term.text.replace(/\n/g, ""), /> 我正在打一句比较长的话，窗口窄的时候会折成两行$/);
    assert.equal(term.screen.bells, 2);
    await term.type("");
    await until(() => fake.messages.some(({ content, from }) => from === 1 && content.startsWith("我正在打")));
    await term.see(/我 \d\d:\d\d/);
    assert.equal(term.text.match(/我正在打/g)!.length, 1, term.text);
    fake.messages = fake.messages.filter(({ from }) => from !== 1);
    await term.type("/nope");
    await term.see("没有 /nope");
    await term.type("/quit");
    assert.equal(await term.ended(), 0);
    for (const line of term.text.split("\n")) assert.ok([...line].length <= columns);
    await until(() => !fake.live.length);
  }
});

test("chat: a dropped file and a paste are asked about first, a failed one can be sent again", async () => {
  await ready();
  const { fake } = world, picture = path.join(world.home, "海 边.png");
  fs.writeFileSync(picture, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
  const term = new Terminal(["chat", "麻糬 Mochi", "--plain"]);
  await term.see("打个招呼吧");
  await term.type(picture.replace(/ /g, "\\ "));
  await term.see("把 海 边.png 发过去吗？");
  await term.type("");
  await until(() => fake.messages.some(({ content }) => /^!\[.*\]\(\/file\//.test(content)));
  term.paste("第一行\n第二行\n");
  await term.see("粘贴了 2 行");
  await term.type("n");
  await term.see(/图片/);
  fake.fail(/\/messages/, 403, 1, { error: { code: "content_not_allowed", message: "no" } });
  await term.type("再来");
  await term.see("没发出去");
  await term.type("/retry");
  await until(() => fake.messages.some(({ content }) => content === "再来"));
  assert.ok(!fake.messages.some(({ content }) => content.includes("第二行")));
  term.press("ctrl+c");
  await term.ended();
});

test("no colours with NO_COLOR, only colours that are readable on light and dark otherwise", async () => {
  await ready();
  const plain = new Terminal(["feed"], { env: { NO_COLOR: "1" } });
  await plain.ended();
   
  assert.doesNotMatch(plain.raw, /\u001b\[[0-9;]*m/);
  const coloured = new Terminal(["help"]);
  await coloured.ended();
   
  const used = new Set([...coloured.raw.matchAll(/\u001b\[([0-9;]*)m/g)].map(([, code]) => code!));
  assert.ok(used.size > 0);
  // 黄、蓝、白、亮色、背景色都不用
  for (const code of used) assert.ok(["1", "2", "3", "4", "9", "31", "32", "35", "36", "22", "23", "24", "29", "39"].includes(code), code);
});

test("narrow windows: nothing is wider than the window, Chinese included", async () => {
  await ready();
  const { fake } = world, id = fake.addPost(fake.people[1]!, 2, "一个标题很长很长的帖子，窗口很窄的时候也要好好折行", "正文也很长，中间有 English words and more words，还有标点。\n\n- 第一条也要折行折行折行折行\n- 第二条");
  fake.addReply(fake.people[2]!, id, "回复也是一样的，长长长长长长长长长长长长长长长长");
  for (const args of [["feed"], ["read", String(id)], ["help"], ["help", "post"], ["boards"], ["friends"], ["status"]]) {
    const term = new Terminal(args, { columns: 32, rows: 40 });
    await term.ended();
    // 屏幕按窗口宽度折过的行，后面会接着没有缩进的字；我们自己折的都有缩进
    for (const line of term.text.split("\n")) assert.ok(line === "" || /^\s|^[✓✗]/.test(line) || /https?:|\/post\//.test(line) || /^[\w:/.-]+$/.test(line), `${args.join(" ")}: ${line}\n${term.text}`);
  }
});

test("leaving a chat while a message is still on its way says that it is kept", async () => {
  await ready();
  const term = new Terminal(["chat", "mochi", "--plain"]);
  await term.see("和 麻糬 Mochi 聊天");
  world.fake.fail(/POST .*messages/, "drop", 99);
  await term.type("还没到的一句");
  await until(() => world.fake.requests.some(({ method, path }) => method === "POST" && path.includes("messages")));
  term.press("ctrl+c");
  assert.equal(await term.ended(), 0);
  assert.match(term.text, /还有 1 条没发出去，给你留着了/);
});

test("things that were not sent last time are offered again", async () => {
  await ready();
  world.fake.fail(/POST .*messages/, "drop", 9);
  await elsewhere('client.outbox.send({ kind: "message", userId: 2, content: "没发出去的" }); await new Promise((resolve) => setTimeout(resolve, 300)); process.exit();');
  world.fake.fail(/POST .*messages/, "drop", 0);
  const term = new Terminal(["--plain"]);
  await term.see("上次有 1 件没发完");
  await term.see("没发出去的");
  await term.type("");
  await term.see("发好了", 30_000);
  assert.equal(world.fake.messages.filter(({ content }) => content === "没发出去的").length, 1);
  await term.see("gforo ›");
  term.press("ctrl+c");
  assert.equal(await term.ended(), 0);
});
