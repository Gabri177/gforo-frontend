/** 把填的网址收拾成“协议://域名:端口”，没写协议的当成 https。不像网址时是 null。和后端 SiteSettings.origin 一致。 */
export function tidyAddress(typed: string): string | null {
  const text = typed.trim();
  const full = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  if (!text || /\s/.test(text) || !URL.canParse(full)) return null;
  const { protocol, origin, hostname, username, password } = new URL(full);
  return /^https?:$/.test(protocol) && hostname && !username && !password ? origin : null;
}

/** 别人也打得开：有正式的域名，不是 localhost、内网名字或者一串 IP。和后端 EmailBuilder.isPublic 一致，不是的话激活邮件里没有按钮。 */
export function isPublicAddress(origin: string): boolean {
  const { hostname } = new URL(origin);
  return /\.[a-z][a-z0-9-]*[a-z0-9]$/.test(hostname) && !/\.(localhost|local|lan|internal|test|home|arpa)$/.test(hostname);
}

export const SITE_LIMITS = { codeMinutes: [1, 30], mailMinutes: [1, 30], loginTries: [3, 100], usernameDays: [0, 365], emailDays: [0, 365] } as const;
export type SiteTime = keyof typeof SITE_LIMITS;
export const SITE_TIMES = Object.keys(SITE_LIMITS) as SiteTime[];
export type SiteSettings = Record<SiteTime, number> & { /** 没填是 null */ address: string | null; updateTime: string | null };
