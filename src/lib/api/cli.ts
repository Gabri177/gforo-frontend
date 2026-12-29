import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { siteOf } from "../site";

/** 命令行工具和它的安装脚本，见 cli/build.mjs 和 cli/install。给出去之前把网站自己的网址填进去，这样谁都不用自己打网址。 */
const SITE = "__GFORO_SITE__", SHA256 = "__GFORO_SHA256__";
const source = (name: string) => readFile(path.join(process.cwd(), "cli", name), "utf8");

/** 没设网站网址时，网址是照对方写的 Host 拼的。它要写进脚本里运行，所以只准是干干净净的网址，混进引号、空格的不要 */
const siteFor = async (headers: Headers): Promise<string | null> => {
  const site = await siteOf(headers);
  return /^https?:\/\/(?:[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?|\[[0-9a-f:]+\])(?::\d{1,5})?$/i.test(site) ? site.toLowerCase() : null;
};

type Tool = { site: string; text: string; sha256: string; version: string; size: number };

/** 填好网址的工具。还没打包（没有跑过 npm run build:cli）就没有 */
export async function toolFor(headers: Headers): Promise<Tool | null> {
  const site = await siteFor(headers);
  if (!site) return null;
  try {
    const [plain, about] = await Promise.all([source("dist/gforo.cjs"), source("dist/about.json")]);
    const text = plain.replaceAll(SITE, site);
    return { site, text, sha256: createHash("sha256").update(text).digest("hex"), version: (JSON.parse(about) as { version: string }).version, size: Buffer.byteLength(text) };
  } catch {
    return null;
  }
}

/** 每个网址的不一样，中间的缓存不能拿给别人 */
export const plain = (text: string, status = 200, type = "text/plain"): Response =>
  new Response(text, { status, headers: { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

/** 安装脚本。没有准备好时也给一段能运行的，说清楚，不然那一行贴进去什么反应都没有 */
export async function installer(headers: Headers, name: "install.sh" | "install.ps1"): Promise<Response> {
  const tool = await toolFor(headers);
  if (tool) return plain((await source(`install/${name}`)).replaceAll(SITE, tool.site).replaceAll(SHA256, tool.sha256));
  const sorry = "这个论坛的命令行工具还没有准备好，请告诉管理员。 The command line tool of this forum isn't ready yet. Please tell its administrator.";
  return plain(name === "install.sh" ? `echo "${sorry}" >&2\nexit 1\n` : `Write-Host "${sorry}"\n`);
}
