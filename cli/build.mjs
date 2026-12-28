// 把命令行工具打成一个文件：cli/dist/gforo.cjs。只用项目里本来就有的 TypeScript 和 Next 自带的 terser，不另外装东西。
// npm run dev 和 npm run build 之前自动跑；源码没变就马上结束。
// 网站在 /cli/gforo.cjs 给人下载，那时才把自己的网址填进去，见 src/lib/api/cli.ts。
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const here = import.meta.dirname, require = createRequire(import.meta.url), dist = path.join(here, "dist"), target = path.join(dist, "gforo.cjs");
const { version } = JSON.parse(fs.readFileSync(path.join(here, "package.json"), "utf8"));
const SITE = "__GFORO_SITE__", VERSION = "__GFORO_VERSION__";

// 源码没变就不用再做一遍
const source = createHash("sha256");
for (const file of [import.meta.filename, path.join(here, "package.json"), path.join(here, "../src/lib/alias.ts"), path.join(here, "../package-lock.json"), ...fs.readdirSync(path.join(here, "src"), { recursive: true, withFileTypes: true }).filter((one) => one.isFile()).map((one) => path.join(one.parentPath ?? one.path, one.name)).sort()]) source.update(fs.readFileSync(file));
const mark = source.digest("hex"), about = path.join(dist, "about.json");
if (fs.existsSync(target) && fs.existsSync(about) && JSON.parse(fs.readFileSync(about, "utf8")).source === mark) process.exit();

const { default: ts } = await import("typescript");
/** 从 main.ts 开始，用到的每个文件，按用到的先后。只有类型的 import 转过来以后就没有了，自然不会打进来 */
const files = new Map();
function add(file) {
  if (files.has(file)) return;
  const text = fs.readFileSync(file, "utf8"), entry = { id: files.size, text, uses: {}, code: "" };
  files.set(file, entry);
  entry.code = ts.transpileModule(text, { fileName: file.replace(/\.mjs$/, ".js"), compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, allowJs: true, isolatedModules: true, removeComments: true } }).outputText;
  for (const [, name] of entry.code.matchAll(/\brequire\("([^"]+)"\)/g)) {
    if (name.startsWith("node:")) continue;
    const found = name.startsWith(".") ? path.resolve(path.dirname(file), name) : path.join(path.dirname(require.resolve(name)), "index.mjs");
    if (!fs.existsSync(found)) throw new Error(`${path.relative(here, file)} 要用 ${name}，没有找到`);
    entry.uses[name] = found;
    add(found);
  }
}
add(path.join(here, "src/main.ts"));

const { minify } = require("next/dist/compiled/terser");
const parts = [...files].map(([file, { id, code, uses }]) => {
  const linked = code.replace(/\brequire\("([^"]+)"\)/g, (whole, name) => (name in uses ? `load(${files.get(uses[name]).id})` : whole));
  const left = /\brequire\("(?!node:)[^"]+"\)|\bimport\(|import\.meta/.exec(linked);
  if (left) throw new Error(`${path.relative(here, file)}：打包不认识 ${left[0]}`);
  return `${id}(exports) {\n${linked.replace(/^"use strict";\s*/, "")}\n}`;
});
const whole = `"use strict";
if (+process.versions.node.split(".")[0] < 20) { console.error("gforo 要 Node 20.9 以上，这里是 " + process.version + "。 gforo needs Node 20.9 or later, this is " + process.version + ".  https://nodejs.org"); process.exit(1); }
// 装好的那一份：编译好的留着，下次开得更快。别处的不留东西
try { const p = require("node:path"), up = p.dirname(__dirname); if (p.basename(up) === ".gforo") require("node:module").enableCompileCache?.(p.join(up, "cache")); } catch {}
const made = {}, parts = { ${parts.join(",\n")} };
function load(id) { if (!made[id]) parts[id](made[id] = {}); return made[id]; }
load(0);`;
const { code } = await minify(whole, { ecma: 2020, toplevel: true, compress: { passes: 2, unsafe: false }, mangle: true, format: { comments: false } }).catch(({ message, line, col }) => {
  throw new Error(`压缩时出错：${message}（${line}:${col}）\n${whole.split("\n")[line - 1]?.slice(Math.max(0, col - 60), col + 60)}`);
});
if (!code.includes(SITE) || !code.includes(VERSION)) throw new Error("填网址和版本的地方不见了");
const build = createHash("sha256").update(code).digest("hex").slice(0, 7), full = `${version}-${build}`;
const text = `#!/usr/bin/env node\n// gforo ${full}: the command line of a GForo forum\n${code.replaceAll(VERSION, full)}\n`;
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(target, text);
fs.writeFileSync(about, `${JSON.stringify({ version: full, source: mark, size: Buffer.byteLength(text) }, null, 2)}\n`);
console.log(`命令行工具 ${full}：${files.size} 个文件合成一个，${Math.round(Buffer.byteLength(text) / 1024)} KB`);
