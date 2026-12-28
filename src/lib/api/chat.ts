import "server-only";
import { cache } from "react";
import { BLOCKED_BY_THEM, FRIENDS_ONLY, MESSAGES_PER_PAGE, MUTED, TOO_MANY, type ChatUpdate, type Message } from "../chat";
import type { Session } from "../session";
import { ApiError, callBackend, CODE, WS_BASE } from "./backend";
import { getSession } from "./queries";
import type { Author, Chat } from "./types";

const loadChats = (session: Session | null) => callBackend<Chat[] | null>("/chat/sessions", { session });
const newestFirst = (a: Chat, b: Chat) => Date.parse(b.lastActiveTime) - Date.parse(a.lastActiveTime);

/** 我的全部聊天，最近聊过的在前。只打开过、一句话都没说的不算。 */
export const getChats = cache(async (): Promise<Chat[]> => ((await loadChats(await getSession())) ?? []).filter((chat) => chat.lastMessage !== null).sort(newestFirst));

export const searchChats = async (keyword: string): Promise<Chat[]> =>
  (await callBackend<Chat[] | null>(`/chat/search?${new URLSearchParams({ keyword, limit: "20" })}`, { session: await getSession() })) ?? [];

export const searchPeople = async (keyword: string): Promise<Author[]> =>
  (await callBackend<Author[] | null>(`/chat/users?${new URLSearchParams({ keyword, limit: "20" })}`, { session: await getSession() })) ?? [];

const findChat = async (session: Session | null, person: number) => (await loadChats(session))?.find((chat) => chat.otherUserId === person)?.sessionId ?? null;

type BackendMessage = { messageId: number; content: string; isMe: boolean; createTime: string; via: string | null };

/** 后端一次最多给这么多条 */
const MOST = 200;

/** 读一段聊天里的一页，后端会同时把这段聊天标为已读。聊天不存在时是 null。 */
async function loadMessages(session: Session | null, chat: number, { after, before, limit }: { after?: number; before?: number; limit: number }): Promise<Message[] | null> {
  try {
    const messages = await callBackend<BackendMessage[]>(`/chat/session/${chat}?${new URLSearchParams({ limit: String(limit), ...(after !== undefined && { after: String(after) }), ...(before !== undefined && { before: String(before) }) })}`, { session });
    return messages.map(({ messageId, content, isMe, createTime, via }) => ({ id: messageId, mine: isMe, text: content, time: createTime, via }));
  } catch (error) {
    if (error instanceof ApiError && error.code === CODE.noPermission) return null;
    throw error;
  }
}

type Range = { chat: number | null; after?: number; before?: number };

/** after：这条之后的新消息；before：这条之前的一页；都不给就是最近的一页。 */
export async function getMessages(person: number, { chat, after, before }: Range): Promise<ChatUpdate> {
  const session = await getSession();
  const id = chat ?? (await findChat(session, person));
  const fresh = after !== undefined;
  // 多要一条，就知道前面还有没有
  const page = id === null ? null : await loadMessages(session, id, fresh ? { after, limit: MOST } : { before, limit: MESSAGES_PER_PAGE + 1 });
  if (!page) return { chat: null, messages: [], more: false };
  return fresh ? { chat: id, messages: page, more: false } : { chat: id, messages: page.slice(-MESSAGES_PER_PAGE), more: page.length > MESSAGES_PER_PAGE };
}

const undelivered = () => new ApiError(CODE.unreachable, "Message not delivered");
/** 后端没有收下，是因为什么 */
function refusal(type: string, content: unknown): "limited" | ApiError | undefined {
  if (type === "CHAT_LIMIT") return "limited";
  if (type === "CHAT_BLOCKED") return new ApiError(BLOCKED_BY_THEM, "Blocked");
  if (type === "CHAT_FRIENDS_ONLY") return new ApiError(FRIENDS_ONLY, "Friends only");
  if (type === "CHAT_MUTED") return new ApiError(MUTED, "Muted", 0, JSON.parse(String(content)));
  if (type === "CHAT_TOO_FAST") return new ApiError(TOO_MANY, "Too many messages", 0, JSON.parse(String(content)));
}

/** 后端只能通过 WebSocket 收私信。存进数据库以后才会回执，带着我们编的号，返回这条在哪个聊天里。 */
function deliver({ access, device }: Session, to: number, content: string): Promise<number | "limited"> {
  return new Promise((resolve, reject) => {
    const ref = crypto.randomUUID();
    const socket = new WebSocket(`${WS_BASE}/${encodeURIComponent(device)}?token=${encodeURIComponent(access)}`);
    const finish = (outcome: number | "limited" | ApiError) => {
      clearTimeout(timer);
      if (outcome instanceof ApiError) reject(outcome);
      else resolve(outcome);
      socket.close();
    };
    const timer = setTimeout(() => finish(undelivered()), 8000);
    socket.onopen = () => socket.send(JSON.stringify({ type: "chat", content: JSON.stringify({ receiverId: to, content, ref }) }));
    socket.onmessage = ({ data }) => {
      const { type, content } = JSON.parse(String(data)) as { type: string; content: unknown };
      if (type === "CHAT_SENT") {
        const receipt = JSON.parse(String(content)) as { ref: string; sessionId: number };
        if (receipt.ref === ref) finish(receipt.sessionId);
        return;
      }
      if (type === "CHAT_FAILED") return content === ref ? finish(undelivered()) : undefined;
      const refused = refusal(type, content);
      if (refused) finish(refused);
    };
    socket.onerror = socket.onclose = () => finish(undelivered());
  });
}

/** 发一条私信，返回 after 之后的新消息。第一次聊时顺便建好会话。 */
export async function postMessage(session: Session, { to, after, content }: { to: number; after: number; content: string }): Promise<ChatUpdate | "limited"> {
  await callBackend<null>(`/chat/init/${to}`, { method: "POST", session });
  const chat = await deliver(session, to, content);
  if (chat === "limited") return chat;
  // 已经存好了。这时查不出来也不能说没发出去，不然会再发一遍；页面过几秒会自己再查
  const messages = await loadMessages(session, chat, { after, limit: MOST }).catch(() => null);
  return { chat, messages: messages ?? [], more: false };
}
