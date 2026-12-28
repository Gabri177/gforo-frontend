import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, beforeEach } from "node:test";
import { openClient, type Client, type ClientOptions, type LiveEvent, type LiveState } from "../src/core/index.ts";
import { Fake } from "./fake.ts";

/** 每个测试一个假论坛、一个空的家。绝不碰真的家文件夹。 */
export const world = { fake: new Fake(), home: "" };
export function setUp(): typeof world {
  const real = process.env.HOME, open: Fake[] = [];
  beforeEach(async () => {
    world.home = fs.mkdtempSync(path.join(os.tmpdir(), "gforo-test-"));
    process.env.HOME = world.home;
    world.fake = new Fake();
    world.fake.interval = 0.05;
    open.push(world.fake);
    await world.fake.start();
  });
  before(() => { delete process.env.GFORO_TOKEN; delete process.env.GFORO_SITE; });
  after(async () => { process.env.HOME = real; await Promise.all(open.map((fake) => fake.stop())); });
  return world;
}
export const file = (name: string): string => path.join(world.home, ".config", "gforo", name);
export const login = (): string => fs.readdirSync(file("")).find((name) => /^login-.*\.json$/.test(name))!;
export const open = (options: ClientOptions = {}): Client => openClient({ site: world.fake.site, ...options });
export async function connected(options: ClientOptions = {}): Promise<Client> {
  const client = open(options), click = world.fake.clickSoon();
  await Promise.all([client.approve({ onTicket() {} }), click]);
  return client;
}
export async function until<T>(what: () => T | false | undefined | null, ms = 8000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const found = what();
    if (found) return found;
    if (Date.now() > end) throw new Error(`waited too long for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}
export function listen(client: Client): { events: LiveEvent[]; states: LiveState[]; texts: () => string[] } {
  const events: LiveEvent[] = [], states: LiveState[] = [];
  client.live.on("event", (event) => events.push(event));
  client.live.on("state", (state) => states.push(state));
  return { events, states, texts: () => events.map((event) => (event.type === "message" ? event.data.message.content : event.type)) };
}
/** 在另一个程序里跑一小段，和真的开了好几个窗口一样 */
export function elsewhere(code: string): Promise<{ code: number | null; out: string }> {
  const child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "--input-type=module", "-e", `import { openClient } from ${JSON.stringify(new URL("../src/core/index.ts", import.meta.url).href)};\nconst client = openClient({ site: ${JSON.stringify(world.fake.site)} });\n${code}`], { env: { ...process.env, HOME: world.home }, stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (data) => { out += data; });
  child.stderr.on("data", (data) => { out += data; });
  return new Promise((resolve) => child.on("close", (status) => resolve({ code: status, out })));
}
