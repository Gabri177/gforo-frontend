import type { Dictionary } from "../i18n/dictionaries";
import { aliasName } from "../alias";

export type Author = {
  id: number;
  username: string;
  nickname: string | null;
  headerUrl: string | null;
  expPoints: number | null;
  /** 匿名板块里是代号（见 lib/alias），-1 是没有代号的人。这时编号、名字这些都是 null */
  alias?: number | null;
  /** 匿名写的这条是不是我自己的 */
  mine?: boolean | null;
};

/** 是匿名的，只有代号。 */
export const isMasked = (user: Author | null) => user?.alias != null;

/** 帖子的玩法，和后端的 PlayKindEnum 一致。data 是什么样由每种玩法自己定，见 components/play。 */
export type PlayKind = "BOUNTY" | "DEBATE" | "PROPHECY" | "RELAY" | "CHALLENGE";
export type Play = { kind: PlayKind; data: unknown };

/** 聊天列表里的一项。对方注销后，名字和头像是 null。 */
export type Chat = {
  sessionId: number;
  otherUserId: number;
  otherUsername: string | null;
  otherNickname: string | null;
  otherAvatar: string | null;
  lastMessage: string | null;
  /** 只在搜索结果里有 */
  matchedMessage: string | null;
  lastActiveTime: string;
  hasUnread: boolean;
};

export type PostSummary = {
  discussPosts: {
    id: number;
    title: string;
    content: string;
    type: number | null;
    createTime: string;
    boardId: number;
    /** 最近一次回复的时间，没人回复时等于发帖时间 */
    lastReplyTime?: string | null;
    /** 锁上了，不能再回复 */
    locked?: boolean | null;
    /** 时间胶囊是什么时候写的，普通帖子没有 */
    writtenTime?: string | null;
    /** 是哪个令牌代发的。自己发的是 null，匿名板块里只有空字 */
    via?: string | null;
  };
  user: Author | null;
  likeCount: number;
  commentCount: number;
  /** 最近是谁回复的，没人回复时是 null */
  lastReplyUser?: Author | null;
  /** 帖子里有投票 */
  poll?: boolean;
  play?: Play | null;
};

/** 帖子里的投票。没投、也没结束时，votes 是 null：先自己选，再看别人的。 */
export type PollOption = { id: number; text: string; votes: number | null; mine: boolean };
export type Poll = { multiple: boolean; /** null 是一直能投 */ deadline: string | null; closed: boolean; voted: boolean; /** 几个人投了 */ voters: number; options: PollOption[] };

/** 刚发出来的帖子，只有是谁、在哪个板块。userId 为 0 表示作者已注销。 */
export type NewPost = { id: number; boardId: number; userId: number; name: string; avatar: string | null };

export type PostPage = { currentPage: number; limit: number; totalRows: number; discussPosts: PostSummary[] };

export type Board = {
  id: number;
  name: string;
  description: string | null;
  iconUrl: string | null;
  postCount: number;
  commentCount: number;
  latestPost: PostSummary | null;
  /** 属于哪个大分类，没分是 0 或 null */
  categoryId?: number | null;
  /** 不显示是谁写的 */
  anonymous?: boolean | null;
  /** 快闪板块到这时候自动封存，平常的板块是空的 */
  closeTime?: string | null;
};
export type Category = { id: number; name: string };

/** 板块管理页用的，包括已隐藏的板块。 */
export type ManagedBoard = Pick<Board, "id" | "name" | "description" | "iconUrl"> & { visible: boolean; categoryId: number; anonymous: boolean; closeTime: string | null };

export type Announcement = { id: number; imageUrl: string | null; title: string | null; description: string | null; targetUrl: string | null; /** 点公告直接打开第一个帖子 */ openPost: boolean; posts: PostSummary[]; /** 有几个帖子已经看不到了 */ missingPosts: number };

export type Statistics = { totalUsers: number; activeUsers: number; totalPosts: number; totalComments: number; newPostsToday: number; newCommentsToday: number };
export type DayStats = { date: string; activeUsers: number; postCount: number; commentCount: number };
export type MonthStats = { month: string; registeredUsers: number; activeUsers: number };

type Reported = { id: number; content: string | null };
/** 一条举报。内容已经删掉时，post 和 comment 都是 null。 */
export type ReportItem = {
  id: number; reporterInfo: Author | null; reason: string; status: number; handleNote: string | null; createTime: string;
  entityType: number;
  post: (Reported & { title: string }) | null;
  comment: (Reported & { postId: number }) | null;
  /** 被举报的私信原文 */
  message?: string | null;
  /** 写了这条内容的人 */
  author: Author | null;
};

/** 管理员看到的用户。status：1 正常，2 停用，0 已注销。 */
export type ManagedUser = {
  id: number; username: string; nickname: string | null; email: string; headerUrl: string | null; status: number; createTime: string;
  postCount: number | null; commentCount: number | null; accessControl: { roles: string[] | null; boardIds: number[] | null } | null;
  /** 正在禁言才有 */
  mute?: Mute | null;
};
/** 禁言到什么时候，为什么。没写原因时是空的。 */
export type Mute = { until: string; reason: string };

