import "server-only";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { cache } from "react";
import { BOARD_STATUS, byActivity, NO_ICON } from "../boards";
import type { Capsule } from "../capsule";
import type { Reaction } from "../reactions";
import type { ProposalPage } from "../bricks";
import type { BoardOrder, FeedOrder } from "../feed";
import { FLOORS_PER_PAGE } from "../floors";
import { COOKIE, type Session } from "../session";
import { ApiError, callBackend, CODE } from "./backend";
import { getVisitor } from "./visitor";
import type { Announcement, Author, Board, Category, CommunitySettings, CurrentUser, FollowState, AiSettings, GoogleSettings, SummaryView, MailSettings, ManagedBoard, MyReplyPage, NoticePage, PostPage, PostSummary, Profile, ReplyHits, Statistics, Thread, Topic } from "./types";
import type { SiteSettings } from "../site-address";

export const FEED_TAG = "feed";
export const BOARDS_TAG = "boards";
export const LAYOUT_TAG = "layout";
export const PROPOSALS_TAG = "proposals";
export const GOOGLE_TAG = "google";
export const summaryTag = (postId: number) => `summary-${postId}`;
export const PAGE_SIZE = 20;

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const access = store.get(COOKIE.access)?.value;
  const device = store.get(COOKIE.device)?.value;
  return access && device ? { access, device } : null;
}

/**
 * 下面这些用 "use cache: private"：结果只留在这个人的浏览器里，最多 30 秒，服务器上不存。
 * 这样手指或鼠标刚碰到链接时，就能把整页内容提前取好，点下去马上显示（见 ReadyLink）。
 * 它们在构建时不会执行，所以构建不需要后端。
 * 缓存里抛出的错误会丢掉类型，所以先存成普通数据，出来再还原。
 */
type Outcome<T> = { ok: true; data: T } | { ok: false; code: number; message: string; status: number };


/** Next 规定至少 30 秒，才会被提前取。失败的结果不留。 */
const keepBriefly = (ok = true) => cacheLife({ stale: ok ? 30 : 0 });

async function settle<T>(call: Promise<T>): Promise<Outcome<T>> {
  try {
    const data = await call;
    keepBriefly();
    return { ok: true, data };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    keepBriefly(false);
    return { ok: false, code: error.code, message: error.message, status: error.status };
  }
}

function open<T>(outcome: Outcome<T>): T {
  if (outcome.ok) return outcome.data;
  throw new ApiError(outcome.code, outcome.message, outcome.status);
}

/** 这次请求的时间，用来算“2 小时前”。 */
export async function requestTime(): Promise<number> {
  "use cache: private";
  keepBriefly();
  return Date.now();
}

type Cached = { revalidate: number; tags?: string[] };
/** 对所有人都一样的内容，在服务器上也缓存一小会儿。 */
async function sharedOutcome<T>(path: string, next: Cached, visitor?: string): Promise<Outcome<T>> {
  "use cache: private";
  return settle(callBackend<T>(path, { next, visitor }));
}
export const shared = async <T>(path: string, next: Cached, visitor?: string): Promise<T> => open(await sharedOutcome<T>(path, next, visitor));

/** 全部板块，热闹的排前面。 */
export const getBoards = cache(async (): Promise<Board[]> => {
  const [data, now] = await Promise.all([shared<{ boardInfos: Board[] }>("/board", { revalidate: 60, tags: [BOARDS_TAG] }), requestTime()]);
  return byActivity(data.boardInfos ?? [], now);
});

const FEED_MODE = { latest: 0, liked: 1, active: 2 };
const BOARD_MODE = { time: 0, heat: 1, active: 2 };

export const getFeed = async (page: number, order: FeedOrder): Promise<PostPage> => order === "following" || order === "friends"
  ? callBackend(`/post/following?currentPage=${page}&pageSize=${PAGE_SIZE}&onlyFriends=${order === "friends"}`, { session: await getSession() })
  : shared(`/post/feed?currentPage=${page}&pageSize=${PAGE_SIZE}&orderMode=${FEED_MODE[order]}`, { revalidate: 20, tags: [FEED_TAG] });

export const getBoardPosts = (boardId: number, page: number, order: BoardOrder): Promise<PostPage> =>
  shared(`/post/board/${boardId}?currentPage=${page}&pageSize=${PAGE_SIZE}&orderMode=${BOARD_MODE[order]}`, { revalidate: 20, tags: [FEED_TAG] });

