import { execFile } from "node:child_process";

const says = (command: string, args: string[]): Promise<string> => new Promise((resolve) => { execFile(command, args, { timeout: 400 }, (error, out) => resolve(error ? "" : out.trim())); });

/** 这个人在系统里说过少一点动效吗。只读，不改什么；问不到就当没说过 */
export async function reducedMotion(env: NodeJS.ProcessEnv): Promise<boolean> {
  if ([env.NO_MOTION, env.REDUCE_MOTION, env.REDUCED_MOTION, env.PREFERS_REDUCED_MOTION].some((value) => value && !/^(0|false|no|off|no-preference)$/i.test(value))) return true;
  // 从别处连过来的，这台机器的设置不是这个人的
  if (env.SSH_CONNECTION || env.SSH_TTY) return false;
  if (process.platform === "darwin") return (await says("/usr/bin/defaults", ["read", "com.apple.universalaccess", "reduceMotion"])) === "1";
  if (process.platform === "linux" && env.XDG_CURRENT_DESKTOP?.includes("GNOME")) return (await says("gsettings", ["get", "org.gnome.desktop.interface", "enable-animations"])) === "false";
  return false;
}
