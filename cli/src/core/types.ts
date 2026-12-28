/** 开放接口返回的样子，说明见网站的 /open/v1/openapi.json。只写用得到的；以后多出来的字段不用管。 */
export type Scope = "read" | "post" | "message" | "upload" | "react" | "notify";
/** 匿名板块里只有 anonymous 和 alias，别的都是空的；帐号注销了也是空的 */
export type User = { id: number | null; username: string | null; name: string | null; avatar: string | null; anonymous?: boolean; alias?: number };
export type Me = { id: number; username: string; name: string | null; avatar: string | null; bio: string | null; token: { name: string; scopes: Scope[]; expiresAt: string | null } };
export type Profile = { id: number; username: string; name: string | null; avatar: string | null; bio: string | null; joinedAt: string | null; following: number; followers: number; followedByMe: boolean; followsMe: boolean; friend: boolean; online: boolean | null };
export type Page<T> = { items: T[]; page: number; size: number; total: number };
export type Board = { id: number; name: string; description: string | null; anonymous: boolean; closesAt: string | null; posts: number; replies: number };
export type PostItem = { id: number; url: string; title: string; excerpt: string; author: User; boardId: number; createdAt: string; lastReplyAt: string | null; likes: number; replies: number; pinned: boolean; featured: boolean; locked: boolean; play: string | null; via: string | null };
export type Reactions = Record<string, number>;
export type Reply = { id: number; author: User; to: User | null; content: string; quote: string | null; createdAt: string; likes: number; liked: boolean; reactions: Reactions; via: string | null; replies?: Reply[] };
export type Post = { id: number; url: string; title: string; content: string; author: User; boardId: number; createdAt: string; likes: number; liked: boolean; reactions: Reactions; following: boolean; pinned: boolean; featured: boolean; locked: boolean; play: string | null; via: string | null; comments: Reply[]; replies: Page<Reply> };
export type ReplyHit = { id: number; url: string; author: User; content: string; createdAt: string; postId: number; postTitle: string };
export type Topic = { name: string; posts: number; replies: number };
export type Friend = { user: User; since: string | null; online: boolean | null };
export type Activity = { user: User; postId: number; postTitle: string; replyId: number | null; excerpt: string; createdAt: string };
export type Message = { id: number; from: number; to: number; content: string; createdAt: string; mine: boolean; via: string | null };
export type Conversation = { user: User; lastMessage: Message | null; unread: number };
/** 新的在前。more：还有更早的，带上最后一条的 id 再要 */
export type Messages = { items: Message[]; more: boolean };
export type NoticeType = "reply" | "mention" | "quote" | "like" | "reaction" | "follow" | "friend" | "followed_post_reply" | "message" | "announcement" | "connection" | "moderation" | "bricks" | "play";
export type Notice = { id: number; type: NoticeType; from: User | null; postId: number | null; postTitle: string | null; replyId: number | null; text: string | null; createdAt: string; read: boolean };
export type StoredFile = { key: string; url: string; name: string; size: number; image: boolean; width: number | null; height: number | null; markdown: string };
export type Upload = { key: string; received: number; pieceSize: number; file: StoredFile | null };
export type Created = { id: number; url: string };

/** 实时送来的一件事，也是收件箱里的一件。id 是送完它以后的位置，不是内容的编号。 */
export type LiveEvent =
  | { id: string; type: "message"; data: { from: User; message: Message } }
  | { id: string; type: "notification"; data: Notice }
  | { id: string; type: "post"; data: PostItem }
  | { id: string; type: "reply"; data: ReplyHit };
