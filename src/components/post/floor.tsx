import { TipButton } from "@/components/brick/tip-button";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { TitleTag } from "@/components/ui/title-tag";
import { UserName } from "@/components/ui/user-name";
import type { CurrentUser, Floor as FloorData, Reply } from "@/lib/api/types";
import { displayName, knownId } from "@/lib/api/types";
import type { Dictionary, Lang } from "@/lib/i18n/dictionaries";
import { can, ownership } from "@/lib/permissions";
import { cn, timeAgo, withNext } from "@/lib/utils";
import { EditableContent, FloorProvider, MoreMenu, ReplyButton, ReplyList, ReplySlot } from "./floor-client";
import { LikeButton } from "./like-button";
import { Markdown } from "./markdown";

export type FloorContextProps = {
  t: Dictionary; lang: Lang; now: number; user: CurrentUser | null;
  /** 没登录时，登录后要回到的这一页。登录了是 null */
  guestPage: string | null;
  postId: number; postAuthorId: number | null; boardId: number | null;
  /** 每一层收到多少砖，主楼是 0 */
  tips: Map<number, number>;
};

type Props = FloorContextProps & { floor: FloorData; number: number };

/** 一层楼。number 为 0 是主楼（G 层）。 */
export function Floor({ floor, number, ...context }: Props) {
  const { t, lang, now, user, guestPage, postId, postAuthorId, boardId, tips } = context;
  const isPost = number === 0;
  const loginHref = guestPage && withNext("/login", `${guestPage}#f-${number}`);
  const name = displayName(floor.author, t.thread.deletedUser);
  const authorId = knownId(floor.author);
  const rights = ownership(user, isPost ? "post" : "comment", authorId, boardId);
  const replies = floor.replies ?? [];
  const canReply = !user || can(user, "comment:publish:tocomment");
  const content = <Markdown>{floor.content}</Markdown>;

  return (
    <article id={`f-${number}`} className={cn("floor scroll-mt-24 p-4 sm:p-6", !isPost && "panel relative")} aria-label={isPost ? t.thread.op : `${number}F`}>
      <header className="flex items-center gap-3">
        <Avatar src={floor.author?.headerUrl} name={name} className="size-11" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <AuthorLink user={floor.author} name={name} className="font-semibold" />
            {!isPost && authorId !== null && authorId === postAuthorId && <span className="tint-signal rounded-drop px-2 py-0.5 text-xs font-semibold">{t.thread.op}</span>}
            <TitleTag title={floor.authorTitle} />
          </p>
          <time dateTime={floor.createTime} className="text-[13px] text-muted">{timeAgo(floor.createTime, lang, now)}</time>
        </div>
        {!isPost && <span aria-hidden className="shrink-0 self-start font-display text-xl leading-none font-extrabold text-muted/70 tabular-nums">{number}F</span>}
      </header>

      <FloorProvider postId={postId} floorId={isPost ? null : floor.id} userId={user?.id ?? 0}>
        <div className={isPost ? "mt-4" : "mt-3 sm:pl-14"}>
          <div className={isPost ? "text-[17px]" : undefined}>
            {isPost ? content : <EditableContent commentId={floor.id} raw={floor.content} nested={false}>{content}</EditableContent>}
          </div>
          <div className="mt-2 -ml-3 flex flex-wrap items-center">
            <LikeButton kind={isPost ? "post" : "comment"} id={floor.id} liked={floor.isLike} count={floor.likeCount} loginHref={loginHref} allowed={can(user, isPost ? "like:post" : "like:comment")} />
            {canReply && (
              <ReplyButton label={isPost ? t.thread.comment : t.thread.reply} mentionId={0} notifyId={authorId} name={isPost ? null : name} loginHref={loginHref} />
            )}
            <TipButton postId={postId} commentId={isPost ? undefined : floor.id} name={name} total={tips.get(isPost ? 0 : floor.id) ?? 0} loginHref={loginHref} canGive={authorId !== null && authorId !== user?.id} />
            <MoreMenu kind={isPost ? "post" : "comment"} id={floor.id} {...rights} type={floor.type} afterDelete={boardId ? `/board/${boardId}` : "/"} />
          </div>
          {replies.length > 0 && (
            <ReplyList ids={replies.map((reply) => reply.id)} items={replies.map((reply) => <NestedReply key={reply.id} reply={reply} canReply={canReply} {...context} />)} />
          )}
          <ReplySlot />
        </div>
      </FloorProvider>
    </article>
  );
}

function NestedReply({ reply, canReply, t, lang, now, user, guestPage, postAuthorId, boardId }: FloorContextProps & { reply: Reply; canReply: boolean }) {
  const name = displayName(reply.author, t.thread.deletedUser);
  const loginHref = guestPage && withNext("/login", `${guestPage}#r-${reply.id}`);
  const authorId = knownId(reply.author);
  // 一大片空行会把楼层撑得很高，最多留一个
  const content = reply.content.trim().replace(/\n(?:[^\S\n]*\n){2,}/g, "\n\n");
  return (
    <li id={`r-${reply.id}`} className="floor -mx-3 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-2 text-sm">
        <Avatar src={reply.author?.headerUrl} name={name} className="size-6 text-xs" />
        <AuthorLink user={reply.author} name={name} className="font-semibold" />
        {authorId !== null && authorId === postAuthorId && <span className="tint-signal rounded-drop px-1.5 text-xs font-semibold">{t.thread.op}</span>}
        {reply.targetUserInfo && <UserName className="text-muted">{`@${displayName(reply.targetUserInfo, t.thread.deletedUser)}`}</UserName>}
        <time dateTime={reply.createTime} className="text-[13px] text-muted">{timeAgo(reply.createTime, lang, now)}</time>
      </div>
      <div className="mt-1.5 sm:pl-8">
        <EditableContent commentId={reply.id} raw={reply.content} nested>
          <p className="overflow-clip text-[15px] wrap-anywhere whitespace-pre-wrap">{content}</p>
        </EditableContent>
      </div>
      <div className="mt-0.5 -ml-3 flex flex-wrap items-center sm:pl-8">
        <LikeButton kind="comment" id={reply.id} liked={reply.isLike} count={reply.likeCount} loginHref={loginHref} allowed={can(user, "like:comment")} />
        {canReply && <ReplyButton label={t.thread.reply} mentionId={authorId ?? 0} notifyId={authorId} name={name} loginHref={loginHref} />}
        <MoreMenu kind="comment" id={reply.id} {...ownership(user, "comment", authorId, boardId)} />
      </div>
    </li>
  );
}
