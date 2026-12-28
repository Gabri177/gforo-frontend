import type { Client } from "../core/index.ts";
import { App } from "./app.ts";

/** 全屏界面最小要这么大，再小就回到普通界面 */
const LEAST = { columns: 40, rows: 12 };

export type ScreenOptions = {
  /** 直接打开和这个人的聊天 */
  chatWith?: number;
};

/** 这个终端里能不能开全屏界面：要有人在用，够大，听得懂光标的话。 */
export function screenFits(): boolean {
  const { stdin, stdout, env } = process;
  if (!stdin.isTTY || !stdout.isTTY || env.TERM === "dumb") return false;
  return stdout.columns >= LEAST.columns && stdout.rows >= LEAST.rows;
}

/** 打开全屏界面，人离开时 resolve。换了一个人登录时从头打开，屏幕上不留前一个人的东西。 */
export async function openScreen(client: Client, options: ScreenOptions = {}): Promise<void> {
  try {
    for (let chatWith = options.chatWith; (await new App(client).run(chatWith)) === "again"; chatWith = undefined);
  } finally {
    client.live.stop();
  }
}