/** 和后端的 AdminActionEnum 一一对应。 */
export type AdminAction =
  | "CANVAS_WIPE" | "POST_DELETE" | "POST_RESTORE" | "POST_TYPE" | "POST_LOCK" | "POST_UNLOCK" | "COMMENT_DELETE" | "COMMENT_RESTORE" | "PASSAGE_DELETE" | "FILE_DELETE" | "REPORT_HANDLE"
  | "USER_MUTE" | "USER_UNMUTE" | "USER_DISABLE" | "USER_ACTIVATE" | "USER_CLOSE" | "USER_PASSWORD" | "USER_LOGOUT" | "USER_ROLE" | "BRICK_GRANT" | "TITLE_GRANT" | "TITLE_REVOKE"
  | "ROLE_ADD" | "ROLE_UPDATE" | "ROLE_DELETE" | "BOARD_ADD" | "BOARD_UPDATE" | "BOARD_CATEGORY" | "PROPOSAL_REJECT" | "PROPOSAL_GOAL"
  | "ANNOUNCEMENT_ADD" | "ANNOUNCEMENT_UPDATE" | "ANNOUNCEMENT_DELETE" | "ANNOUNCEMENT_ORDER" | "TITLE_ADD" | "TITLE_UPDATE" | "TITLE_DELETE"
  | "BROADCAST_SEND" | "BROADCAST_UPDATE" | "BROADCAST_DELETE" | "COMMUNITY_SAVE" | "MAIL_SAVE" | "GOOGLE_SAVE" | "UPLOAD_SAVE" | "COMPRESS_SAVE" | "MEDIA_RETRY" | "MEDIA_OLDER_START" | "MEDIA_OLDER_STOP" | "CONNECT_SAVE" | "SITE_SAVE" | "AI_SAVE" | "AUTHOR_REVEAL";
/** 一条操作记录。detail 是 JSON，每种操作写的东西不一样。 */
export type LogEntry = { id: number; actor: Author | null; action: AdminAction; targetType: "POST" | "COMMENT" | "USER" | "MESSAGE" | "BOARD" | null; targetId: number | null; targetName: string | null; detail: string | null; createTime: string };
/** 被管理员删掉的帖子或回复。blockedBy：现在为什么恢复不了。 */
export type DeletedItem = { id: number; title: string | null; content: string; postId: number; boardId: number | null; createTime: string; deleteTime: string; author: Author | null; deletedBy: Author | null; blockedBy: "POST" | "FLOOR" | "RANK" | null };
/** 一种身份。level 越小权力越大；buildin 是 1 的是自带的，只能改能做什么。 */
export type Role = { id: number; name: string; description: string | null; level: number; buildin: number | null; people: number; permissions: Permission[] };
export type Permission = { id: number; code: string; level: number };

export type Broadcast = { id: number; title: string; content: string; createTime: string };

export type Reply = {
  id: number;
  content: string;
  createTime: string;
  likeCount: number;
  isLike: boolean;
  author: Author | null;
  targetUserInfo: Author | null;
  /** 段评引的是主楼或这一层里的哪一句 */
  quote?: string | null;
  /** 正文里 @ 到的人 */
  mentions?: Author[] | null;
  /** 是哪个令牌代发的，见 PostSummary */
  via?: string | null;
};

export type Floor = {
  id: number;
  title: string | null;
  content: string;
  createTime: string;
  likeCount: number;
  isLike: boolean;
  author: Author | null;
  authorTitle: { id: number; titleName: string; titleDesc: string | null; /** exp 是等级，别的是管理员发的 */ conditionType: string; iconUrl: string | null; effect: string | null } | null;
  replies: Reply[] | null;
  type: number | null;
  boardId: number | null;
  mentions?: Author[] | null;
  /** 下面两个只有主楼有：我收藏了没有，和帖子里的投票 */
  favorite?: boolean;
  poll?: Poll | null;
  /** 锁上了，不能再回复。也只有主楼有 */
  locked?: boolean | null;
  /** 收藏了，但只想知道楼主的更新 */
  onlyAuthor?: boolean;
  play?: Play | null;
  /** 时间胶囊是什么时候写的 */
  writtenTime?: string | null;
  /** 在第几层。只看楼主时，层数是跳着的 */
  number?: number | null;
  /** 是哪个令牌代发的，见 PostSummary */
  via?: string | null;
  /** 盖好那时正好是第 100、666、1000 层，见 extras/floor-egg */
  egg?: number | null;
};

export type Thread = { originalPost: Floor; replies: Floor[]; currentPage: number; limit: number; totalRows: number };

export type CurrentUser = {
  id: number;
  username: string;
  nickname: string | null;
  headerUrl: string | null;
  permissions: string[];
  boardIds: number[];
  mute: Mute | null;
};