/** 板块的大分类，按站长排的顺序。取不到时当作没有分类。 */
export const getCategories = cache(async (): Promise<Category[]> => {
  const outcome = await sharedOutcome<Category[] | null>("/board/category", { revalidate: 60, tags: [BOARDS_TAG] });
  return outcome.ok ? outcome.data ?? [] : [];
});

export const getHotPosts = (limit = 8): Promise<PostSummary[]> => shared(`/post/ranking/top-liked?limit=${limit}`, { revalidate: 60, tags: [FEED_TAG] });

export async function searchPosts(keyword: string, page: number): Promise<PostPage> {
  const data = await shared<PostPage>(`/post/search?keyword=${encodeURIComponent(keyword)}&currentPage=${page}&pageSize=${PAGE_SIZE}`, { revalidate: 20, tags: [FEED_TAG] }, await getVisitor());
  // 后端用 Elasticsearch 时，会在命中的词外面加 <em>，这里按纯文字显示。
  const plain = (text: string) => text.replace(/<\/?em>/g, "");
  return {
    ...data,
    discussPosts: (data.discussPosts ?? []).map((entry) => ({
      ...entry,
      discussPosts: { ...entry.discussPosts, title: plain(entry.discussPosts.title), content: plain(entry.discussPosts.content) },
    })),
  };
}

/** 名字里有这几个字的话题。没写字时给热门的。 */
export const findTopics = async (query: string): Promise<Topic[]> =>
  // 热门的大家都一样，共用一份；自己搜的才按访客限次数
  shared(`/topic?${new URLSearchParams({ q: query })}`, { revalidate: 30, tags: [FEED_TAG] }, query ? await getVisitor() : undefined);
/** 还没人用过的话题，数量都是 0。 */
export const getTopic = async (name: string): Promise<Topic> =>
  shared(`/topic/info?${new URLSearchParams({ name })}`, { revalidate: 20, tags: [FEED_TAG] }, await getVisitor());

/** 后端一次最多给这么多个。 */
export const MAX_CARDS = 50;
/** 按编号取几个帖子，看不到的不在结果里。 */
export const getPostsByIds = async (ids: number[]): Promise<PostSummary[]> =>
  ids.length ? shared(`/post/cards?ids=${ids.slice(0, MAX_CARDS).join(",")}`, { revalidate: 20, tags: [FEED_TAG] }) : [];

export async function getAnnouncements(): Promise<Announcement[]> {
  const items = await shared<Announcement[] | null>("/layout", { revalidate: 60, tags: [LAYOUT_TAG, FEED_TAG] });
  // 链接由管理员填写，只接受网页地址和站内路径。
  return (items ?? []).map((item) => ({ ...item, posts: item.posts ?? [], imageUrl: item.imageUrl === NO_ICON ? null : item.imageUrl, targetUrl: item.targetUrl && /^(https?:\/\/|\/(?!\/))/i.test(item.targetUrl) ? item.targetUrl : null }));
}

/** 最接近建成的两个新板块提议，给首页和板块页的入口用。 */
export const getOpenProposals = (): Promise<ProposalPage> => shared("/board-proposal/list?open=true&currentPage=1&pageSize=2", { revalidate: 30, tags: [PROPOSALS_TAG] });

export const getStatistics = (): Promise<Statistics> => shared("/statistics", { revalidate: 60 });

const fetchThread = async (id: number, page: number, ascending: boolean, onlyAuthor = false) =>
  callBackend<Thread>(`/post/detail/${id}?currentPage=${page}&pageSize=${FLOORS_PER_PAGE}&isAsc=${ascending}${onlyAuthor ? "&onlyAuthor=true" : ""}`, { session: await getSession() });

async function threadOutcome(id: number, page: number, ascending: boolean, onlyAuthor: boolean) {
  "use cache: private";
  return settle(fetchThread(id, page, ascending, onlyAuthor));
}

async function blockedOutcome(): Promise<Outcome<number[]> | null> {
  "use cache: private";
  const session = await getSession();
  if (!session) {
    keepBriefly();
    return null;
  }
  return settle(callBackend<number[]>("/block/ids", { session }));
}
/** 我拉黑了谁，这些人的帖子和回复要收起来。取不到时当作没有。 */
export const getBlockedIds = cache(async (): Promise<Set<number>> => {
  const outcome = await blockedOutcome();
  return new Set(outcome?.ok ? outcome.data : []);
});

export const getBlockedPeople = async (): Promise<Author[]> => callBackend("/block", { session: await getSession() });

