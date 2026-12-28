import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { setUp } from "./help.ts";
import { opened, surroundings, Terminal } from "./terminal.ts";

/**
 * 安装脚本，从贴那一行开始，到拿掉以后什么都不剩。家都是空的临时文件夹，nodejs.org 是假的。
 * 真的 nodejs.org、没有 Node 的 Debian 和 Alpine 在 Docker 里另外试，见 README。
 */
const world = setUp(), cli = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), read = (name: string) => fs.readFileSync(path.join(cli, name), "utf8");
const at = (...parts: string[]) => path.join(world.home, ...parts), exists = (...parts: string[]) => fs.existsSync(at(...parts));
const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const windows = process.platform === "win32";
/** 有 curl、没有 Node 的 PATH */
const BARE = "/usr/bin:/bin:/usr/sbin:/sbin";
const LINE = 'export PATH="$HOME/.gforo/bin:$PATH" # gforo';
const system = `${process.platform}-${process.arch}`;

/** 假的 nodejs.org 给的那一包：里面的 node 其实是正在跑测试的这一个 */
let packs: { ending: string; data: Buffer }[] = [];
before(() => {
  execFileSync(process.execPath, [path.join(cli, "build.mjs")], { stdio: "ignore" });
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "gforo-node-")), name = `node-v24.9.9-${system}`;
  fs.mkdirSync(path.join(folder, name, "bin"), { recursive: true });
  fs.writeFileSync(path.join(folder, name, "LICENSE"), "the licence");
  fs.writeFileSync(path.join(folder, name, "README.md"), "not needed");
  fs.writeFileSync(path.join(folder, name, "bin/node"), `#!/bin/sh\nexec "${process.execPath}" "$@"\n`, { mode: 0o755 });
  packs = [["tar.xz", "-cJf"], ["tar.gz", "-czf"]].flatMap(([ending, how]) => {
    const file = path.join(folder, `pack.${ending}`);
    return spawnSync("tar", [how!, file, "-C", folder, name]).status === 0 ? [{ ending: ending!, data: fs.readFileSync(file) }] : [];
  });
  after(() => fs.rmSync(folder, { recursive: true, force: true }));
});

beforeEach(() => serve());
/** 和网站的 src/lib/api/cli.ts 一样填好 */
function serve(change: { tool?: string; pack?: Buffer; extra?: string } = {}) {
  const { site, pages } = world.fake, tool = read("dist/gforo.cjs").replaceAll("__GFORO_SITE__", site) + (change.extra ?? ""), about = JSON.parse(read("dist/about.json")) as { version: string };
  pages.set("/install", read("install/install.sh").replaceAll("__GFORO_SITE__", site).replaceAll("__GFORO_SHA256__", sha256(tool)).replace("https://nodejs.org/dist", `${site}/nodejs`));
  pages.set("/cli/gforo.cjs", change.tool ?? tool);
  pages.set("/cli/version.json", JSON.stringify({ version: about.version, sha256: sha256(tool), size: tool.length }));
  for (const major of [22, 24]) {
    const named = packs.map(({ ending, data }) => ({ name: `node-v${major}.9.9-${system}.${ending}`, data }));
    pages.set(`/nodejs/latest-v${major}.x/SHASUMS256.txt`, `${sha256("other")}  node-v${major}.9.9-aix-ppc64.tar.gz\n${named.map(({ name, data }) => `${sha256(data)}  ${name}`).join("\n")}\n`);
    // 包里的文件夹叫 v24.9.9，只在用 24 的系统上解得开；测试只跑在这样的系统上
    for (const { name, data } of named) pages.set(`/nodejs/latest-v${major}.x/${name}`, change.pack ?? data);
  }
}
/** 有 Node 的 PATH：只多一个叫 node 的 */
function withNode(...more: string[]): string {
  fs.mkdirSync(at("tools"), { recursive: true });
  if (!exists("tools/node")) fs.symlinkSync(process.execPath, at("tools/node"));
  return [...more, at("tools"), BARE].join(":");
}
type Ran = { code: number | null; out: string; err: string };
/** 不能用 spawnSync：假论坛就在这个程序里，停下来等，它就答不了话了 */
function start(program: string, args: string[], env: NodeJS.ProcessEnv, detached = false): Promise<Ran> {
  const child = spawn(program, args, { env: { ...surroundings({}), PATH: BARE, ...env }, cwd: world.home, stdio: ["ignore", "pipe", "pipe"], detached });
  let out = "", err = "";
  child.stdout.setEncoding("utf8").on("data", (data: string) => { out += data; });
  child.stderr.setEncoding("utf8").on("data", (data: string) => { err += data; });
  return new Promise((resolve, reject) => { child.on("error", reject); child.on("close", (code) => resolve({ code, out, err })); });
}
/** 贴那一行，像脚本那样，没有终端 */
async function paste(env: NodeJS.ProcessEnv = {}, line = `curl -fsSL ${world.fake.site}/install | sh`) {
  const { code, out, err } = await start("/bin/sh", ["-c", line], { SHELL: "/bin/zsh", ...env }, true);
  return { code, said: out + err };
}
const gforo = (launcher: string, args: string[], env: NodeJS.ProcessEnv = {}) => start(launcher, args, { GFORO_SITE: undefined, ...env });
const nothingLeft = () => { assert.ok(!exists(".gforo")); assert.ok(!exists(".config/gforo")); };

