import "server-only";
import { cookies, headers } from "next/headers";
import { chooseLang } from "../i18n/choose-lang";
import { COOKIE } from "../session";

/**
 * 访客的网络地址，后端用它给没登录的人限次数。没有它，后端会把所有访客当成同一个人（这台网站服务器）。
 * 原样转交就行：哪一段可信由后端判断，见 VisitorAddress.java。
 */
export const getVisitor = async (): Promise<string | undefined> => (await headers()).get("x-forwarded-for")?.slice(-500);

/** 访客正在看的语言。动作里拿不到网址上的语言（getLang 只能在页面里用），发邮件时用这个。 */
export const getVisitorLang = async () => chooseLang((await cookies()).get(COOKIE.lang)?.value, (await headers()).get("accept-language"));
