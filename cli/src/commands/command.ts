import type { Client } from "../core/index.ts";
import type { Options, Value } from "./parse.ts";

export type Run = {
  client: Client;
  /** 命令后面的词 */
  words: string[];
  options: Options;
  /** 按了 Ctrl+C */
  signal: AbortSignal;
  /** 打开全屏界面，人离开了才返回。终端不合适就返回 false，用普通的 */
  screen?: (chatWith?: number) => Promise<boolean>;
  /** 进到里面去，和什么都不写的 gforo 一样 */
  home?: () => Promise<void>;
};
export type Command = {
  name: string;
  /** 别的叫法 */
  also: string[];
  group: "read" | "write" | "people" | "more";
  options: Record<string, Value>;
  /** 例子，写在 gforo 后面的 */
  examples: { zh: string; en: string }[];
  /** 不用先连上论坛 */
  offline?: boolean;
  run(run: Run): Promise<void>;
};