test("a computer with nothing on it: one line, one click, in", { skip: windows }, async () => {
  const [term] = [new Terminal([], { program: ["/bin/sh", "-c", `curl -fsSL ${world.fake.site}/install | sh`], columns: 90, rows: 30, env: { PATH: `${at("browser")}:${BARE}`, SHELL: "/bin/zsh", GFORO_SITE: undefined } }), world.fake.clickSoon()];
  await term.see("这台电脑上还没有 Node", 20_000);
  await term.see("在 ~/.zshrc 里加了一行");
  await term.see("✓ 装好了。");
  await term.see("新开一个终端窗口，打 gforo");
  await term.see(/[A-Z]{4}-[A-Z0-9]{4}/);
  await term.see("你好，阿哲");
  assert.equal(opened().length, 1);
  assert.match(opened()[0]!, /\/connect\/ok\?code=/);
  await term.see("按回车进去看看");
  await term.type("");
  await term.see(/闲聊|周末去看海/);
  term.press("ctrl+c");
  await term.see("再按一次");
  term.press("ctrl+c");
  assert.equal(await term.ended(), 0);
  assert.equal(fs.readFileSync(at(".zshrc"), "utf8"), `${LINE}\n`);
  assert.deepEqual(fs.readdirSync(at(".gforo/node")).sort(), ["LICENSE", "bin"]);
  assert.equal(fs.readdirSync(at(".gforo")).some((name) => name.startsWith("new.")), false);
  // 关了窗口，新开一个：直接就认得，还连着，网址也不用给
  const status = await start("/bin/zsh", ["-ic", "gforo status --json"], { GFORO_SITE: undefined });
  assert.equal((JSON.parse(status.out) as { connected: boolean; site: string }).site, world.fake.site);
  assert.equal((JSON.parse(status.out) as { connected: boolean }).connected, true);
  const bye = new Terminal(["uninstall"], { program: [at(".gforo/bin/gforo")], env: { PATH: BARE, GFORO_SITE: undefined } });
  await bye.see("确定吗");
  await bye.type("y");
  assert.equal(await bye.ended(), 0);
  assert.match(bye.text, /都拿掉了/);
  assert.doesNotMatch(bye.text, /新版本/);
  nothingLeft();
  assert.equal(world.fake.connections[0]!.ended, "revoked", "the forum knows too");
  assert.deepEqual(fs.readdirSync(world.home).filter((name) => !["browser", "opened", "Library"].includes(name) && !name.startsWith(".zsh")), [], "nothing of ours in the home folder");
  assert.ok(!exists(".zshrc"), "the file we made goes too");
});

