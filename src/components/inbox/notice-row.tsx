import { AtSign, Award, Bookmark, Heart, Lock, Mail, Megaphone, MessageCircle, Hourglass, MessageSquareQuote, Mic, MicOff, RotateCcw, SmilePlus, ShieldAlert, UserPlus } from "lucide-react";
import Link from "next/link";
import { BrickIcon } from "@/components/brick/brick-icon";
import { ConnectIcon } from "@/components/connect/pictures";
import { FriendsIcon } from "@/components/friends/icon";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Mark, type Icon } from "@/components/ui/mark";
import { UserName } from "@/components/ui/user-name";
import { displayName, knownId, type Notice } from "@/lib/api/types";
import { muteDetail, type Dictionary, type Lang } from "@/lib/i18n/dictionaries";
import { playNotice } from "@/components/play/parts";
import { capsuleWords } from "@/lib/i18n/features/capsules";
import { connectWords } from "@/lib/i18n/features/connect";
import { friendsWords } from "@/lib/i18n/features/friends";
import { isReaction, reactionWords } from "@/lib/reactions";
import { isLevel, type OwnTitle } from "@/lib/titles";
import { cn, timeAgo, toPlainText } from "@/lib/utils";
import { whereFrom } from "@/lib/tokens";
import { NoticeLink } from "./notice-link";
import { ReadOne, SeenGone } from "./read-buttons";

/** 互相关注了，成为好友 */
const FRIEND = 20;
/** 终端或 agent 的连接有了变化 */
const CONNECT = 30;
export const TITLE_GRANTED = "New title has been granted";

type AdminNotice = { text: string; quote?: string; icon: Icon; /** 不填是红的 */ tone?: number; to?: string; /** 点了去哪个帖子、哪条回复 */ at?: { post: number; comment?: number } };

/** 恢复、锁帖和禁言的通知：title 是哪一种，content 是 JSON。 */
function moderationNotice({ title, content }: Notice, t: Dictionary, now: number): AdminNotice | null {
  if (!title || !/^(POST_RESTORED|COMMENT_RESTORED|POST_LOCKED|MUTED|UNMUTED)$/.test(title)) return null;
  try {
    const { postId, commentId, text = "", until = "", reason = "" } = JSON.parse(content ?? "") as { postId?: number; commentId?: number; text?: string; until?: string; reason?: string };
    const at = postId ? { post: postId, ...(commentId && { comment: commentId }) } : undefined;
    switch (title) {
      case "POST_RESTORED": return { text: t.notifications.postRestored, quote: text, icon: RotateCcw, tone: 5, at };
      case "COMMENT_RESTORED": return { text: t.notifications.commentRestored, quote: toPlainText(text), icon: RotateCcw, tone: 5, at };
      case "POST_LOCKED": return { text: t.notifications.postLocked, quote: text, icon: Lock, tone: 2, at };
      case "MUTED": return { text: t.notifications.muted, quote: muteDetail(t, { until, reason }, now), icon: MicOff };
      default: return { text: t.notifications.unmuted, icon: Mic, tone: 5 };
    }
  } catch {
    return null;
  }
}

/** 管理员操作的通知，后端存的是固定的英文，认得出的换成界面语言，认不出的原样显示。 */
function adminText({ title, content }: Notice, t: Dictionary): AdminNotice {
  const quote = (pattern: RegExp) => pattern.exec(content ?? "")?.[1];
  if (title === "Your post has been deleted") return { text: t.notifications.postDeleted, quote: quote(/with title: '([\s\S]*)' has been/), icon: ShieldAlert };
  if (title === "Your comment has been deleted") return { text: t.notifications.commentDeleted, quote: quote(/with content: '([\s\S]*)' has been/), icon: ShieldAlert };
  if (title === "Your Report has been handled") return { text: t.notifications.reportHandled, quote: quote(/^Detail:\s*([\s\S]*)$/), icon: ShieldAlert };
  if (title === TITLE_GRANTED) return { text: t.notifications.titleGranted, quote: quote(/new title: ([\s\S]*)$/), icon: Award, to: "titles" };
  return { text: title ?? t.notifications.system, quote: content ?? undefined, icon: ShieldAlert };
}

