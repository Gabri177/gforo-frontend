/** 令牌能做的事，和后端的 TokenScopeEnum 一致。 */
export const SCOPES = ["read", "post", "message", "react", "upload", "notify"] as const;
export type Scope = (typeof SCOPES)[number];
/** 有效几天，0 是一直有效 */
export const EXPIRIES = [30, 90, 365, 0] as const;
export const MAX_TOKENS = 10;
export const TOKEN_NAME_MAX = 30;

export type TokenUse = { action: string; targetId: number | null; detail: string | null; createTime: string };
export type Token = {
  id: number; name: string; /** 原文的最后几位，方便对上 */ hint: string; scopes: Scope[]; createTime: string; expireTime: string | null; expired: boolean;
  lastUsedTime: string | null; lastUsedIp: string | null; recent: TokenUse[];
};

/** 从哪个地址来的。就在论坛自己那台电脑上时（127.…、::1），写出来没有意义 */
export const whereFrom = (ip: string | null | undefined): string | null => (!ip || /^(127\.|::1?$|(0{1,4}:){2,}:?(0*1)?$)/.test(ip) ? null : ip);