/** 带上登录信息读取，这样 isLike 才是对的。帖子不存在时返回 null。 */
export const getThread = cache(async (id: number, page: number, ascending: boolean, onlyAuthor = false): Promise<Thread | null> => {
  const outcome = await threadOutcome(id, page, ascending, onlyAuthor);
  return !outcome.ok && outcome.code === CODE.postNotFound ? null : open(outcome);
});

/** 帖子里各层收到的表情，按回复编号，主楼是 0。取不到时当作没有，不影响看帖。 */
export async function getReactions(postId: number): Promise<Map<number, Reaction[]>> {
  try {
    const found = await callBackend<Reaction[]>(`/reaction/${postId}`, { session: await getSession() });
    return Map.groupBy(found, ({ commentId }) => commentId);
  } catch (error) {
    if (error instanceof ApiError) return new Map();
    throw error;
  }
}

/** 我有没有关注这个板块，和一共几个人关注。 */
export const getBoardFollow = async (boardId: number): Promise<{ following: boolean; followers: number } | null> =>
  callBackend<{ following: boolean; followers: number }>(`/board/follow/${boardId}`, { session: await getSession() }).catch((error) => { if (error instanceof ApiError) return null; throw error; });

/** 我埋的时间胶囊。 */
export const getCapsules = async (): Promise<Capsule[]> => callBackend("/capsule", { session: await getSession() });

type UserInfo = Omit<CurrentUser, "permissions" | "boardIds"> & {
  accessControl: { permissions: string[] | null; boardIds: number[] | null } | null;
};

async function currentUserOutcome(): Promise<Outcome<UserInfo> | null> {
  "use cache: private";
  const session = await getSession();
  if (!session) {
    keepBriefly();
    return null;
  }
  return settle(callBackend<UserInfo>("/user/info", { session }));
}

/** 当前登录的人。没登录、登录失效或后端连不上时都返回 null。 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const outcome = await currentUserOutcome();
  if (!outcome?.ok) return null;
  const info = outcome.data;
  return {
    id: info.id,
    username: info.username,
    nickname: info.nickname,
    headerUrl: info.headerUrl,
    permissions: info.accessControl?.permissions ?? [],
    boardIds: info.accessControl?.boardIds ?? [],
    mute: info.mute ?? null,
  };
});

/** 有登录凭证，只是后端连不上，或者点得太快被挡了一下，问不到是谁。这时不能当成没登录。 */
export async function cannotTellWho(): Promise<boolean> {
  const outcome = await currentUserOutcome();
  return outcome !== null && !outcome.ok && (outcome.status === 0 || outcome.status === 429 || outcome.status >= 500);
}

/** 要登录才能看的页面，没登录时用：去登录，完成后回到这里。后端连不上时不赶人，显示“重试”那一页。 */
export async function toLogin(next: string): Promise<never> {
  const outcome = await currentUserOutcome();
  if (outcome && (await cannotTellWho())) open(outcome);
  redirect(`/login?next=${encodeURIComponent(next)}`);
}

/** 包括已隐藏的板块，最近建的在前。只有管理员能看。 */
export async function getAllBoards(): Promise<ManagedBoard[]> {
  const boards = await callBackend<(Omit<ManagedBoard, "visible" | "categoryId" | "anonymous" | "closeTime"> & { status: number; categoryId: number | null; anonymous: boolean | null; closeTime: string | null })[]>("/board/detail", { session: await getSession() });
  return boards.map(({ id, name, description, iconUrl, status, categoryId, anonymous, closeTime }) => ({ id, name, description, iconUrl: iconUrl === NO_ICON ? null : iconUrl, visible: status === BOARD_STATUS.normal, categoryId: categoryId ?? 0, anonymous: anonymous === true, closeTime }));
}

export async function getMailSettings(): Promise<MailSettings> {
  return callBackend("/admin/settings/mail", { session: await getSession() });
}

export const getGoogleSettings = async (): Promise<GoogleSettings> => callBackend("/admin/settings/google", { session: await getSession() });

export const getSiteSettings = async (): Promise<SiteSettings> => callBackend("/admin/settings/site", { session: await getSession() });

export const getAiSettings = async (): Promise<AiSettings> => callBackend("/admin/settings/ai", { session: await getSession() });