/** 和砖有关的通知：title 是哪一种，content 是 JSON。读不懂时返回 null，按普通系统通知显示。 */
function brickNotice({ title, content, entityType }: Notice, t: Dictionary): { text: string; quote?: string; to?: string } | null {
  try {
    const { amount = 0, note, name = "", boardId, status } = JSON.parse(content ?? "") as { amount?: number; note?: string; name?: string; boardId?: number; status?: string };
    switch (title) {
      case "TIP": return { text: entityType === 2 ? t.notifications.tippedComment(amount) : t.notifications.tippedPost(amount) };
      case "GRANT": return { text: t.notifications.granted(amount), quote: note, to: "bricks" };
      case "TAKEN": return { text: t.notifications.granted(-amount), quote: note, to: "bricks" };
      case "BUILT": return { text: t.notifications.built(name), to: `board-${boardId}` };
      case "REFUND": return { text: t.notifications.refunded(name, amount), quote: note || (status === "EXPIRED" ? t.notifications.expired : status === "CANCELLED" ? t.notifications.cancelled : undefined), to: "bricks" };
      default: return null;
    }
  } catch {
    return null;
  }
}

/** 玩法和时间胶囊有了进展：title 是代号，content 是 JSON，每种玩法自己知道怎么说。 */
function progressNotice({ title, content }: Notice, lang: Lang): AdminNotice | null {
  try {
    const detail = JSON.parse(content ?? "") as Record<string, unknown>;
    const w = capsuleWords[lang];
    if (title === "CAPSULE_OPENED") return { text: w.noticeOpened, quote: String(detail.title ?? ""), icon: Hourglass, tone: 6 };
    if (title === "CAPSULE_STUCK") return { text: w.noticeStuck, quote: String(detail.title ?? ""), icon: Hourglass, tone: 8, to: "capsules" };
    return playNotice(title ?? "", detail, lang) as AdminNotice | null;
  } catch {
    return null;
  }
}

/** 终端、agent 连上了，或者快到期了。续上、断开都在“连接”页那一张卡片上。 */
function connectNotice({ title, content }: Notice, lang: Lang): AdminNotice | null {
  try {
    const { connection = 0, name = "", ip = "", due = "" } = JSON.parse(content ?? "") as { connection?: number; name?: string; ip?: string; due?: string };
    const w = connectWords[lang].notice;
    const to = `connect-${connection}`;
    switch (title) {
      case "CONNECT_NEW": return { text: w.new(name), quote: w.newText(whereFrom(ip)), icon: ConnectIcon, tone: 1, to };
      case "CONNECT_SOON": return { text: w.soon(name), quote: w.soonText(new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { month: "long", day: "numeric" }).format(new Date(due))), icon: ConnectIcon, tone: 2, to };
      case "CONNECT_LAPSED": return { text: w.lapsed(name), quote: w.lapsedText, icon: ConnectIcon, tone: 2, to };
      case "CONNECT_REUSED": return { text: w.reused(name), quote: w.reusedText(whereFrom(ip)), icon: ShieldAlert, to };
      default: return null;
    }
  } catch {
    return null;
  }
}

type Props = {
  notice: Notice; t: Dictionary; lang: Lang; now: number; titles: OwnTitle[];
  /** 在小窗里：字少一点，长的只露两行 */
  peek?: { onOpened: () => void; onRead: () => void };
};