test("without a terminal it doesn't wait for anyone, and says the next step", { skip: windows }, async () => {
  const { code, said } = await paste({ PATH: withNode() });
  assert.equal(code, 0, said);
  assert.match(said, /✓ 装好了/);
  assert.match(said, /接下来连上论坛： .*gforo login/);
  assert.ok(!exists(".gforo/node"), "the Node that is there is used");
  assert.match((await paste({ PATH: withNode(), LANG: "en_US.UTF-8" })).said, /Next, connect to the forum/);
});

test("pasting it again changes nothing twice; removing it gives the settings back exactly", { skip: windows }, async () => {
  for (const before of ["# mine\nexport A=1", "# mine\nexport A=1\n", "alias x='y'\n\n\n"]) {
    fs.writeFileSync(at(".zshrc"), before);
    for (let i = 0; i < 3; i++) assert.equal((await paste({ PATH: withNode() })).code, 0);
    const now = fs.readFileSync(at(".zshrc"), "utf8");
    assert.equal(now.split("# gforo").length, 2);
    assert.ok(now.startsWith(before));
    const { code, err } = await gforo(at(".gforo/bin/gforo"), ["uninstall", "--yes"]);
    assert.equal(code, 0, err);
    assert.equal(fs.readFileSync(at(".zshrc"), "utf8").trimEnd(), before.trimEnd());
    nothingLeft();
  }
});

test("a folder the terminal already looks in is used, someone else's gforo is left alone", { skip: windows }, async () => {
  fs.mkdirSync(at(".local/bin"), { recursive: true });
  const PATH = withNode(at(".local/bin"));
  const { code, said } = await paste({ PATH });
  assert.equal(code, 0, said);
  assert.match(said, /以后打 gforo 就能进来/);
  assert.ok(exists(".local/bin/gforo") && !exists(".zshrc") && !exists(".gforo/bin"));
  assert.match((await gforo("gforo", ["--version"], { PATH })).out, /^1\./);
  assert.equal((await gforo("gforo", ["uninstall", "--yes"], { PATH })).code, 0);
  assert.ok(!exists(".local/bin/gforo") && exists(".local/bin"));
  nothingLeft();
  fs.writeFileSync(at(".local/bin/gforo"), "#!/bin/sh\necho mine\n", { mode: 0o755 });
  assert.equal((await paste({ PATH })).code, 0);
  assert.equal(fs.readFileSync(at(".local/bin/gforo"), "utf8"), "#!/bin/sh\necho mine\n");
  assert.ok(exists(".gforo/bin/gforo"));
  await gforo(at(".gforo/bin/gforo"), ["uninstall", "--yes"]);
  assert.ok(exists(".local/bin/gforo"));
});

