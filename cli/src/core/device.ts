import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";

const run = (command: string, args: string[]): string => {
  try {
    return execFileSync(command, args, { encoding: "utf8", timeout: 2000, stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};
const fromFile = (file: string, find: RegExp): string => { try { return find.exec(fs.readFileSync(file, "utf8"))?.[1]?.trim() ?? ""; } catch { return ""; } };

/** 这台电脑叫什么，只给本人在网页上认：“阿哲的 MacBook”。 */
export function deviceName(): string {
  const own = process.platform === "darwin" ? run("/usr/sbin/scutil", ["--get", "ComputerName"]) : process.platform === "linux" ? fromFile("/etc/machine-info", /^PRETTY_HOSTNAME="?(.*?)"?$/m) : "";
  const name = own || os.hostname().replace(/\.(local|lan|home|localdomain)$/i, "") || "computer";
  return [...name.replace(/[\u0000-\u001f\u007f-\u009f]/g, "")].slice(0, 60).join("");
}

const wsl = () => process.platform === "linux" && /microsoft/i.test(os.release());
/** 在远程登录的机器上、没有桌面的机器上，打开了人也看不到 */
export const hasBrowser = (): boolean => !process.env.SSH_CONNECTION && !process.env.SSH_TTY && !process.env.SSH_CLIENT
  && (process.platform === "darwin" || process.platform === "win32" || wsl() || (process.platform === "linux" && !!(process.env.DISPLAY || process.env.WAYLAND_DISPLAY)));

/**
 * 打开浏览器。返回有没有打开，没打开就请人自己打开网址。
 * 只认 http 和 https；不经过 shell，网址里写什么都不会被当成命令。
 */
export function openBrowser(address: string): Promise<boolean> {
  let url: URL;
  try { url = new URL(address); } catch { return Promise.resolve(false); }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password || !hasBrowser()) return Promise.resolve(false);
  const [command, args] = process.platform === "darwin" ? ["open", [url.href]] : process.platform === "win32" || wsl() ? ["rundll32.exe", ["url.dll,FileProtocolHandler", url.href]] : ["xdg-open", [url.href]];
  return new Promise((resolve) => {
    const child = spawn(command as string, args as string[], { detached: true, stdio: "ignore", windowsHide: true, shell: false });
    // 有的会一直开着，不等它
    const timer = setTimeout(() => resolve(true), 1500);
    const done = (opened: boolean) => { clearTimeout(timer); resolve(opened); };
    child.once("error", () => done(false));
    child.once("exit", (code) => done(code === 0 || process.platform === "win32"));
    child.unref();
  });
}
