import { NextResponse, type NextRequest } from "next/server";
import { refreshAccessToken } from "./lib/api/backend";
import { DEFAULT_LANG, isLang, LANGS, type Lang } from "./lib/i18n/dictionaries";
import { COOKIE, secondsLeft, sessionCookieOptions } from "./lib/session";

const REFRESH_BEFORE_SECONDS = 60;
const YEAR = 60 * 60 * 24 * 365;

function pickLang(request: NextRequest): Lang {
  const saved = request.cookies.get(COOKIE.lang)?.value;
  if (isLang(saved)) return saved;
  const preferred = (request.headers.get("accept-language") ?? "")
    .split(",")
    .map((part) => part.trim().slice(0, 2).toLowerCase())
    .find(isLang);
  return preferred ?? DEFAULT_LANG;
}

/**
 * 做两件事：
 * 1. 网址里不带语言，内部改写到 /zh 或 /en，同一个帖子只有一个网址。
 * 2. 渲染前把快过期的登录状态续上（服务端组件里不能写 cookie）。
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 复制时少了一截的网址（比如结尾是 %E4%A）没法解码，直接回首页，不然会是一张空白的错误页
  try {
    decodeURIComponent(pathname);
  } catch {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const prefix = LANGS.find((lang) => pathname === `/${lang}` || pathname.startsWith(`/${lang}/`));
  if (prefix) {
    const response = NextResponse.redirect(new URL((pathname.slice(3) || "/") + search, request.url));
    response.cookies.set(COOKIE.lang, prefix, { path: "/", maxAge: YEAR, sameSite: "lax" });
    return response;
  }

  const secure = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const access = request.cookies.get(COOKIE.access)?.value;
  const refresh = request.cookies.get(COOKIE.refresh)?.value;
  const device = request.cookies.get(COOKIE.device)?.value;
  let renewed: string | undefined;
  let signedOut = false;

  if (refresh && device && (!access || secondsLeft(access) < REFRESH_BEFORE_SECONDS)) {
    const result = await refreshAccessToken(refresh, device);
    if (result.status === "ok") {
      renewed = result.access;
      request.cookies.set(COOKIE.access, renewed);
    } else if (result.status === "rejected") {
      signedOut = true;
      request.cookies.delete(COOKIE.access);
      request.cookies.delete(COOKIE.refresh);
    }
  }

  const target = new URL(`/${pickLang(request)}${pathname === "/" ? "" : pathname}${search}`, request.url);
  const response = NextResponse.rewrite(target, { request: { headers: request.headers } });
  if (renewed) response.cookies.set(COOKIE.access, renewed, sessionCookieOptions(secure, secondsLeft(renewed)));
  // 提交操作时先留着 cookie，理由见 runAsUser
  if (signedOut && !request.headers.has("next-action")) {
    response.cookies.delete(COOKIE.access);
    response.cookies.delete(COOKIE.refresh);
  }
  return response;
}

export const config = {
  // file：上传和下载文件，见 app/file
  matcher: ["/((?!_next/|file(?:/|$)|.*\\.[a-zA-Z0-9]+$).*)"],
};
