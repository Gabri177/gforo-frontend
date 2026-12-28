/** 一条私信最多这么长，和后端一致。 */
export const MESSAGE_MAX = 500;
/** 一次显示多少条，往上翻再接着加载。 */
export const MESSAGES_PER_PAGE = 50;
/** 对方回复之前发得太多。后端不用错误码，而是单独发来一个通知，所以自己定一个。 */
export const CHAT_LIMITED = -2;
/** 发得太快，或者今天的次数用完了。 */
export const TOO_MANY = 70036;
/** 对方拉黑了我；我拉黑了对方。 */
export const BLOCKED_BY_THEM = 70039;
export const BLOCKED_BY_ME = 70040;
export const MUTED = 70057;
/** 对方只收好友的私信。 */
export const FRIENDS_ONLY = 70190;

export type Message = { id: number; mine: boolean; text: string; time: string; /** 是哪个令牌代发的 */ via?: string | null };
/** chat 是会话编号，两个人还没聊过，或者聊天被删除时是 null。more：前面还有更早的。 */
export type ChatUpdate = { chat: number | null; messages: Message[]; more: boolean };
