import "server-only";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { isSecureRequest } from "../actions/run";
import { GOOGLE_PATH } from "../google";
import { safeNext, sessionCookieOptions } from "../session";
import { siteInfo } from "../site";

/** 去一趟谷歌要记住的事。放在浏览器看得到、网页脚本拿不到的 cookie 里，邮箱也就不用写进网址。 */
const TRIP_COOKIE = "gf_google";
const TRIP_SECONDS = 30 * 60;
const trip = z.object({
  way: z.enum(["popup", "page"]),
  next: z.string().transform((next) => safeNext(next)),
  link: z.boolean().optional(),
  /** 第一次来的人，起名字时要用 */
  ticket: z.string().max(100).optional(),
  email: z.string().max(320).optional(),
  name: z.string().max(100).optional(),
});
export type Trip = z.output<typeof trip>;

export async function readTrip(): Promise<Trip | null> {
  try {
    return trip.parse(JSON.parse((await cookies()).get(TRIP_COOKIE)?.value ?? "null"));
  } catch {
    return null;
  }
}
export async function saveTrip(value: Trip) {
  (await cookies()).set(TRIP_COOKIE, JSON.stringify(value), sessionCookieOptions(await isSecureRequest(), TRIP_SECONDS));
}
export async function endTrip() {
  (await cookies()).delete(TRIP_COOKIE);
}

/** 谷歌把人送回来的网址，要和在谷歌那边登记的一字不差。按访客正在用的网址算，不用另外设置。 */
export async function googleCallback(): Promise<string> {
  const list = await headers();
  const host = (list.get("x-forwarded-host") ?? list.get("host") ?? "localhost").split(",")[0].trim();
  return `${(await isSecureRequest()) ? "https" : "http"}://${host}${GOOGLE_PATH}/callback`;
}

/** 要在谷歌那边登记的网址。后台填了网站网址就照它写，管理员从哪里打开后台都一样。 */
export async function registeredCallback(): Promise<string> {
  const { address } = await siteInfo();
  return address ? `${address}${GOOGLE_PATH}/callback` : googleCallback();
}
