import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { call, netProblem } from "../core/http.ts";
import { folder, saveSettings, settings, type Settings } from "../core/store.ts";

/**
 * 这个工具自己：版本、换新的、拿掉。安装是网站的 /install 做的（见 cli/install），两边说好的：
 *   ~/.gforo/app/gforo.cjs        这个工具
 *   ~/.gforo/node/                没有 Node 时下载的那一份
 *   ~/.gforo/installed.json       {"launcher": 放在哪个文件夹里的 gforo, "profile": 给哪个文件加过一行, "made": 那个文件是不是我们新建的, "path": Windows 上加进 PATH 的文件夹}
 */
export { folder as dataFolder, saveSettings, settings, type Settings };
/** 打包时填上。没打包的（测试、自己改着玩）就是 0.0.0 */
export const VERSION: string = "__GFORO_VERSION__".startsWith("__") ? "0.0.0" : "__GFORO_VERSION__";
/** 加进 shell 设置里的那一行，结尾都有它，只认它来删 */
export const MARK = "# gforo";

export const home = (): string => path.join(os.homedir(), ".gforo");
type Installed = { launcher?: string; profile?: string | null; made?: boolean; path?: string };
const installed = (): Installed | null => { try { return JSON.parse(fs.readFileSync(path.join(home(), "installed.json"), "utf8")) as Installed; } catch { return null; } };
const program = () => path.join(home(), "app", "gforo.cjs");

type About = { version: string; sha256: string; size: number };
export async function newest(site: string, signal?: AbortSignal, timeoutMs = 8000): Promise<About> {
  const { body } = await call(site, "/cli/version.json", { signal, timeoutMs, tries: 1 }), about = body as Partial<About> | null;
  if (typeof about?.version !== "string" || !/^[0-9a-f]{64}$/.test(about.sha256 ?? "")) throw new Error("no version there");
  return about as About;
}
const fingerprint = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
const own = (): string | null => { try { return fingerprint(fs.readFileSync(program())); } catch { return null; } };
/** 是用那一行装的，还在。刚拿掉的、直接跑源码的都不是 */
export const isInstalled = (): boolean => own() !== null;
/** 装的这份是不是和论坛上的一样 */
export const isNewest = (about: About): boolean => own() === about.sha256;

export async function update(site: string, signal?: AbortSignal): Promise<{ result: "same" | "done" | "bad" | "not_installed"; version: string }> {
  if (!own()) return { result: "not_installed", version: VERSION };
  const about = await newest(site, signal);
  if (isNewest(about)) return { result: "same", version: about.version };
  let data: Uint8Array;
  try {
    const response = await fetch(new URL("/cli/gforo.cjs", site), { signal, redirect: "error" });
    data = new Uint8Array(await response.arrayBuffer());
  } catch (error) {
    throw netProblem(error, site);
  }
  if (fingerprint(data) !== about.sha256) return { result: "bad", version: about.version };
  const fresh = `${program()}.new`;
  fs.writeFileSync(fresh, data, { mode: 0o644 });
  fs.renameSync(fresh, program());
  return { result: "done", version: about.version };
}

/** 全部拿掉。只删我们自己放的：带记号的那一行，指着我们的 gforo，和两个文件夹。返回改过哪个 shell 设置 */
export function uninstall(): { profile: string | null } {
  const { launcher, profile, made, path: added } = installed() ?? {};
  let changed: string | null = null;
  if (profile) {
    try {
      const text = fs.readFileSync(profile, "utf8"), kept = text.split("\n").filter((line) => !line.trimEnd().endsWith(MARK)).join("\n");
      if (kept !== text) {
        // 可能是个链接（有人把设置放在别处），直接往里写，不换掉它
        if (made && !kept.trim()) fs.rmSync(profile);
        else fs.writeFileSync(profile, kept);
        changed = profile;
      }
    } catch { /* 已经没有了 */ }
  }
  if (launcher) {
    try { if (fs.readFileSync(launcher, "utf8").includes(".gforo/")) fs.rmSync(launcher, { force: true }); } catch { /* 已经没有了 */ }
  }
  fs.rmSync(folder(), { recursive: true, force: true });
  // 放设置的 ~/.config 要是只为我们建的，现在就空了。不空的删不掉，正好
  try { fs.rmdirSync(path.dirname(folder())); } catch { /* 里面还有别人的 */ }
  if (process.platform === "win32") {
    if (added) forgetPath(added);
    // 正在用的 node.exe 删不掉，等自己走了再删
    spawn("cmd.exe", ["/d", "/c", `ping -n 3 127.0.0.1 >nul & rmdir /s /q "${home()}"`], { detached: true, stdio: "ignore", windowsHide: true, windowsVerbatimArguments: true }).unref();
  } else fs.rmSync(home(), { recursive: true, force: true });
  return { profile: changed };
}

/** Windows：从自己的 PATH 里去掉我们加的那一项。照原样读写，不把别人写的 %变量% 展开 */
function forgetPath(folder: string) {
  const script = `$k = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
$old = [string]$k.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
$new = ($old -split ';' | Where-Object { $_ -ne $env:GFORO_REMOVE }) -join ';'
if ($new -ne $old) { $k.SetValue('Path', $new, $k.GetValueKind('Path')); [Environment]::SetEnvironmentVariable('GFORO_INSTALL', $null, 'User') }`;
  spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { env: { ...process.env, GFORO_REMOVE: folder }, stdio: "ignore", windowsHide: true, timeout: 15_000 });
}
