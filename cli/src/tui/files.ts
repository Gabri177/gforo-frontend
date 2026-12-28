import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Item } from "./menus.ts";

const home = (name: string) => (name === "~" || /^~[\\/]/.test(name) ? path.join(os.homedir(), name.slice(1)) : name);
const isFile = (name: string) => { try { return fs.statSync(name).isFile(); } catch { return false; } };

/** 写在命令后面的一个文件名 */
export function fileNamed(text: string): string | null {
  const name = path.resolve(home(text.trim().replace(/^(["'])(.*)\1$/, "$2")));
  if (isFile(name)) return name;
  const plain = path.resolve(home(text.trim().replace(/\\(.)/g, "$1")));
  return isFile(plain) ? plain : null;
}

/**
 * 把文件拖进终端，终端会“粘贴”它的路径：有的加引号，有的在空格前加反斜线，有的写成 file://。
 * 整段都是真的存在的文件才算，不然就是普通的字。
 */
export function filesIn(pasted: string): string[] {
  const text = pasted.trim();
  if (!text || text.length > 8000 || !/^(["']?(\/|~\/|[A-Za-z]:[\\/]|\\\\)|file:\/\/)/.test(text)) return [];
  if (isFile(text)) return [text];
  const found: string[] = [];
  for (const [, quoted, single, bare] of text.matchAll(/"([^"]+)"|'([^']+)'|((?:\\.|[^\s"'])+)/g)) {
    let name = quoted ?? single ?? (process.platform === "win32" ? bare : bare.replace(/\\(.)/g, "$1"));
    if (name.startsWith("file://")) try { name = fileURLToPath(name); } catch { return []; }
    name = home(name);
    if (!path.isAbsolute(name) || !isFile(name)) return [];
    found.push(name);
  }
  return found;
}

/** 写了一半的文件名，后面可能是什么 */
export function fileItems(typed: string): Item[] {
  const plain = typed.replace(/^["']/, ""), full = home(plain || "./"), folder = /[\\/]$/.test(full) || full === "" ? full || "." : path.dirname(full), start = /[\\/]$/.test(full) ? "" : path.basename(full).toLowerCase();
  try {
    return fs.readdirSync(folder, { withFileTypes: true }).filter(({ name }) => name.toLowerCase().startsWith(start) && (start.startsWith(".") || !name.startsWith(".")))
      .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name)).slice(0, 200)
      .map((entry) => ({ label: entry.name + (entry.isDirectory() ? "/" : ""), value: `${plain.slice(0, plain.length - (/[\\/]$/.test(plain) ? 0 : path.basename(plain).length))}${entry.name}${entry.isDirectory() ? "/" : ""}` }));
  } catch {
    return [];
  }
}
