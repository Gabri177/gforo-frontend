import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Problem, type Client, type Me, type Outgoing } from "../src/core/index.ts";
import { further } from "../src/core/seen.ts";
import { connected, elsewhere, file, listen, login, open, setUp, until, world } from "./help.ts";

setUp();
const code = (wanted: string) => (error: unknown) => error instanceof Problem && error.code === wanted;
const refreshes = () => world.fake.requests.filter((one) => one.path === "/oauth/token").length;
const step = async (minutes: number) => { const saved = JSON.parse(fs.readFileSync(file(login()), "utf8")); fs.writeFileSync(file(login()), JSON.stringify({ ...saved, until: saved.until - minutes * 60_000 })); };

test("连上：存好登录，只有本人能读，编号每次都一样", async () => {
  const client = await connected();
  assert.equal(client.login.is, "in");
  assert.equal((await client.me()).username, "azhe");
  assert.equal(fs.statSync(file(login())).mode & 0o777, 0o600);
  assert.equal(fs.statSync(file("")).mode & 0o777, 0o700);
  assert.equal(fs.statSync(client.folder).mode & 0o777, 0o700);
  const first = world.fake.tickets[0]!.deviceId;
  assert.match(first, /^[0-9a-f-]{36}$/);
  await connected();
  assert.equal(world.fake.tickets[1]!.deviceId, first);
  assert.equal(world.fake.connections.length, 1, "同一台电脑接着用原来那条");
});

test("登录文件别人也能读时会收紧，坏了当成没连过", async () => {
  await connected();
  fs.chmodSync(file(login()), 0o644);
  assert.equal(open().login.is, "in");
  assert.equal(fs.statSync(file(login())).mode & 0o777, 0o600);
  fs.writeFileSync(file(login()), "{ half a fi");
  assert.equal(open().login.is, "none");
});

test("网页上点了不同意", async () => {
  await Promise.all([assert.rejects(open().approve({ onTicket() {} }), code("access_denied")), world.fake.clickSoon(undefined, false)]);
  assert.equal(open().login.is, "none");
});

test("票过期了自动换一张", async () => {
  world.fake.ticketSeconds = 0.3;
  const codes: string[] = [];
  const client = open(), done = client.approve({ onTicket: (ticket) => { codes.push(ticket.code); if (codes.length === 2) { world.fake.ticketSeconds = 600; setTimeout(() => world.fake.click(undefined, true, ticket.code), 60); } } });
  assert.equal((await done).username, "azhe");
  assert.equal(new Set(codes).size, 2);
});

test("等的时候断网、论坛说太快，都接着等；取消马上停", async () => {
  const client = open();
  const done = client.approve({ onTicket: () => world.fake.fail(/POST \/oauth\/token/, "drop", 2) });
  setTimeout(() => world.fake.click(), 400);
  await done;
  const stop = new AbortController();
  const waiting = open().approve({ onTicket: () => stop.abort(), signal: stop.signal });
  await assert.rejects(waiting, code("cancelled"));
});

test("快到期前自己换", async () => {
  const client = await connected(), before = refreshes();
  await step(56);
  await client.me({ fresh: true });
  assert.equal(refreshes(), before + 1);
  await client.boards();
  assert.equal(refreshes(), before + 1);
});

test("六个窗口同时发现要换，只换一次，谁也不会被顶掉", async () => {
  const client = await connected(), before = refreshes();
  await step(59.9);
  const runs = await Promise.all(Array.from({ length: 6 }, () => elsewhere("await client.boards(); await client.friends(); console.log('ok');")));
  assert.deepEqual(runs.map((run) => run.out.trim()), Array(6).fill("ok"));
  assert.equal(refreshes(), before + 1);
  await client.me({ fresh: true });
});

test("短期令牌被拒：别的窗口换过就用新的，没换过才换", async () => {
  const client = await connected();
  await client.me();
  world.fake.expire();
  const before = refreshes();
  await Promise.all([client.boards(), client.friends(), client.feed()]);
  assert.equal(refreshes(), before + 1);
});

test("换的时候回答丢在半路，再来一次还是好的", async () => {
  const client = await connected();
  await step(59.9);
  world.fake.fail(/POST \/oauth\/token/, "drop-after", 1);
  await client.boards();
  assert.equal(client.login.is, "in");
});

test("论坛连不上时登录不会丢", async () => {
  const client = await connected();
  await step(59.9);
  world.fake.setDown(true);
  await assert.rejects(client.boards(), code("unreachable"));
  world.fake.setDown(false);
  assert.equal(client.login.is, "in");
  await client.boards();
});

