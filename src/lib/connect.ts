import type { Scope, TokenUse } from "./tokens";

/** 为什么断开：很久没用、连上太久、点了断开、旧的被别人拿来用、改了密码、账号停用。前两种点一下就能续上。 */
export type EndReason = "idle" | "age" | "revoked" | "reused" | "password" | "disabled";

/** 一条连接：一台电脑上的命令行，或者一个 agent。 */
export type Connection = {
  id: number; /** 是命令行；不是就是 agent */ cli: boolean; /** 电脑或程序的名字，只有本人看得到 */ name: string; /** 别人在代发的内容旁边看到的 */ program: string; place: string | null;
  scopes: Scope[]; createTime: string; approveTime: string; /** 到这个时候要再点一次 */ approveBy: string | null; lastUsedTime: string | null; lastUsedIp: string | null;
  /** 最近一次有另外的窗口也用这一条 */ windowTime: string | null; endTime: string | null; endReason: EndReason | null; renewable: boolean; recent: TokenUse[];
};

/** 刚刚连上的那一条 */
export type Arrival = Pick<Connection, "id" | "cli" | "name" | "approveTime">;

/** 授权页上要给人看的。没登录时只有前面几样。 */
export type Ask = {
  cli: boolean; status: "waiting" | "approved" | "denied" | "used"; expireTime: string; name?: string; /** 命令行的，要和终端里对一下 */ code?: string;
  /** 程序用自己的网址证明过身份 */ site?: string; /** 连好以后回到哪里 */ place?: string; local?: boolean; ip?: string; near?: boolean; createTime?: string;
  wanted?: Scope[]; scopes?: Scope[]; /** 接着用原来的，这次想多要的 */ extra?: Scope[]; old?: OldConnection[]; continued?: number;
};
export type OldConnection = { id: number; name: string; scopes: Scope[]; createTime: string; lastUsedTime: string | null; ended: boolean };

export type ConnectSettings = { idleDays: number; ageDays: number; idleDefault: number; ageDefault: number; updateTime: string | null };
export const CONNECT_LIMITS = { idle: 365, age: 730 };

/** 接口的错误码 */
export const CONNECT_CODE = { gone: 70241, done: 70242, notFound: 70243, ended: 70244 } as const;

export const WAYS = ["terminal", "agent", "program"] as const;
export type Way = (typeof WAYS)[number];
export const isWay = (value: unknown): value is Way => WAYS.includes(value as Way);

export const SYSTEMS = ["mac", "windows", "linux"] as const;
export type System = (typeof SYSTEMS)[number];
/** 看浏览器自己报的是什么电脑，先把对得上的那一行摆出来。手机上没有终端，是 null。 */
export function systemOf(agent: string | null): System | null {
  if (/iPhone|iPad|Android|Mobi/i.test(agent ?? "")) return null;
  return /Windows/i.test(agent ?? "") ? "windows" : /Linux|X11|CrOS/i.test(agent ?? "") ? "linux" : "mac";
}
export const installLine = (site: string, system: System) => (system === "windows" ? `irm ${site}/install.ps1 | iex` : `curl -fsSL ${site}/install | sh`);

export const APPS = ["claude", "claudeCode", "cursor", "vscode", "codex", "other"] as const;
export type App = (typeof APPS)[number];
export const isApp = (value: unknown): value is App => APPS.includes(value as App);
/** 加到那些程序里以后叫这个名字 */
const NAME = "gforo";
export const agentAddress = (site: string) => `${site}/mcp`;

/** 点一下就加好的，只用厂家自己的文档里写着的：claude.com/docs/connectors/building/directory-vs-custom，cursor.com/docs/mcp/install-links，code.visualstudio.com/api/extension-guides/ai/mcp。 */
export function appLink(app: App, site: string): string | null {
  const url = agentAddress(site);
  switch (app) {
    case "claude": return `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=GForo&connectorUrl=${encodeURIComponent(url)}`;
    case "cursor": return `cursor://anysphere.cursor-deeplink/mcp/install?name=${NAME}&config=${encodeURIComponent(btoa(JSON.stringify({ url })))}`;
    case "vscode": return `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: NAME, type: "http", url }))}`;
    default: return null;
  }
}

/**
 * 粘进终端的一行：加上，接着登录。文档：code.claude.com/docs/en/mcp，developers.openai.com/codex/mcp。
 * 中间用分号：Windows 的 PowerShell 不一定认 &&，而且加过的人再来一次，也会接着登录。
 */
export function appLine(app: App, site: string): string | null {
  switch (app) {
    case "claudeCode": return `claude mcp add --scope user --transport http ${NAME} ${agentAddress(site)}; claude mcp login ${NAME}`;
    case "codex": return `codex mcp add ${NAME} --url ${agentAddress(site)}; codex mcp login ${NAME}`;
    default: return null;
  }
}

const HOST_SHOWN = 36;
/** 很长的网址只留后面一段：真正是谁家的，看的是末尾，前面随便什么人都能写成别人的名字。 */
export const tailOf = (host: string) => (host.length > HOST_SHOWN ? `…${host.slice(-HOST_SHOWN)}` : host);

/** 离到期不到这么久，就在列表里放上“续上”。和后端提前几天提醒一样。 */
export const SOON_MS = 7 * 24 * 60 * 60_000;
