import "server-only";
import { cache } from "react";
import { BLOCKED_BY_THEM, MESSAGES_PER_PAGE, TOO_MANY, type ChatUpdate, type Message } from "../chat";
import type { Session } from "../session";
import { API_BASE, ApiError, callBackend, CODE } from "./backend";
import { getSession } from "./queries";
import type { Author, Chat } from "./types";

/** 后端收发私信用的是另一个端口，只有本站服务器去连，浏览器不会直接访问。 */
const WS_BASE = (process.env.GFORO_WS_BASE ?? `ws://${URL.canParse(API_BASE) ? new URL(API_BASE).hostname : "localhost"}:8081`).replace(/\/+$/, "");

const loadChats = (session: Session | null) => callBackend<Chat[] | null>("/chat/sessions", { session });
const newestFirst = (a: Chat, b: Chat) => Date.parse(b.lastActiveTime) - Date.parse(a.lastActiveTime);

/** 我的全部聊天，最近聊过的在前。只打开过、一句话都没说的不算。 */
export const getChats = cache(async (): Promise<Chat[]> => ((await loadChats(await getSession())) ?? []).filter((chat) => chat.lastMessage !== null).sort(newestFirst));

export const searchChats = async (keyword: string): Promise<Chat[]> =>
  (await callBackend<Chat[] | null>(`/chat/search?${new URLSearchParams({ keyword, limit: "20" })}`, { session: await getSession() })) ?? [];

export const searchPeople = async (keyword: string): Promise<Author[]> =>
  (await callBackend<Author[] | null>(`/chat/users?${new URLSearchParams({ keyword, limit: "20" })}`, { session: await getSession() })) ?? [];

const findChat = async (session: Session | null, person: number) => (await loadChats(session))?.find((chat) => chat.otherUserId === person)?.sessionId ?? null;

type BackendMessage = { messageId: number; content: string; isMe: boolean; createTime: string };

/** 读取一段聊天的全部消息，后端会同时把它们标为已读。聊天不存在时是 null。 */
async function loadMessages(session: Session | null, chat: number): Promise<Message[] | null> {
  try {
    const messages = await callBackend<BackendMessage[]>(`/chat/session/${chat}`, { session });
    return messages.map(({ messageId, content, isMe, createTime }) => ({ id: messageId, mine: isMe, text: content, time: createTime }));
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
  const all = id === null ? null : await loadMessages(session, id);
  if (!all) return { chat: null, messages: [], more: false };
  if (after !== undefined) return { chat: id, messages: all.filter((message) => message.id > after), more: false };
  const earlier = before === undefined ? all : all.filter((message) => message.id < before);
  return { chat: id, messages: earlier.slice(-MESSAGES_PER_PAGE), more: earlier.length > MESSAGES_PER_PAGE };
}

type Outcome = "sent" | "limited" | ApiError;
const UNDELIVERED = new ApiError(CODE.unreachable, "Message not delivered");
/** 后端没有收下，是因为什么 */
function refusal(type: string, content: unknown): Outcome | undefined {
  if (type === "CHAT_LIMIT") return "limited";
  if (type === "CHAT_BLOCKED") return new ApiError(BLOCKED_BY_THEM, "Blocked");
  if (type === "CHAT_TOO_FAST") return new ApiError(TOO_MANY, "Too many messages", 0, JSON.parse(String(content)));
}

/** 后端只能通过 WebSocket 收私信。发完再发一个心跳，收到心跳的回答就说明前面那条处理过了。 */
function deliver({ access, device }: Session, to: number, content: string): Promise<Outcome> {
  return new Promise((resolve) => {
    const socket = new WebSocket(`${WS_BASE}/${encodeURIComponent(device)}?token=${encodeURIComponent(access)}`);
    let refused: Outcome | undefined;
    const finish = (outcome: Outcome) => {
      clearTimeout(timer);
      resolve(outcome);
      socket.close();
    };
    const timer = setTimeout(() => finish(UNDELIVERED), 8000);
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "chat", content: JSON.stringify({ receiverId: to, content }) }));
      socket.send(JSON.stringify({ type: "ping", content: "" }));
    };
    socket.onmessage = ({ data }) => {
      const { type, content } = JSON.parse(String(data)) as { type: string; content: unknown };
      refused ??= refusal(type, content);
      if (type === "pong") finish(refused ?? "sent");
    };
    socket.onerror = socket.onclose = () => finish(UNDELIVERED);
  });
}

/** 发一条私信，返回 after 之后的新消息。第一次聊时顺便建好会话。 */
export async function postMessage(session: Session, { to, chat, after, content }: { to: number; chat: number | null; after: number; content: string }): Promise<ChatUpdate | "limited"> {
  await callBackend<null>(`/chat/init/${to}`, { method: "POST", session });
  const outcome = await deliver(session, to, content);
  if (outcome === "limited") return outcome;
  if (outcome !== "sent") throw outcome;

  // 后端过一小会儿才写进数据库，等到能查到为止，才算真的发出去了
  let id = chat;
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, attempt ? 250 : 60));
    let all = id === null ? null : await loadMessages(session, id);
    // 对方刚删掉了聊天，上面会建一个新的会话
    if (!all && (id = await findChat(session, to)) !== null) all = await loadMessages(session, id);
    const messages = (all ?? []).filter((message) => message.id > after);
    if (messages.some((message) => message.mine && message.text === content)) return { chat: id, messages, more: false };
  }
  throw new ApiError(CODE.unreachable, "Message not stored");
}
