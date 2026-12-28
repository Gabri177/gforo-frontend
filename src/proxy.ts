import { NextResponse, type NextRequest } from "next/server";
import { refreshAccessToken, WS_BASE } from "./lib/api/backend";
import { chooseLang } from "./lib/i18n/choose-lang";
import { LANGS } from "./lib/i18n/dictionaries";
import { COOKIE, secondsLeft, sessionCookieOptions } from "./lib/session";

const REFRESH_BEFORE_SECONDS = 60;
const YEAR = 60 * 60 * 24 * 365;

const pickLang = (request: NextRequest) => chooseLang(request.cookies.get(COOKIE.lang)?.value, request.headers.get("accept-language"));

/** 给命令行工具和自动程序用的实时连接，直接接到后端的 WebSocket 上，令牌由后端认。 */
const STREAM = "/open/v1/stream";

/**
 * 做两件事：
 * 1. 网址里不带语言，内部改写到 /zh 或 /en，同一个帖子只有一个网址。
 * 2. 渲染前把快过期的登录状态续上（服务端组件里不能写 cookie）。
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === STREAM) {
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return NextResponse.json({ error: { code: "upgrade_required", message: "Open a WebSocket here" } }, { status: 426, headers: { Upgrade: "websocket" } });
    return NextResponse.rewrite(new URL(STREAM + search, WS_BASE.replace(/^ws/, "http")));
  }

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
  // file：上传和下载文件，见 app/file；open/v1：开放接口，见 app/open，只有实时连接在这里转交；mcp、oauth、.well-known：命令行和 agent 来连、来登录
  matcher: ["/((?!_next/|file(?:/|$)|mcp$|oauth/|\\.well-known/|open/v1/(?!stream$)|.*\\.[a-zA-Z0-9]+$).*)"],
};
