// 会话 cookie 的名字和选项。proxy、服务端组件和 Server Action 共用。
export const COOKIE = {
  access: "gf_access",
  refresh: "gf_refresh",
  device: "gf_device",
  lang: "gf_lang",
} as const;

export type Session = { access: string; device: string };

/** JWT 的过期时间（秒）。只用来决定何时刷新，不做鉴权，鉴权始终在后端。 */
export function jwtExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

export function secondsLeft(token: string): number {
  const exp = jwtExpiry(token);
  return exp === null ? 0 : exp - Math.floor(Date.now() / 1000);
}

export function sessionCookieOptions(secure: boolean, maxAge: number) {
  return { httpOnly: true, sameSite: "lax" as const, secure, path: "/", maxAge: Math.max(0, maxAge) };
}

/** 只允许站内路径，防止登录后被带到别的网站。 */
export function safeNext(value: string | string[] | undefined): string {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next?.startsWith("/")) return "/";
  // 交给浏览器同款的 URL 解析来判断，"//evil"、"/\\evil"、带制表符的写法都会露出真实域名。
  const base = "http://gforo.invalid";
  const url = URL.canParse(next, base) ? new URL(next, base) : null;
  if (!url || url.origin !== base || url.pathname.startsWith("//") || url.pathname === "/login") return "/";
  return url.pathname + url.search + url.hash;
}
