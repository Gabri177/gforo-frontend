import type { UnreadCounts } from "@/components/shell/unread";
import { ApiError } from "@/lib/api/backend";
import { getMyBricks } from "@/lib/api/bricks";
import { getChats } from "@/lib/api/chat";
import { getSession, getUnreadNotices } from "@/lib/api/queries";

/** 浏览器定时来问有没有未读的通知和私信，顺便看看有多少砖。没登录时是 null，浏览器就不再问了。 */
export async function GET() {
  if (!(await getSession())) return Response.json(null);
  try {
    const [notices, chats, { balance, checkedIn }] = await Promise.all([getUnreadNotices(), getChats(), getMyBricks()]);
    return Response.json({ notices, chats: chats.filter((chat) => chat.hasUnread).length, latest: chats[0]?.lastActiveTime ?? null, bricks: { balance, checkedIn } } satisfies UnreadCounts);
  } catch (error) {
    if (error instanceof ApiError) return Response.json(null);
    throw error;
  }
}
