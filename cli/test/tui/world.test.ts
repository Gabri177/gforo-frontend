import assert from "node:assert/strict";
import { test } from "node:test";
import { World, type Room, type RoomKey, type WorldEvents } from "../../src/tui/world.ts";
import { connected, setUp, until, world as lab } from "../help.ts";

setUp();
async function living(eyes: { room: RoomKey | null } = { room: null }) {
  const client = await connected(), arrived: { key: string; room: string; missed: boolean }[] = [], problems: string[] = [], gaps: string[][] = [];
  const events: WorldEvents = { watching: (room: Room) => room.key === eyes.room, changed() {}, sent() {}, state() {}, skipped: (kinds) => { gaps.push(kinds); }, problem: ({ code }) => { problems.push(code); }, arrived: (event, room, key, missed) => { arrived.push({ key, room: room.key, missed }); client.live.shown(event); } };
  const here = new World(client, events);
  client.live.start("now");
  await until(() => client.live.state.is === "on");
  await here.start();
  await here.lists();
  return { client, here, arrived, problems, gaps, close: async () => { here.stop(); await client.close(); } };
}

test("新消息：数一次，看过清零，断了再连不会多也不会少", async () => {
  const { fake } = lab, [me, friend] = fake.people as [typeof fake.people[0], typeof fake.people[0]], { here, close, arrived, client } = await living();
  const chat = here.chat({ ...friend });
  await here.open(chat);
  const before = chat.messages.length;
  fake.say(friend, me, "一");
  await until(() => chat.messages.length === before + 1);
  assert.equal(chat.unread, 1);
  fake.cut();
  fake.say(friend, me, "二");
  await until(() => chat.messages.length === before + 2);
  assert.deepEqual(chat.messages.slice(-2).map(({ content }) => content), ["一", "二"]);
  assert.equal(new Set(arrived.map(({ key }) => key)).size, arrived.length);
  await until(() => client.live.state.is === "on");
  here.read(chat);
  assert.equal(chat.unread, 0);
  await close();
});

test("一秒两百条：都在，按先后，占的地方有上限", async () => {
  const { fake } = lab, [me, friend] = fake.people as [typeof fake.people[0], typeof fake.people[0]], { here, close } = await living(), chat = here.chat({ ...friend });
  await here.open(chat);
  for (let at = 0; at < 200; at++) fake.say(friend, me, `m${at}`);
  await until(() => chat.messages.at(-1)?.content === "m199");
  assert.deepEqual(chat.messages.slice(-200).map(({ content }) => content), Array.from({ length: 200 }, (_, at) => `m${at}`));
  for (let at = 200; at < 900; at++) fake.say(friend, me, `m${at}`);
  await until(() => chat.messages.at(-1)?.content === "m899", 20_000);
  assert.ok(chat.messages.length <= 600);
  assert.ok(chat.older);
  await close();
});

test("正看着的帖子里来了回复：不另外提醒，也不算没看过", async () => {
  const { fake } = lab, [me, friend] = fake.people as [typeof fake.people[0], typeof fake.people[0]], eyes: { room: RoomKey | null } = { room: null }, { here, close, arrived, client } = await living(eyes);
  const id = fake.addPost(me, fake.boards[0]!.id, "我的帖子", "正文"), board = here.boards.find((one) => one.board.id === fake.boards[0]!.id)!;
  await here.open(board);
  const thread = here.thread(id, "我的帖子", null);
  await here.open(thread);
  eyes.room = thread.key;
  client.live.look({ boards: [board.board.id], posts: [id] });
  await until(() => client.live.looking.posts.includes(id));
  const quiet = here.news.unread, was = board.unread, reply = fake.addReply(friend, id, "来了");
  await until(() => thread.replies.some((one) => one.id === reply));
  await until(() => here.news.items.some(({ notice }) => notice?.replyId === reply));
  assert.equal(here.news.unread, quiet);
  assert.equal(board.unread, was);
  assert.ok(arrived.every(({ room }) => room !== "news"));
  eyes.room = null;
  fake.addReply(friend, id, "再来");
  await until(() => here.news.unread === quiet + 1);
  assert.equal(board.unread, was + 1);
  await close();
});

test("离开太久：说一次少了什么，开过的都重新拿，不留看不出来的洞", async () => {
  const { fake } = lab, [me, friend] = fake.people as [typeof fake.people[0], typeof fake.people[0]], { here, close, gaps, client } = await living(), chat = here.chat({ ...friend });
  await here.open(chat);
  await here.open(here.news);
  fake.setDown(true);
  for (let at = 0; at < 80; at++) fake.say(friend, me, `不在时 ${at}`);
  fake.tooLong = ["message", "reply", "以后才有的"];
  fake.setDown(false);
  client.live.retryNow();
  await until(() => gaps.length > 0);
  await until(() => client.live.state.is === "on");
  assert.deepEqual(gaps, [["message", "reply"]]);
  assert.equal(chat.messages.length, 0);
  assert.equal(chat.loading, "new");
  assert.deepEqual(here.news.items.filter(({ gap }) => gap).map(({ gap, read }) => [gap, read]), [[["message", "reply"], true]]);
  await here.open(chat);
  fake.say(friend, me, "回来以后");
  await until(() => chat.messages.at(-1)?.content === "回来以后");
  const said = chat.messages.map(({ content }) => content);
  assert.deepEqual(said.slice(-50, -1), Array.from({ length: 49 }, (_, at) => `不在时 ${31 + at}`));
  assert.ok(chat.older, "再早的还能往前翻");
  fake.cut();
  await until(() => client.live.state.is === "on");
  assert.equal(gaps.length, 1);
  await close();
});

test("正在打开的时候来了新的，不会丢", async () => {
  const { fake } = lab, [me, friend] = fake.people as [typeof fake.people[0], typeof fake.people[0]], { here, close } = await living(), chat = here.chat({ ...friend });
  for (let round = 0; round < 10; round++) {
    chat.messages = [];
    chat.loading = "new";
    const opening = here.open(chat);
    for (let at = 0; at < 5; at++) { fake.say(friend, me, `r${round} ${at}`); await new Promise((resolve) => setTimeout(resolve, at)); }
    await opening;
    await until(() => chat.messages.at(-1)?.content === `r${round} 4`);
    assert.deepEqual(chat.messages.slice(-5).map(({ content }) => content), [0, 1, 2, 3, 4].map((at) => `r${round} ${at}`));
  }
  await close();
});

test("私信没打开：打开时不报错，点进去才说；在网页上打开以后，不用重新连", async () => {
  const { fake } = lab, all = fake.scopes, friend = fake.people[1]!;
  fake.scopes = all.filter((one) => one !== "message");
  const { here, close, problems } = await living();
  assert.deepEqual(problems, []);
  assert.equal(here.can("message"), false);
  const chat = here.chat({ ...friend });
  await here.open(chat);
  assert.deepEqual(problems, ["missing_scope"]);
  assert.match((chat.loading as { info: { what: string } }).info.what, /\/connect$/);
  assert.equal(await here.recheck(), false);
  fake.scopes = all;
  assert.equal(await here.recheck(), true);
  await here.open(chat);
  assert.equal(chat.loading, "ready");
  await close();
});
