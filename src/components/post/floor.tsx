import { Hourglass } from "lucide-react";
import type { ReactNode } from "react";
import { TipButton } from "@/components/brick/tip-button";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { TitleTag } from "@/components/ui/title-tag";
import { UserName } from "@/components/ui/user-name";
import { ViaTag } from "@/components/ui/via-tag";
import { Folded } from "@/components/user/block";
import type { Author, CurrentUser, Floor as FloorData, Play, Reply } from "@/lib/api/types";
import { displayName, isMasked, knownId, ownerId, sameAuthor } from "@/lib/api/types";
import { playParts } from "@/components/play/parts";
import type { Dictionary, Lang } from "@/lib/i18n/dictionaries";
import { can, ownership } from "@/lib/permissions";
import type { Briefs } from "@/lib/post-brief";
import { capsuleWords } from "@/lib/i18n/features/capsules";
import { cardContent } from "@/lib/share-card";
import type { Reaction } from "@/lib/reactions";
import { cn, toPlainText, timeAgo, timeUntil, withNext } from "@/lib/utils";
import { FloorEgg } from "./extras/floor-egg";
import { EditableContent, FloorProvider, MoreMenu, ReplyButton, ReplyList, ReplySlot } from "./floor-client";
import { LikeButton } from "./like-button";
import { Markdown } from "./markdown";
import { PollBox } from "./poll-box";
import { Reactions } from "./reactions";
import { QuotedSentence, Sentences } from "./sentences";

export type FloorContextProps = {
  t: Dictionary; lang: Lang; now: number; user: CurrentUser | null;
  /** 没登录时，登录后要回到的这一页。登录了是 null */
  guestPage: string | null;
  postId: number; postAuthor: Author | null; boardId: number | null; play: Play | null;
  /** 帖子锁上了，或者自己被禁言了，不能回复 */
  closed: boolean;
  /** 每一层收到多少砖，主楼是 0 */
  tips: Map<number, number>;
  /** 每一层收到的表情，主楼是 0 */
  reactions: Map<number, Reaction[]>;
  /** 我拉黑了的人，写的回复收起来 */
  blocked: Set<number>;
  /** 这一页里引用到的帖子 */
  quotes: Briefs; origin?: string;
};

const fold = (hidden: boolean, name: string, content: ReactNode, number?: number) => (hidden ? <Folded name={name} number={number}>{content}</Folded> : content);
const replyLink = (postId: number, commentId: number) => `/post/${postId}?reply=${commentId}`;

type Props = FloorContextProps & { floor: FloorData; number: number };