test("论坛自己出错（500）时登录不会丢", async () => {
  const client = await connected();
  await step(59.9);
  world.fake.fail(/POST \/oauth\/token/, 500, 4, { error: "server_error" });
  await assert.rejects(client.boards());
  assert.equal(client.login.is, "in");
  await client.boards();
});

test("拿着锁的程序死了，不会一直等", async () => {
  await connected();
  await step(59.9);
  fs.writeFileSync(file(`${login()}.lock`), "999999 dead");
  const started = Date.now();
  await open().boards();
  assert.ok(Date.now() - started < 2000);
});

test("换到一半电脑睡着了、锁被别的窗口接手：醒来以后用它换好的，不拿旧的盖掉", async () => {
  await connected();
  await step(59.9);
  const before = refreshes(), child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "--input-type=module", "-e", `import { openClient } from ${JSON.stringify(new URL("../src/core/index.ts", import.meta.url).href)}; const client = openClient({ site: ${JSON.stringify(world.fake.site)} }); await client.boards(); await client.friends(); console.log("ok");`], { env: process.env, stdio: ["ignore", "pipe", "inherit"] });
  let said = "";
  child.stdout.on("data", (data) => { said += data; });
  await until(() => refreshes() > before);
  child.kill("SIGSTOP");
  const lock = file(`${login()}.lock`), stuck = fs.existsSync(lock), started = performance.now();
  await open().boards();
  if (stuck) assert.ok(performance.now() - started > 20_000, "the owner is alive, so it gets its time first");
  const written = fs.readFileSync(file(login()), "utf8");
  child.kill("SIGCONT");
  await new Promise((resolve) => child.on("close", resolve));
  assert.equal(said.trim(), "ok");
  assert.equal(fs.readFileSync(file(login()), "utf8"), written);
  assert.ok(!fs.existsSync(lock));
  await open().me({ fresh: true });
  assert.equal(world.fake.connections[0]!.ended, null);
});

for (const reason of ["idle", "age", "revoked", "reused", "password"] as const) test(`要重新确认（${reason}）：说得出为什么，点好以后刚才的事接着做完`, async () => {
  let why: Problem | undefined, asked = 0;
  const client = await connected({ onApproval: async (problem, me: Client) => { why = problem; asked++; await Promise.all([me.approve({ onTicket() {} }), world.fake.clickSoon()]); } });
  world.fake.end(reason);
  const [boards, friends] = await Promise.all([client.boards(), client.friends()]);
  assert.equal(why?.info.reason, reason);
  assert.equal(asked, 1);
  assert.equal(boards.length, 3);
  assert.equal(friends.total, 2);
});

test("没人能点时直接说要重新确认，下次打开还记得为什么和是谁", async () => {
  const client = await connected();
  world.fake.end("idle");
  await assert.rejects(client.boards(), code("approval_needed"));
  const again = open().login;
  assert.ok(again.is === "approval" && again.name === "阿哲" && again.why.info.reason === "idle");
});

test("换了一个人来点：已经连上，但刚才的事不做", async () => {
  const mochi = world.fake.people[1]!;
  const client = await connected({ onApproval: async (_, me) => { await Promise.all([me.approve({ onTicket() {} }), world.fake.clickSoon(mochi)]); } });
  world.fake.end("password");
  const before = world.fake.posts.length, item = client.outbox.send({ kind: "post", boardId: 1, title: "我的", content: "只能是我发" });
  await assert.rejects(client.outbox.done(item.id), code("other_person"));
  assert.equal(world.fake.posts.length, before);
  assert.equal((await client.me({ fresh: true })).username, "mochi");
  assert.equal(client.outbox.left().length, 0, "别人的东西不给现在这个人看");
});

test("断开：论坛知道，本机什么都不留", async () => {
  const client = await connected(), { folder } = client;
  fs.writeFileSync(path.join(folder, "screen.json"), "{}");
  assert.equal(await client.forget(), true);
  assert.equal(world.fake.connections[0]!.ended, "revoked");
  assert.equal(fs.existsSync(folder), false);
  assert.deepEqual(fs.readdirSync(file("")).filter((name) => name !== "settings.json" && name !== "people"), []);
});