/** 一条通知。整页的列表和点铃铛弹出的小窗共用。 */
export function NoticeRow({ notice, t, lang, now, titles, peek }: Props) {
  const { id, type, author, post, comment, isRead } = notice;
  const name = displayName(author, t);
  const likedComment = type === 2 && notice.entityType === 2;
  const saved = type === 9 ? Math.max(1, Number.parseInt(notice.content ?? "", 10) || 1) : 0;
  const action = ({
    0: t.notifications.replied, 1: t.notifications.commented, 2: likedComment ? t.notifications.likedComment : t.notifications.likedPost, 3: t.notifications.followed, 4: t.notifications.messaged,
    8: comment ? t.notifications.mentionedComment : t.notifications.mentionedPost, 9: t.notifications.favoriteReply(saved),
    10: comment ? t.notifications.quotedInComment : t.notifications.quotedInPost,
    11: isReaction(notice.content) ? reactionWords[lang][comment ? "noticeComment" : "noticePost"](reactionWords[lang].names[notice.content]) : undefined,
    [FRIEND]: friendsWords[lang].notice,
  } as Record<number, string | undefined>)[type];
  const brick = type === 7 ? brickNotice(notice, t) : null;
  const tipped = brick !== null && !brick.to;
  const progress = type === 12 ? progressNotice(notice, lang) : type === CONNECT ? connectNotice(notice, lang) : null;
  const aboutContent = type <= 2 || (type >= 8 && type !== 12 && type !== FRIEND && type !== CONNECT) || tipped || (progress !== null && !progress.to);
  // 收藏的帖子有新回复时，直接去最新的那一层
  const target = comment ? { comment: comment.id, post: comment.postId } : post && { post: post.id, ...(type === 9 && { latest: 1 }) };
  const gone = aboutContent && !target;
  const admin = type === 6 ? moderationNotice(notice, t, now) ?? adminText(notice, t) : progress;
  // 通知里只有称号的名字。改了名或者收回了就找不到，那就只去称号页
  const won = admin?.to === "titles" ? titles.find((title) => title.name === admin.quote) : undefined;
  const to = (type === 3 || type === FRIEND) && knownId(author) ? `user-${author?.id}` : brick?.to ?? (won ? `title-${won.id}` : admin?.to);
  const place = admin?.at ?? (aboutContent && target);
  const link = to ? `/notifications/open?id=${id}&to=${to}` : place && `/notifications/open?${new URLSearchParams({ id: String(id), ...Object.fromEntries(Object.entries(place).map(([key, value]) => [key, String(value)])) })}`;

  const Icon = brick ? BrickIcon : type === 5 ? Megaphone : admin?.icon ?? (type === 3 ? UserPlus : Mail);
  // 头像角上的小图标：回复、赞、送砖，不看字也分得清
  const Sign: [Icon, number?] | undefined = tipped ? [BrickIcon] : ({ 0: [MessageCircle, 7], 1: [MessageCircle, 7], 2: [Heart, 4], 3: [UserPlus, 5], 8: [AtSign, 3], 9: [Bookmark, 2], 10: [MessageSquareQuote, 1], 11: [SmilePlus, 2], [FRIEND]: [FriendsIcon, 5] } as Record<number, [Icon, number]>)[type];
  const heading = type === 5 ? notice.title || t.notifications.system : tipped ? undefined : brick?.text ?? admin?.text ?? (type === 7 || type === 12 || type === CONNECT ? t.notifications.system : undefined);
  const quote = type === 5 ? notice.content : brick?.to ? brick.quote : admin ? admin.quote : comment ? toPlainText(comment.content) : post?.title;

  const size = peek ? "size-10" : "size-11";
  const body = (
    <>
      {heading === undefined
        ? <span className="relative shrink-0"><Avatar src={author?.headerUrl} name={name} className={size} />{Sign && <Mark icon={Sign[0]} tone={Sign[1]} className="absolute -right-1.5 -bottom-1 size-6 ring-2 ring-surface" />}</span>
        : won ? <Badge art={won} level={isLevel(won)} className={size} />
        : <Mark icon={Icon} tone={type === 5 ? 4 : admin ? admin.tone ?? 8 : undefined} className={size} />}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-1.5">
          {heading === undefined ? <><UserName className="font-semibold">{name}</UserName><span>{brick?.text ?? action ?? notice.title}</span></> : <span className={cn("font-semibold wrap-anywhere", peek && "line-clamp-2")}>{heading}</span>}
        </span>
        {/* 点赞或回复的内容最多两行，系统通知要能看全 */}
        {gone ? <span className="mt-0.5 block text-[15px] text-muted">{t.notifications.gone}</span>
          : quote && <span className={cn("mt-0.5 block text-[15px] text-muted wrap-anywhere", aboutContent || peek ? "line-clamp-2" : "max-h-60 overflow-y-auto whitespace-pre-line")}>{quote}</span>}
        <time dateTime={notice.createTime} className="mt-1 block text-[13px] text-muted">{timeAgo(notice.createTime, lang, now)}</time>
      </span>
    </>
  );
  const row = cn("flex min-w-0 flex-1 items-start text-left", peek ? "gap-3 p-2.5" : "gap-3.5 p-3");
  // 小窗里没有地方看全公告，点了去整页看
  const more = peek && type === 5;
  return (
    <li className={cn(!peek && "panel p-1.5", won && "badge-host")}>
      <div data-fresh={peek && !isRead && !gone ? "" : undefined} className={cn("flex items-start", (link || more) && "wash", peek && "wash")}>
        {link ? <NoticeLink href={link} onOpened={peek?.onOpened} className={row}>{body}</NoticeLink>
          : more ? <Link href="/notifications" replace className={row}>{body}</Link>
          : <div className={row}>{body}</div>}
        {!isRead && gone && <SeenGone id={id} />}
        {!isRead && !gone && (
          <div className="flex items-center gap-2 self-stretch pr-3">
            {!link && <ReadOne id={id} onRead={peek?.onRead} />}
            <span className="size-2.5 pebble bg-danger"><span className="sr-only">{t.notifications.isNew}</span></span>
          </div>
        )}
      </div>
    </li>
  );
}
