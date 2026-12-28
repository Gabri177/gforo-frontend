import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { ApiError, callBackend } from "@/lib/api/backend";
import { getSession, locateReply } from "@/lib/api/queries";

const number = (value: string | null) => (value && /^[1-9]\d{0,15}$/.test(value) ? Number(value) : null);

/** 点开一条通知：标为已读，再跳到那条回复所在的楼层，或者相关的页面。页面里点的只要一个地址，自己流过去。 */
export async function GET(request: NextRequest) {
  const href = await open(request);
  if (request.headers.get("accept") === "application/json") return Response.json(href);
  redirect(href);
}

async function open(request: NextRequest): Promise<string> {
  const [id, comment, post] = ["id", "comment", "post"].map((key) => number(request.nextUrl.searchParams.get(key)));
  if (id) {
    // 标不上也要能看内容
    await callBackend(`/notification/${id}`, { method: "PUT", session: await getSession() }).catch((error) => { if (!(error instanceof ApiError)) throw error; });
  }
  const to = request.nextUrl.searchParams.get("to") ?? "";
  if (["bricks", "titles", "capsules", "town", "friends"].includes(to)) return `/${to}`;
  if (to === "connect" || /^connect-[1-9]\d{0,15}$/.test(to)) return to.replace("connect-", "/connect?show=").replace(/^connect$/, "/connect");
  if (/^title-[1-9]\d{0,15}$/.test(to)) return to.replace("title-", "/titles?new=");
  if (/^user-[1-9]\d{0,15}$/.test(to)) return to.replace("user-", "/user/");
  if (/^board-[1-9]\d{0,15}$/.test(to)) return to.replace("board-", "/board/");
  if (!post) return "/notifications";
  if (request.nextUrl.searchParams.has("latest")) return `/post/${post}?floor=999999999`;
  return comment ? await locateReply(comment, post) : `/post/${post}`;
}