test("太快了会等一等再来，等太久就告诉人", async () => {
  const waits: number[] = [], client = await connected({ onWait: (seconds) => waits.push(seconds) });
  world.fake.fail(/GET .*boards/, 429, 1, { error: { code: "rate_limited", message: "", retryAfter: 2 } });
  await client.boards();
  assert.deepEqual(waits, [2]);
  world.fake.fail(/GET .*boards/, 429, 1, { error: { code: "rate_limited", message: "", retryAfter: 300 } });
  await assert.rejects(client.boards(), (error) => error instanceof Problem && error.code === "rate_limited" && error.info.retryAfter === 300);
});

test("不是论坛、搬家了，说得清楚，令牌不会带去别的地方", async () => {
  const client = await connected();
  world.fake.fail(/GET .*boards/, 200, 1, "<html>hotel wifi</html>");
  await assert.rejects(client.boards(), code("not_a_forum"));
});

// —— 发出去
test("发帖时回答丢在半路：论坛那边只有一份", async () => {
  const client = await connected(), before = world.fake.posts.length;
  world.fake.fail(/POST .*\/posts$/, "drop-after", 2);
  const states: string[] = [];
  client.outbox.on("change", (item) => states.push(item.state));
  const item = client.outbox.send({ kind: "post", boardId: 1, title: "只发一次", content: "正文" });
  assert.equal(item.state, "waiting");
  const done = await client.outbox.done(item.id);
  assert.equal(world.fake.posts.length, before + 1);
  assert.ok(done.result && "url" in done.result);
  assert.deepEqual([...new Set(states)], ["waiting", "sending", "sent"]);
  assert.equal(new Set(world.fake.requests.filter((one) => one.method === "POST" && one.path.endsWith("/posts")).map((one) => one.key)).size, 1);
});

test("发到一半程序被杀掉：下次还在，再发也只有一份；一模一样再打一遍也是", async () => {
  await connected();
  const before = world.fake.posts.length;
  world.fake.fail(/POST .*\/posts$/, "drop-after", 1);
  const draft = { kind: "post", boardId: 2, title: "断在半路", content: "别丢了" } as const;
  await elsewhere(`client.outbox.on("change", (item) => { if (item.state === "sending") setTimeout(() => process.kill(process.pid, "SIGKILL"), 150); }); client.outbox.send(${JSON.stringify(draft)});`);
  assert.equal(world.fake.posts.length, before + 1, "论坛其实收到了");
  const client = open(), [left] = client.outbox.left();
  assert.ok(left && left.sure && left.draft.kind === "post" && left.draft.title === "断在半路");
  const again = client.outbox.send(draft);
  assert.equal(again.id, left.id);
  await client.outbox.done(again.id);
  assert.equal(world.fake.posts.length, before + 1);
  assert.equal(open().outbox.left().length, 0);
});

test("别的窗口正在发的，不算没发完", async () => {
  const client = await connected();
  world.fake.setDown(true);
  client.outbox.send({ kind: "message", userId: 2, content: "还在路上" });
  const { out } = await elsewhere("console.log(client.outbox.left().length)");
  assert.equal(out.trim(), "0");
  world.fake.setDown(false);
});

test("给一个人的私信按先后到，被拒的留着能再发", async () => {
  const client = await connected();
  world.fake.fail(/POST .*messages$/, "drop", 1);
  const sent = ["一", "二", "三"].map((content) => client.outbox.send({ kind: "message", userId: 2, content }));
  await Promise.all(sent.map((item) => client.outbox.done(item.id)));
  assert.deepEqual(world.fake.messages.map((one) => one.content), ["一", "二", "三"]);
  const refused = client.outbox.send({ kind: "message", userId: 4, content: "你好" });
  await assert.rejects(client.outbox.done(refused.id), code("not_friends"));
  world.fake.friends.get(1)!.add(4);
  assert.equal(client.outbox.retry(refused.id)?.id, refused.id);
  assert.equal((await client.outbox.done(refused.id)).state, "sent");
  client.outbox.discard(refused.id);
  assert.equal(client.outbox.list().length, 3);
});

