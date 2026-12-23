import "server-only";
import { headers } from "next/headers";

/**
 * 访客的网络地址，后端用它给没登录的人限次数。没有它，后端会把所有访客当成同一个人（这台网站服务器）。
 * 原样转交就行：哪一段可信由后端判断，见 VisitorAddress.java。
 */
export const getVisitor = async (): Promise<string | undefined> => (await headers()).get("x-forwarded-for")?.slice(-500);