test("each shell gets its line where it reads it", { skip: windows }, async () => {
  const cases: [string, string, string?][] = [["/bin/zsh", ".zshrc"], ["/usr/bin/fish", ".config/fish/conf.d/gforo.fish"], ["/bin/ash", ".profile"], ["/bin/bash", process.platform === "darwin" ? ".bash_profile" : ".bashrc"]];
  // 苹果电脑上已经有 .profile 的，不能再建一个 .bash_profile 把它盖住
  if (process.platform === "darwin") cases.push(["/bin/bash", ".profile", "# mine\n"]);
  for (const [SHELL, file, there] of cases) {
    if (there) fs.writeFileSync(at(file), there);
    const { code, said } = await paste({ PATH: withNode(), SHELL });
    assert.equal(code, 0, said);
    assert.match(fs.readFileSync(at(file), "utf8"), /\.gforo\/bin.* # gforo\n$/, SHELL);
    assert.equal((await gforo(at(".gforo/bin/gforo"), ["uninstall", "--yes"])).code, 0);
    assert.equal(exists(file) ? fs.readFileSync(at(file), "utf8") : undefined, there, `${SHELL} is as before`);
    if (there) fs.rmSync(at(file));
  }
});

test("a changed download is never used, and what was there keeps working", { skip: windows }, async () => {
  assert.equal((await paste({ PATH: withNode() })).code, 0);
  const good = fs.readFileSync(at(".gforo/app/gforo.cjs"), "utf8");
  serve({ tool: "console.log('bad')" });
  const tool = await paste({ PATH: withNode() });
  assert.equal(tool.code, 1);
  assert.match(tool.said, /不完整，没有用它/);
  serve({ pack: Buffer.from("not node") });
  const node = await paste();
  assert.equal(node.code, 1);
  assert.match(node.said, /对不上，没有用它/);
  assert.ok(!exists(".gforo/node"));
  world.fake.pages.delete("/cli/gforo.cjs");
  const gone = await paste({ PATH: withNode() });
  assert.equal(gone.code, 1);
  assert.match(gone.said, /没有下载到 gforo/);
  assert.equal(fs.readFileSync(at(".gforo/app/gforo.cjs"), "utf8"), good);
  assert.equal(fs.readdirSync(at(".gforo")).some((name) => name.startsWith("new.")), false, "nothing half done is left");
});

test("nothing is left when the very first try fails", { skip: windows }, async () => {
  serve({ pack: Buffer.from("not node") });
  assert.equal((await paste()).code, 1);
  assert.ok(!exists(".gforo"));
});

test("a script that stops arriving half way does nothing at all", { skip: windows }, async () => {
  const whole = world.fake.pages.get("/install") as string, lines = whole.trimEnd().split("\n");
  assert.equal(lines.at(-1), 'main "$@"');
  for (let size = 200; size < whole.length - 12; size += 700) {
    fs.writeFileSync(at("half.sh"), whole.slice(0, size));
    await paste({ PATH: withNode() }, "sh ./half.sh");
    assert.ok(!exists(".gforo") && !exists(".zshrc"), `after ${size} bytes`);
  }
});

test("a home folder with spaces, quotes and Chinese in its name", { skip: windows }, async () => {
  const HOME = at('阿哲 的 "家" $x');
  fs.mkdirSync(HOME);
  const { code, said } = await paste({ PATH: BARE, HOME });
  assert.equal(code, 0, said);
  const launcher = path.join(HOME, ".gforo/bin/gforo");
  assert.match((await gforo(launcher, ["--version"], { HOME })).out, /^1\./);
  assert.equal((await gforo(launcher, ["uninstall", "--yes"], { HOME })).code, 0);
  assert.deepEqual(fs.readdirSync(HOME), []);
});

test("getting a newer version, and saying so when Node has gone", { skip: windows }, async () => {
  assert.equal((await paste({ PATH: withNode() })).code, 0);
  const launcher = at(".gforo/bin/gforo");
  assert.equal((JSON.parse((await gforo(launcher, ["update", "--json"])).out) as { result: string }).result, "same");
  serve({ extra: "// newer\n" });
  assert.equal((JSON.parse((await gforo(launcher, ["update", "--json"])).out) as { result: string }).result, "done");
  assert.match(fs.readFileSync(at(".gforo/app/gforo.cjs"), "utf8"), /\/\/ newer\n$/);
  serve({ tool: "console.log('bad')", extra: "// newest\n" });
  assert.equal((JSON.parse((await gforo(launcher, ["update", "--json"])).out) as { result: string }).result, "bad");
  assert.match((await gforo(launcher, ["--version"])).out, /^1\./);
  fs.rmSync(at("tools/node"));
  const gone = await gforo(launcher, ["feed"]);
  assert.equal(gone.code, 127);
  assert.match(gone.err, new RegExp(`curl -fsSL ${world.fake.site}/install \\| sh`));
});