test("大文件一块一块传，断了从断的地方接着，内容一个字节都不差", async () => {
  const client = await connected(), data = randomBytes(1_500_000), clip = path.join(world.home, "clip.mp4");
  fs.writeFileSync(clip, data);
  world.fake.fail(/PUT .*uploads/, "drop", 1);
  world.fake.fail(/PUT .*uploads/, "drop-after", 2);
  const progress: Outgoing["upload"][] = [];
  client.outbox.on("change", (item) => { if (item.upload) progress.push(item.upload); });
  const item = client.outbox.send({ kind: "post", boardId: 1, title: "有视频", content: "看", files: [clip] });
  await client.outbox.done(item.id);
  const [upload] = [...world.fake.uploads.values()];
  assert.ok(upload!.data.equals(data));
  assert.equal(world.fake.uploads.size, 1);
  assert.match(world.fake.posts.at(-1)!.content, /^看\n\n\[clip\.mp4\]\(/);
  assert.ok(progress.length > 5 && progress.at(-1)!.sent === data.length);
});

test("传到一半程序被杀掉，再发一次接着传同一个", async () => {
  await connected();
  world.fake.pieceSize = 32 * 1024;
  const data = randomBytes(1_300_000), clip = path.join(world.home, "clip.mp4");
  fs.writeFileSync(clip, data);
  const draft = { kind: "post", boardId: 1, title: "接着传", content: "", files: [clip] } as const;
  await elsewhere(`let n = 0; client.outbox.on("change", () => { if (++n === 14) process.kill(process.pid, "SIGKILL"); }); client.outbox.send(${JSON.stringify(draft)});`);
  assert.equal(world.fake.uploads.size, 1);
  const client = open(), pieces = world.fake.requests.filter((one) => one.method === "PUT").length;
  await client.outbox.done(client.outbox.send({ ...draft, files: [clip] }).id);
  assert.equal(world.fake.uploads.size, 1, "没有重新开始");
  assert.ok([...world.fake.uploads.values()][0]!.data.equals(data));
  assert.ok(pieces > 5);
});

test("文件不对，说清楚是哪一个", async () => {
  const client = await connected();
  await assert.rejects(client.upload(path.join(world.home, "no.png")), code("file_missing"));
  await assert.rejects(client.upload(world.home), code("file_is_folder"));
  fs.writeFileSync(path.join(world.home, "empty.png"), "");
  await assert.rejects(client.upload(path.join(world.home, "empty.png")), code("file_empty"));
});

// —— 实时
test("实时：刚来的马上到，断了接上，不漏也不重复", async () => {
  const [me, mochi] = world.fake.people as [Me & never, never], client = await connected(), heard = listen(client);
  client.live.start("now");
  await until(() => client.live.state.is === "on");
  world.fake.say(mochi, me, "1");
  await until(() => heard.events.length === 1);
  world.fake.setDown(true);
  world.fake.say(mochi, me, "2");
  world.fake.say(mochi, me, "3");
  await until(() => client.live.state.is === "retrying");
  world.fake.setDown(false);
  client.live.retryNow();
  await until(() => heard.events.length === 3);
  world.fake.say(mochi, me, "4");
  await until(() => heard.events.length === 4);
  assert.deepEqual(heard.texts(), ["1", "2", "3", "4"]);
  assert.ok(heard.states.some((state) => state.is === "on" && state.again));
  await client.close();
  assert.equal(client.live.state.is, "off");
});

test("实时：短期令牌到期、论坛重启，自己接着连", async () => {
  const [me, mochi] = world.fake.people as [Me & never, never], client = await connected(), heard = listen(client);
  client.live.start("now");
  await until(() => client.live.state.is === "on");
  world.fake.expire();
  world.fake.cut(4401);
  world.fake.say(mochi, me, "换令牌的时候");
  await until(() => heard.events.length === 1);
  await until(() => client.live.state.is === "on");
  world.fake.cut(1001);
  world.fake.say(mochi, me, "重启的时候");
  await until(() => heard.events.length === 2);
  assert.ok(!heard.states.some((state) => state.is === "approval"));
  await client.close();
});

test("实时：要重新确认时说一声，点好自己接上，中间的补齐", async () => {
  const [me, mochi] = world.fake.people as [Me & never, never];
  const client = await connected({ onApproval: async (_, one) => { await until(() => heard.states.some((state) => state.is === "approval")); await Promise.all([one.approve({ onTicket() {} }), world.fake.clickSoon()]); } }), heard = listen(client);
  client.live.start("now");
  await until(() => client.live.state.is === "on");
  world.fake.end("password");
  world.fake.say(mochi, me, "等你");
  await until(() => heard.events.length === 1);
  await client.close();
});

test("实时：别的窗口点好了，这个窗口也接着连", async () => {
  const [me, mochi] = world.fake.people as [Me & never, never], client = await connected(), heard = listen(client);
  client.live.start("now");
  await until(() => client.live.state.is === "on");
  world.fake.end("idle");
  await until(() => client.live.state.is === "approval");
  await connected();
  world.fake.say(mochi, me, "回来了");
  await until(() => heard.events.length === 1, 9000);
  await client.close();
});

test("同时开太多个：最早那个停下，不会互相抢", async () => {
  const clients = [await connected(), open(), open(), open()];
  for (const client of clients) { client.live.start("now"); await until(() => client.live.state.is === "on"); }
  const first = await until(() => (clients[0]!.live.state.is === "stopped" ? clients[0]!.live.state : null));
  assert.equal(first.why.code, "too_many_live");
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.ok(clients.slice(1).every((client) => client.live.state.is === "on"));
  await Promise.all(clients.map((client) => client.close()));
});

test("书签：没看过的下次还在，看过的不再来，中间漏叫的不会丢", async () => {
  const [me, mochi] = world.fake.people as [Me & never, never];
  const first = await connected();
  for (const text of ["a", "b", "c"]) world.fake.say(mochi, me, text);
  const heard = listen(first);
  first.live.start();
  await until(() => heard.events.length === 3);
  first.live.shown(heard.events[0]!);
  first.live.shown(heard.events[2]!);
  await first.close();
  const second = open(), after = listen(second);
  world.fake.say(mochi, me, "d");
  second.live.start();
  await until(() => after.events.length === 2);
  assert.deepEqual(after.texts(), ["b", "d"]);
  for (const event of after.events) second.live.shown(event);
  await second.close();
  assert.deepEqual((await open().live.missed()).events, []);
});

test("书签：窗口突然被关掉（来不及告诉论坛），看过的也不会再来", async () => {
  const [me, mochi] = world.fake.people as [Me & never, never];
  await connected();
  world.fake.say(mochi, me, "看过");
  await elsewhere(`client.live.on("event", (event) => { client.live.shown(event); process.kill(process.pid, "SIGKILL"); }); client.live.start(); setTimeout(() => {}, 5000);`);
  world.fake.say(mochi, me, "没看过");
  const { events, more } = await open().live.missed();
  assert.equal(more, false);
  assert.deepEqual(events.map((event) => event.type === "message" && event.data.message.content), ["没看过"]);
});

test("书签：聊天里翻到过的，不再提", async () => {
  const [me, mochi] = world.fake.people as [Me & never, never], client = await connected(), message = world.fake.say(mochi, me, "聊天里看过");
  client.live.shownMessages([message.id]);
  assert.deepEqual((await open().live.missed()).events, []);
});

test("look：开着的板块有新帖会送来，重连以后还算数，不碰书签", async () => {
  const client = await connected(), heard = listen(client), mochi = world.fake.people[1]!;
  client.live.start("now");
  client.live.look({ boards: [2] });
  await until(() => client.live.looking.boards.length === 1);
  world.fake.addPost(mochi, 1, "别的板块", "");
  world.fake.addPost(mochi, 2, "开着的板块", "");
  await until(() => heard.events.length === 1);
  world.fake.cut();
  await until(() => client.live.state.is === "retrying");
  client.live.retryNow();
  await until(() => client.live.state.is === "on" && world.fake.live[0]?.look.boards.length);
  world.fake.addPost(mochi, 2, "重连以后", "");
  await until(() => heard.events.length === 2);
  await client.close();
});

test("取图：只能是这个论坛的，太大就停", async () => {
  const client = await connected();
  await assert.rejects(client.picture("https://example.com/a.png", { most: 100 }), code("moved"));
  await assert.rejects(client.picture("//example.com/a.png", { most: 100 }), code("moved"));
  await assert.rejects(client.picture("/connect/ok", { most: 3 }), code("file_too_large"));
  assert.ok((await client.picture("/connect/ok", { most: 1000 })).length > 3);
});

test("位置只往前", () => {
  assert.equal(further("5.1.9.2.2", "6.0.10.1.3"), "6.1.10.2.3");
  assert.equal(further(undefined, "1.1"), "1.1");
  assert.equal(further("odd", "1.1"), "1.1");
});

test("很大的图片也一块一块传", async () => {
  const client = await connected(), file = path.join(world.home, "huge.png"), before = world.fake.uploads.size;
  const data = Buffer.alloc(49 * 1024 * 1024, 7);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(data);
  fs.writeFileSync(file, data);
  await client.upload(file);
  assert.equal(world.fake.uploads.size, before + 1);
  assert.equal([...world.fake.uploads.values()].at(-1)!.name, "huge.png");
  await client.close();
});
