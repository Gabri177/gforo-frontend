import type { InboxPeek } from "@/components/inbox/peek-list";
import { TITLE_GRANTED } from "@/components/inbox/notice-row";
import { ApiError } from "@/lib/api/backend";
import { getChats } from "@/lib/api/chat";
import { getNotices, getSession } from "@/lib/api/queries";
import { getMyTitles } from "@/lib/api/titles";

/** 小窗里最多放几条，再多就去整页看。 */
const SHOWN = 8;

/** 点铃铛弹出的小窗里的内容：最近的几条通知和私信。没登录时是 null。 */
export async function GET() {
  if (!(await getSession())) return Response.json(null);
  try {
    const [{ notificationList: notices }, chats] = await Promise.all([getNotices(1, false, SHOWN), getChats()]);
    const titles = notices.some(({ title }) => title === TITLE_GRANTED) ? await getMyTitles() : [];
    return Response.json({ notices, titles, chats: chats.slice(0, SHOWN) } satisfies InboxPeek);
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ error: error.code }, { status: 502 });
    throw error;
  }
}
