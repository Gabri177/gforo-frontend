export type Author = {
  id: number;
  username: string;
  nickname: string | null;
  headerUrl: string | null;
  expPoints: number | null;
};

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
  };
  user: Author | null;
  likeCount: number;
  commentCount: number;
  /** 最近是谁回复的，没人回复时是 null */
  lastReplyUser?: Author | null;
  /** 帖子里有投票 */
  poll?: boolean;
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
};
export type Category = { id: number; name: string };

/** 板块管理页用的，包括已隐藏的板块。 */
export type ManagedBoard = Pick<Board, "id" | "name" | "description" | "iconUrl"> & { visible: boolean; categoryId: number };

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
};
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
  /** 正文里 @ 到的人 */
  mentions?: Author[] | null;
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
};

export type Thread = { originalPost: Floor; replies: Floor[]; currentPage: number; limit: number; totalRows: number };

export type CurrentUser = {
  id: number;
  username: string;
  nickname: string | null;
  headerUrl: string | null;
  permissions: string[];
  boardIds: number[];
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
export type FollowState = { following: boolean; blocked: boolean; followingCount: number; followerCount: number };
export type People = { users: Author[]; totalRows: number };

/** 搜到的一条回复。 */
export type ReplyHit = { id: number; content: string; createTime: string; author: Author | null; postId: number; postTitle: string; boardId: number | null };
export type ReplyHits = { totalRows: number; hits: ReplyHit[] };

/** 站长能改的社区设置。posts 是每 10 分钟，replies 和 messages 是每分钟；words 一行一个。 */
export type CommunitySettings = { posts: number; replies: number; messages: number; dayPosts: number; dayReplies: number; dayMessages: number; words: string; rules: string; privacy: string };

/** 自己发过的一条回复，以及它在哪个帖子里。 */
export type MyReply = { postInfo: { id: number; title: string } | null; commentInfo: { id: number; content: string; createTime: string; likeCount: number; postId: number } };
export type MyReplyPage = { totalRows: number; commentsList: MyReply[] };

export type MailEncryption = "STARTTLS" | "SSL" | "NONE";

/** 密钥保存后不会再返回，只说有没有。 */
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
export const displayName = (user: Pick<Author, "id" | "nickname" | "username"> | null, deleted: string) =>
  user && user.id > 0 ? user.nickname?.trim() || user.username : deleted;
/** 没有称号时，后端会给一个叫 unSet 的占位称号。 */
export const hasTitle = (title: Floor["authorTitle"]): title is NonNullable<Floor["authorTitle"]> => !!title?.titleName && title.titleName !== "unSet";

/** 一个话题，和用到它的帖子、回复各有多少。 */
export type Topic = { name: string; posts: number; replies: number };
