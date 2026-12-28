import "server-only";

type Headers = { get(name: string): string | null };

/** 网站自己的网址，正式环境在 SITE_URL 里。 */
export const siteOrigin = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : undefined;

/** 没设 SITE_URL 时，就用对方正在用的那个网址。例子、安装的那一行和给 agent 看的说明里都写它，复制了就能用。 */
export const siteOf = (headers: Headers): string => siteOrigin ?? `${headers.get("x-forwarded-proto")?.split(",")[0].trim() || "http"}://${headers.get("host") ?? "localhost:3000"}`;
