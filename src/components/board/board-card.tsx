"use client";

import { FileText, MessageCircle } from "lucide-react";
import { RemoteImage } from "@/components/ui/remote-image";
import { ReadyLink } from "@/components/ui/ready-link";
import { useDictionary } from "@/lib/i18n/client";
import { boardColor, cn, firstLetter } from "@/lib/utils";
import { BoardTags } from "./board-tags";
import { BoardGlyph } from "./board-glyph";

export type BoardItem = {
  id: number;
  name: string;
  description: string | null;
  iconUrl: string | null;
  postCount: number;
  commentCount: number;
  latest: { id: number; title: string; time: string } | null;
  categoryId?: number;
  anonymous: boolean;
  /** 快闪板块还有多久封存，封存了 closed 是 true */
  ends: string | null; closed: boolean;
};

/** 板块图标。没有图或图坏了，就按名字配一个图标，配不出来就用首字，底色是板块的颜色。 */
export function BoardIcon({ board, className }: { board: Pick<BoardItem, "id" | "name" | "iconUrl">; className: string }) {
  const base = cn("pebble shrink-0 text-xl", className);
  const shape = board.id % 4;
  return (
    <RemoteImage data-emblem data-shape={shape} src={board.iconUrl} className={cn(base, "bg-raised object-cover")}
      fallback={<span aria-hidden data-emblem data-shape={shape} className={cn(base, "grid place-items-center font-display leading-none font-semibold")} style={{ background: `color-mix(in srgb, ${boardColor(board.id)} 11%, var(--surface))`, color: `color-mix(in srgb, ${boardColor(board.id)} 82%, var(--ink))` }}><BoardGlyph name={board.name} fallback={firstLetter(board.name)} className="size-[46%]" strokeWidth={1.9} /></span>} />
  );
}

/** 有多少帖子、多少回复。 */
export function BoardCounts({ board, className }: { board: Pick<BoardItem, "postCount" | "commentCount">; className?: string }) {
  const t = useDictionary();
  const item = "flex min-w-0 items-center gap-1";
  return (
    <p className={cn("flex flex-wrap items-center gap-x-3.5 text-muted tabular-nums", className)}>
      <span className={item}><FileText className="size-3.5 shrink-0" aria-hidden />{t.feed.posts(board.postCount)}</span>
      <span className={item}><MessageCircle className="size-3.5 shrink-0" aria-hidden />{t.feed.comments(board.commentCount)}</span>
    </p>
  );
}

/** 全部板块页用的大卡片。整张进板块，最新帖那一行直接进帖子；手机上不放这一行，板块多时少划几屏。 */
export function BoardCard({ board }: { board: BoardItem }) {
  const t = useDictionary();
  return (
    <li className="panel group relative flex min-w-0 flex-col p-4 transition-shadow hover:shadow-lift max-sm:p-3">
      <div className="flex flex-1 items-start gap-3.5">
        <BoardIcon board={board} className="size-14 max-sm:size-12" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[17px] leading-snug font-bold">
            <ReadyLink href={`/board/${board.id}`} title={board.name} className="cover after:absolute after:inset-0 after:rounded-panel">{board.name}</ReadyLink>
          </h2>
          {board.description && <p className="mt-0.5 line-clamp-2 text-[15px] leading-snug text-muted wrap-anywhere max-sm:line-clamp-1">{board.description}</p>}
          <BoardTags anonymous={board.anonymous} ends={board.ends} closed={board.closed} className="mt-1.5" />
          <BoardCounts board={board} className="mt-1.5 text-[13px]" />
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-3 rounded-stream bg-raised px-4 py-2 text-sm max-sm:hidden">
        {board.latest ? (
          <>
            <ReadyLink href={`/post/${board.latest.id}`} title={board.latest.title} className="relative z-10 min-w-0 flex-1 truncate font-medium hover:underline hover:underline-offset-4">{board.latest.title}</ReadyLink>
            <span className="shrink-0 text-[13px] text-muted">{board.latest.time}</span>
          </>
        ) : <span className="text-muted">{t.boards.noPosts}</span>}
      </div>
    </li>
  );
}