/** 省流总结。没打开、帖子太短或者问不到，都当成没有。 */
export const getSummary = async (postId: number): Promise<SummaryView | null> =>
  shared<SummaryView | null>(`/post/summary/${postId}`, { revalidate: 60, tags: [summaryTag(postId), FEED_TAG] }).catch((error) => { if (error instanceof ApiError) return null; throw error; });

/** 能不能用谷歌登录。问不到时当成不能，登录卡片照样能用密码。 */
export const canUseGoogle = async (): Promise<boolean> =>
  shared<{ enabled: boolean }>("/auth/google", { revalidate: 60, tags: [GOOGLE_TAG] }).then(({ enabled }) => enabled, (error) => { if (error instanceof ApiError) return false; throw error; });

export async function getUnreadNotices(): Promise<number> {
  const { totalRows } = await callBackend<{ totalRows: number }>("/notification/unread?currentPage=1&pageSize=1", { session: await getSession() });
  return totalRows;
}

export async function getNotices(page: number, unreadOnly: boolean, size = PAGE_SIZE): Promise<NoticePage> {
  return callBackend(`/notification${unreadOnly ? "/unread" : ""}?currentPage=${page}&pageSize=${size}`, { session: await getSession() });
}

/** 别人的主页也要登录才能看。没有这个人时返回 null。 */
export const getProfile = cache(async (id: number): Promise<Profile | null> => {
  try {
    return await callBackend<Profile>(`/user/info?userId=${id}`, { session: await getSession() });
  } catch (error) {
    if (error instanceof ApiError && error.code === CODE.userNotFound) return null;
    throw error;
  }
});

export const getFollowState = async (id: number): Promise<FollowState> => callBackend(`/follow/${id}`, { session: await getSession() });

export const getFavorites = async (page: number): Promise<PostPage> => callBackend(`/favorite?currentPage=${page}&pageSize=${PAGE_SIZE}`, { session: await getSession() });

export const searchReplies = async (keyword: string, page: number): Promise<ReplyHits> =>
  shared(`/comment/search?${new URLSearchParams({ keyword, currentPage: String(page), pageSize: String(PAGE_SIZE) })}`, { revalidate: 20, tags: [FEED_TAG] }, await getVisitor());

/** 站长写的社区规则或隐私说明。没写过时 content 是空的，显示网站自带的那一份。 */
export const getCommunityPage = (name: "rules" | "privacy"): Promise<{ content: string; updateTime: string | null }> => shared(`/community/page/${name}`, { revalidate: 60, tags: [LAYOUT_TAG] });
export const getCommunitySettings = async (): Promise<CommunitySettings> => callBackend("/admin/community", { session: await getSession() });

export async function getUserPosts(id: number, page: number): Promise<PostPage> {
  return callBackend(`/user/posts?userId=${id}&currentPage=${page}&pageSize=${PAGE_SIZE}`, { session: await getSession() });
}

/** 只能看自己的，后端不提供别人的回复列表。 */
export async function getMyReplies(page: number): Promise<MyReplyPage> {
  return callBackend(`/user/comments?currentPage=${page}&pageSize=${PAGE_SIZE}`, { session: await getSession() });
}

type Location = { page: number; /** 是不是主楼下面的点评 */ isPostFloor: boolean; /** 所在的楼层（主楼时是帖子）的编号 */ entityId: number; /** 楼内回复的编号，本身就是一层时为 0 */ targetId: number };

/** 一条回复在帖子里的位置，通知和“我的回复”点进去时用。找不到时去帖子开头。 */
export async function locateReply(commentId: number, postId: number): Promise<string> {
  const session = await getSession();
  const locate = (id: number) => callBackend<Location>(`/comment/location/${id}`, { session });
  const threadPage = async (page: number) => (page < 1 ? [] : ((await fetchThread(postId, page, true)).replies ?? []));
  try {
    const spot = await locate(commentId);
    if (spot.isPostFloor) return `/post/${postId}#r-${commentId}`;
    // 楼内回复直接查到的页码不对，要再查一次它所在的楼层
    const { page } = spot.targetId ? await locate(spot.entityId) : spot;
    for (const candidate of [page, page - 1, page + 1]) {
      const index = (await threadPage(candidate)).findIndex((floor) => floor.id === spot.entityId);
      if (index < 0) continue;
      const number = (candidate - 1) * FLOORS_PER_PAGE + index + 1;
      return `/post/${postId}${candidate > 1 ? `?page=${candidate}` : ""}#${spot.targetId ? `r-${commentId}` : `f-${number}`}`;
    }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }
  return `/post/${postId}`;
}