/** 0 回复了我的回复，1 回复了我的帖子，2 点赞，3 关注，4 私信，5 系统公告，6 管理员操作，7 和砖有关，8 有人 @ 我，9 收藏的帖子有新回复（content 是几条） */
export type Notice = {
  id: number;
  title: string | null;
  content: string | null;
  createTime: string;
  type: number;
  author: Author | null;
  isRead: boolean;
  /** 点赞时：1 是帖子，2 是回复 */
  entityType: number | null;
  post: { id: number; title: string } | null;
  comment: { id: number; content: string; postId: number } | null;
};
export type NoticePage = { totalRows: number; notificationList: Notice[] };

export type Profile = Pick<Author, "id" | "username" | "nickname" | "headerUrl"> & {
  bio: string | null;
  /** 看别人的资料时，后端已经打了星号 */
  email: string | null;
  createdAt: string | null;
  postCount: number | null;
  commentCount: number | null;
  getLikeCount: number | null;
  expPoints: number | null;
  title: Floor["authorTitle"];
  /** 下面两样只有看自己的资料时才有 */
  hasPassword: boolean | null;
  googleEmail: string | null;
};

/** 我和这个人的关系，以及对方关注了几个人、有几个人关注。 */
export type FollowState = { following: boolean; blocked: boolean; followingCount: number; followerCount: number; /** 对方也关注了我。两边都关注就是好友 */ followsMe: boolean; /** 对方只收好友的私信，我现在写不了 */ friendsOnly: boolean; /** 在不在线，不该知道时是 null */ online: boolean | null };
export type People = { users: Author[]; totalRows: number };

/** 搜到的一条回复。 */
export type ReplyHit = { id: number; content: string; createTime: string; author: Author | null; postId: number; postTitle: string; boardId: number | null };
export type ReplyHits = { totalRows: number; hits: ReplyHit[] };

/** 站长能改的社区设置。posts 是每 10 分钟，replies 和 messages 是每分钟；words 一行一个。 */
export type CommunitySettings = { posts: number; replies: number; messages: number; dayPosts: number; dayReplies: number; dayMessages: number; words: string; rules: string; privacy: string; /** 每天藏几块金砖，0 是不藏；一块值多少 */ treasures: number; treasureBricks: number };

/** 自己发过的一条回复，以及它在哪个帖子里。 */
export type MyReply = { postInfo: { id: number; title: string } | null; commentInfo: { id: number; content: string; createTime: string; likeCount: number; postId: number } };
export type MyReplyPage = { totalRows: number; commentsList: MyReply[] };

export type MailEncryption = "STARTTLS" | "SSL" | "NONE";

/** 密钥保存后不会再返回，只说有没有。 */
/** 省流总结。summary 是空的就是还没写过；newer 是写完以后又多了几条；ready 是点了会不会去写；busy 是有人正在写。 */
export type SummaryView = {
  summary: { gist: string; points: { text: string; floors: { id: number; number: number }[] }[]; seen: number; total: number; createTime: string } | null;
  newer: number; ready: boolean; busy: boolean;
};
export type AiSettings = { enabled: boolean; keySet: boolean; model: string; models: string[]; dayMax: number; problem: string | null; problemTime: string | null; updateTime: string | null };
export type GoogleSettings = { enabled: boolean; clientId: string; secretSet: boolean; updateTime: string | null };

export type MailSettings = {
  host: string | null;
  port: number | null;
  encryption: MailEncryption;
  username: string | null;
  fromName: string | null;
  passwordSet: boolean;
  source: "database" | "file" | "none";
  updateTime: string | null;
};

export const isPinned = (type: number | null) => type === 1 || type === 3;
export const isFeatured = (type: number | null) => type === 2 || type === 3;
/** 账号已注销时，后端给的 id 是 -1，名字每次都随机。这时返回 null。 */
export const knownId = (user: Pick<Author, "id"> | null) => (user && user.id > 0 ? user.id : null);
/** 匿名板块里的人显示代号，所以要按界面语言来。给一段字的话，就是认不出是谁时显示它。 */
export const displayName = (user: Pick<Author, "id" | "nickname" | "username" | "alias"> | null, t: Dictionary | string) => {
  if (typeof t !== "string" && typeof user?.alias === "number") return aliasName(user.alias, t.lang);
  return user && user.id > 0 ? user.nickname?.trim() || user.username : typeof t === "string" ? t : t.thread.deletedUser;
};
/** 是不是同一个人写的。匿名时比代号。 */
export const sameAuthor = (a: Author | null, b: Author | null) => !!a && !!b && (typeof a.alias === "number" ? a.alias >= 0 && a.alias === b.alias : knownId(a) !== null && a.id === b.id);
/** 这条是谁的。匿名写的不告诉是谁，但自己的认得出来，好让自己能改能删。 */
export const ownerId = (author: Author | null, me: Pick<CurrentUser, "id"> | null) => (author?.mine && me ? me.id : knownId(author));
/** 没有称号时，后端会给一个叫 unSet 的占位称号。 */
export const hasTitle = (title: Floor["authorTitle"]): title is NonNullable<Floor["authorTitle"]> => !!title?.titleName && title.titleName !== "unSet";

/** 一个话题，和用到它的帖子、回复各有多少。 */
export type Topic = { name: string; posts: number; replies: number };