/** 一层楼。number 为 0 是主楼（G 层）。 */
export function Floor({ floor, number, ...context }: Props) {
  const { t, lang, now, user, guestPage, postId, postAuthor, boardId, play, closed, tips, reactions, blocked, quotes, origin } = context;
  const isPost = number === 0;
  const loginHref = guestPage && withNext("/login", `${guestPage}#f-${number}`);
  const name = displayName(floor.author, t);
  const authorId = knownId(floor.author);
  const mine = user !== null && ownerId(floor.author, user) === user.id;
  const isOp = !isPost && sameAuthor(floor.author, postAuthor);
  const rights = ownership(user, isPost ? "post" : "comment", ownerId(floor.author, user), boardId, isMasked(floor.author));
  const replies = floor.replies ?? [];
  const canReply = !closed && (!user || can(user, "comment:publish:tocomment"));
  // 拉黑了的人写的段评不标出来
  const notes = replies.flatMap(({ id, quote, author, content }) => (quote && !blocked.has(knownId(author) ?? 0) ? [{ id, quote, name: displayName(author, t), avatar: author?.headerUrl ?? null, text: toPlainText(content, 120) }] : []));
  const content = <div data-sentences><Sentences notes={notes} loginHref={loginHref} canComment={canReply}><Markdown {...{ quotes, blocked, origin }} mentions={floor.mentions}>{floor.content}</Markdown></Sentences></div>;
  const other = user && authorId !== null && authorId !== user.id ? { id: authorId, name } : undefined;
  const { Box, FloorMark, FloorAction, deleteNote } = playParts(play);
  const game = { postId, view: play?.data, userId: user?.id ?? null, isAuthor: user !== null && ownerId(postAuthor, user) === user.id, loginHref, closed, t, lang, now };
  const place = { id: floor.id, number, author: floor.author, isPostAuthor: isOp, mine };

  return (
    <article id={`f-${number}`} className={cn("floor scroll-mt-24 p-4 sm:p-6", !isPost && "panel relative")} aria-label={isPost ? t.thread.op : `${number}F`}>
      <FloorProvider postId={postId} floorId={isPost ? null : floor.id} userId={user?.id ?? 0}>
      {fold(!isPost && authorId !== null && blocked.has(authorId), name, <>
      <header className="flex items-center gap-3">
        <Avatar src={floor.author?.headerUrl} name={name} className="size-11" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <AuthorLink user={floor.author} name={name} className="font-semibold" />
            {isOp && <span className="tint-signal rounded-drop px-2 py-0.5 text-xs font-semibold">{t.thread.op}</span>}
            <TitleTag title={floor.authorTitle} />
            {!isPost && FloorMark && <FloorMark {...game} floor={place} />}
          </p>
          <span className="flex flex-wrap items-center gap-x-2.5"><time dateTime={floor.createTime} className="text-[13px] text-muted">{timeAgo(floor.createTime, lang, now)}</time>{isPost && floor.writtenTime && <span className="text-[13px] text-muted"><Hourglass className="mr-1 inline size-3.5 align-[-2px] text-(--line-6)" aria-hidden />{capsuleWords[lang].tag(timeAgo(floor.writtenTime, lang, now))}</span>}<ViaTag via={floor.via} /></span>
        </div>
        {!isPost && <span aria-hidden className="shrink-0 self-start font-display text-xl leading-none font-extrabold text-muted/70 tabular-nums">{number}F</span>}
      </header>
      {!isPost && floor.egg && <FloorEgg commentId={floor.id} egg={floor.egg} number={number} mine={mine} anonymous={authorId === null} />}
        <div className={isPost ? "mt-4" : "mt-3 sm:pl-14"}>
          <div className={isPost ? "text-[17px]" : undefined}>
            {isPost ? <>{content}{floor.poll && <PollBox postId={postId} poll={floor.poll} ends={floor.poll.deadline && t.poll.ends(timeUntil(floor.poll.deadline, lang, now))} loginHref={loginHref} />}{Box && <Box {...game} />}</> : <EditableContent commentId={floor.id} raw={floor.content} nested={false}>{content}</EditableContent>}
          </div>
          <div className="mt-2 -ml-3 flex flex-wrap items-center">
            <LikeButton kind={isPost ? "post" : "comment"} id={floor.id} liked={floor.isLike} count={floor.likeCount} loginHref={loginHref} allowed={can(user, isPost ? "like:post" : "like:comment")} />
            <Reactions kind={isPost ? "post" : "comment"} id={floor.id} reactions={reactions.get(isPost ? 0 : floor.id) ?? []} loginHref={loginHref} allowed={can(user, isPost ? "like:post" : "like:comment")} />
            <span className="inline-flex items-center">
            {canReply && (
              <ReplyButton label={isPost ? t.thread.comment : t.thread.reply} replyTo={null} name={isPost ? null : name} loginHref={loginHref} />
            )}
            <TipButton postId={postId} commentId={isPost ? undefined : floor.id} name={name} total={tips.get(isPost ? 0 : floor.id) ?? 0} loginHref={loginHref} canGive={authorId !== null && authorId !== user?.id} />
            {!isPost && FloorAction && <FloorAction {...game} floor={place} />}
            <MoreMenu kind={isPost ? "post" : "comment"} id={floor.id} {...rights} type={floor.type} locked={floor.locked === true} afterDelete={boardId ? `/board/${boardId}` : "/"} deleteNote={isPost && mine ? deleteNote?.(play?.data, lang) : null} share={isPost ? undefined : replyLink(postId, floor.id)} card={isPost ? undefined : cardContent(floor, replyLink(postId, floor.id), t, number)} author={other} />
            </span>
          </div>
        </div>
      </>, number)}
        <div className={cn(!isPost && "sm:pl-14")}>
          {replies.length > 0 && (
            <ReplyList ids={replies.map((reply) => reply.id)} items={replies.map((reply) => <NestedReply key={reply.id} reply={reply} canReply={canReply} floorNumber={number} {...context} />)} />
          )}
          <ReplySlot />
        </div>
      </FloorProvider>
    </article>
  );
}

