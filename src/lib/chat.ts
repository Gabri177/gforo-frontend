/** 一条私信最多这么长，和后端一致。 */
export const MESSAGE_MAX = 500;
/** 一次显示多少条，往上翻再接着加载。 */
export const MESSAGES_PER_PAGE = 50;
/** 对方回复之前发得太多。后端不用错误码，而是单独发来一个通知，所以自己定一个。 */
export const CHAT_LIMITED = -2;
/** 一分钟里发得太多，等一会儿就能再发。 */
export const CHAT_TOO_FAST = -3;
/** 对方拉黑了我；我拉黑了对方。 */
export const BLOCKED_BY_THEM = 70039;
export const BLOCKED_BY_ME = 70040;

export type Message = { id: number; mine: boolean; text: string; time: string };
/** chat 是会话编号，两个人还没聊过，或者聊天被删除时是 null。more：前面还有更早的。 */
export type ChatUpdate = { chat: number | null; messages: Message[]; more: boolean };
