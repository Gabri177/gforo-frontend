import type { Live } from "./live.ts";
import type { Outbox } from "./outbox.ts";
import type { Problem } from "./problem.ts";
import type { Activity, Board, Conversation, Friend, Me, Messages, Notice, Page, Post, PostItem, Profile, ReplyHit, StoredFile, Topic, User } from "./types.ts";

/** 每个会等的方法都能取消：传 signal，取消后抛 Problem("cancelled")。 */
export type Wait = { signal?: AbortSignal };
/** page 从 1 开始；size 不写是 20，最多 50 */
export type Paging = Wait & { page?: number; size?: number };
export type FeedSort = "latest" | "active" | "liked" | "following" | "friends";
export type SearchType = "posts" | "replies" | "people";

/** 网页上等人点一下的那张“票”：给人看网址和码。 */
export type Ticket = {
  /** 给人核对的码，像 WXYZ-1234 */
  code: string;
  /** 打开这个，再输入码 */
  url: string;
  /** 码已经填好的网址，自动打开浏览器用它 */
  link: string;
  /** 什么时候过期（毫秒） */
  until: number;
};

export type ApproveOptions = Wait & {
  /** 拿到票时叫一次。过期了会自动换一张，再叫一次 */
  onTicket: (ticket: Ticket) => void;
  /** 要能做哪些事，不写就是全部 */
  scope?: string;
};

/** 登录现在怎么样。变了会从 client.on("login") 送来。 */
export type Login =
  /** 从来没连过，或者自己断开了 */
  | { is: "none" }
  | { is: "in"; name: string; /** 到这个时候要本人再点一次，后端没说就是 null */ approveBy: string | null }
  /** 要本人到网页上再点一次，why.info.reason 是为什么 */
  | { is: "approval"; name: string | null; why: Problem };

export type ClientOptions = {
  /** 哪个论坛，像 https://forum.example。不写用这台电脑上次连的 */
  site?: string;
  /**
   * 正做着事，发现要本人再点一次时叫它：把票给人看（里面叫 client.approve），连好就 resolve，刚才那件事会自己接着做完；
   * 不想点就 reject，刚才那件事抛 Problem("approval_needed")。同时有几件事在等，也只叫一次。不传就直接抛。
   */
  onApproval?: (why: Problem, client: Client) => Promise<unknown>;
  /** 太快了，要等几秒再自己接着来 */
  onWait?: (seconds: number) => void;
};

export type UploadOptions = Wait & { onProgress?: (sent: number, total: number) => void };

/**
 * 和论坛之间的一切。一个字都不打印，出错都是 Problem。
 * 命令、全屏界面，以后别的界面，都只用它，不自己发请求，也不碰令牌。
 */
export interface Client {
  readonly site: string;
  readonly login: Login;
  on(name: "login", listener: (login: Login) => void): () => void;

  // —— 登录
  /** 请本人在网页上点一下，点完 resolve。换了一个人来点，抛 other_person（已经连上，但刚才的事不要接着做） */
  approve(options: ApproveOptions): Promise<Me>;
  /** 断开并忘掉这台电脑上的登录。连不上论坛也会忘掉，那时返回 false */
  forget(options?: Wait): Promise<boolean>;
  /** 我是谁。结果会记住，fresh 才重新问 */
  me(options?: Wait & { fresh?: boolean }): Promise<Me>;

  // —— 实时的，和没发出去的
  readonly live: Live;
  readonly outbox: Outbox;

  // —— 看
  boards(options?: Wait): Promise<Board[]>;
  feed(options?: Paging & { sort?: FeedSort; board?: number }): Promise<Page<PostItem>>;
  post(id: number, options?: Paging & { newestFirst?: boolean; onlyAuthor?: boolean }): Promise<Post>;
  search(q: string, type: "posts", options?: Paging): Promise<Page<PostItem>>;
  search(q: string, type: "replies", options?: Paging): Promise<Page<ReplyHit>>;
  search(q: string, type: "people", options?: Paging): Promise<Page<User>>;
  topics(options?: Wait & { q?: string; following?: boolean }): Promise<Topic[]>;
  topicPosts(name: string, options?: Paging): Promise<Page<PostItem>>;
  person(id: number, options?: Wait): Promise<Profile>;
  friends(options?: Paging & { q?: string }): Promise<Page<Friend>>;
  /** 关注了我、我还没关注的人，关注回去就是好友 */
  waiting(options?: Paging): Promise<Page<Friend>>;
  activity(options?: Paging): Promise<Activity[]>;
  /** 私信列表，最近说过话的在前 */
  conversations(options?: Paging): Promise<Page<Conversation>>;
  /** 和一个人的聊天，新的在前。往回翻：before 写手上最早那条的编号 */
  history(userId: number, options?: Wait & { before?: number; size?: number }): Promise<Messages>;
  notices(options?: Paging & { unread?: boolean }): Promise<Page<Notice>>;

  // —— 做。都能放心重复
  like(what: { post: number } | { reply: number }, on?: boolean, options?: Wait): Promise<void>;
  react(what: { post: number } | { reply: number }, kind: string | null, options?: Wait): Promise<void>;
  follow(what: { user: number } | { post: number } | { board: number } | { topic: string }, on?: boolean, options?: Wait): Promise<void>;
  /** 这个人发来的都标成读过。只在真的给人看了以后叫 */
  readConversation(userId: number, options?: Wait): Promise<void>;
  /** 不写 id 就是全部 */
  readNotice(id?: number, options?: Wait): Promise<void>;
  /** 上传一个文件，返回能贴进正文的写法。发帖、回复要带文件时直接写在 outbox.send 里，不用自己传 */
  upload(path: string, options?: UploadOptions): Promise<StoredFile>;

  /** 取一张图来看。只能是这个论坛的网址（/ 开头的也行），不会跟着转去别的网站，超过 most 字节就停下，抛 file_too_large */
  picture(url: string, options: Wait & { most: number }): Promise<Uint8Array>;

  /** 这个论坛、这个人自己的文件夹（只有本人能读），界面可以在里面存自己的东西。断开连接（forget）时整个删掉。没连上时抛 not_connected */
  readonly folder: string;

  /** 走之前叫一下：停下实时连接，把书签存好。最多等一两秒 */
  close(): Promise<void>;
}