function NestedReply({ reply, canReply, floorNumber, reactions, t, lang, now, user, guestPage, postId, postAuthor, boardId, play, closed, blocked, quotes, origin }: FloorContextProps & { reply: Reply; canReply: boolean; /** 在第几层里 */ floorNumber: number }) {
  const name = displayName(reply.author, t);
  const loginHref = guestPage && withNext("/login", `${guestPage}#r-${reply.id}`);
  const authorId = knownId(reply.author);
  const other = user && authorId !== null && authorId !== user.id ? { id: authorId, name } : undefined;
  const { FloorMark, FloorAction } = playParts(play);
  const game = { postId, view: play?.data, userId: user?.id ?? null, isAuthor: user !== null && ownerId(postAuthor, user) === user.id, loginHref, closed, t, lang, now };
  const place = { id: reply.id, number: floorNumber, author: reply.author, isPostAuthor: sameAuthor(reply.author, postAuthor), mine: user !== null && ownerId(reply.author, user) === user.id, nested: true };
  return (
    <li id={`r-${reply.id}`} className="floor -mx-3 px-3 py-2.5">
      {fold(authorId !== null && blocked.has(authorId), name, <>
      <div className="flex flex-wrap items-center gap-x-2 text-sm">
        <Avatar src={reply.author?.headerUrl} name={name} className="size-6 text-xs" />
        <AuthorLink user={reply.author} name={name} className="font-semibold" />
        {sameAuthor(reply.author, postAuthor) && <span className="tint-signal rounded-drop px-1.5 text-xs font-semibold">{t.thread.op}</span>}
        {reply.targetUserInfo && <UserName className="text-muted">{`@${displayName(reply.targetUserInfo, t)}`}</UserName>}
        {FloorMark && <FloorMark {...game} floor={place} />}
        <time dateTime={reply.createTime} className="text-[13px] text-muted">{timeAgo(reply.createTime, lang, now)}</time>
        <ViaTag via={reply.via} />
      </div>
      <div className="mt-1.5 sm:pl-8">
        {reply.quote && <QuotedSentence quote={reply.quote} floorDomId={`f-${floorNumber}`} />}
        <EditableContent commentId={reply.id} raw={reply.content} nested>
          <Markdown {...{ quotes, blocked, origin }} small mentions={reply.mentions}>{reply.content}</Markdown>
        </EditableContent>
      </div>
      <div className="mt-0.5 -ml-3 flex flex-wrap items-center sm:pl-8">
        <LikeButton kind="comment" id={reply.id} liked={reply.isLike} count={reply.likeCount} loginHref={loginHref} allowed={can(user, "like:comment")} />
        <Reactions kind="comment" id={reply.id} reactions={reactions.get(reply.id) ?? []} loginHref={loginHref} allowed={can(user, "like:comment")} />
        <span className="inline-flex items-center">
        {canReply && <ReplyButton label={t.thread.reply} replyTo={reply.id} name={name} loginHref={loginHref} />}
        {FloorAction && <FloorAction {...game} floor={place} />}
        <MoreMenu kind="comment" id={reply.id} {...ownership(user, "comment", ownerId(reply.author, user), boardId, isMasked(reply.author))} share={replyLink(postId, reply.id)} card={cardContent(reply, replyLink(postId, reply.id), t)} author={other} />
        </span>
      </div>
      </>)}
    </li>
  );
}
