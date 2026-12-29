import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { callBackend } from "./api/backend";

type Headers = { get(name: string): string | null };
type SiteInfo = { /** 后台“网站”里填的网址，没填是 null */ address: string | null; /** 几天能改一次，0 是随时 */ usernameDays: number; emailDays: number };

export const SITE_TAG = "site";

/** 大家看到的都一样，在服务器上留几分钟，后台一保存就换新的。问不到后端时（比如正在构建）先用平时的，过几秒再问。 */
export async function siteInfo(): Promise<SiteInfo> {
  "use cache";
  cacheTag(SITE_TAG);
  try {
    const info = await callBackend<SiteInfo>("/site", { timeoutMs: 3000 });
    cacheLife({ stale: 300, revalidate: 300, expire: 86_400 });
    return info;
  } catch {
    cacheLife({ stale: 30, revalidate: 5, expire: 3600 });
    return { address: null, usernameDays: 30, emailDays: 30 };
  }
}

/** 网站自己的网址：先看后台填的，再看环境变量 SITE_URL。都没有就是 undefined。 */
export const siteOrigin = async (): Promise<string | undefined> => (await siteInfo()).address ?? (process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : undefined);

/** 对方正在用的那个网址。 */
export const visiting = (headers: Headers): string => `${headers.get("x-forwarded-proto")?.split(",")[0].trim() || "http"}://${headers.get("host") ?? "localhost:3000"}`;

/** 没设过网址时，就用对方正在用的那个。例子、安装的那一行和给 agent 看的说明里都写它，复制了就能用。 */
export const siteOf = async (headers: Headers): Promise<string> => (await siteOrigin()) ?? visiting(headers);
