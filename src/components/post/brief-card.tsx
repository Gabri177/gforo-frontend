import { Heart, MessageCircle } from "lucide-react";
import { BoardGlyph } from "@/components/board/board-glyph";
import { Avatar } from "@/components/ui/avatar";
import { RemoteImage } from "@/components/ui/remote-image";
import { useDictionary, useLang } from "@/lib/i18n/client";
import type { PostBrief } from "@/lib/post-brief";
import { boardColor, cn, floorCount } from "@/lib/utils";

/** 别处提到一个帖子时用的小卡片里面的内容，外面套链接还是按钮由用的地方定。large 多一段正文；tight 是旁边还有按钮的，手机上只留标题、作者和回复数。 */
export function BriefCard({ post, large = false, tight = false, className }: { post: PostBrief; large?: boolean; tight?: boolean; className?: string }) {
  const t = useDictionary();
  const lang = useLang();
  return (
    <span className={cn("flex min-w-0 items-center gap-3 text-left", className)}>
      <Avatar src={post.avatar} name={post.author} className={large ? "size-10 self-start" : "size-9"} />
      <span className="min-w-0 flex-1 leading-snug">
        <span className={cn("font-semibold wrap-anywhere", large ? "line-clamp-2" : "line-clamp-1")}>{post.title}</span>
        {large && post.excerpt && <span className="mt-0.5 line-clamp-2 text-[15px] text-ink/75 wrap-anywhere">{post.excerpt}</span>}
        <span className={cn("flex min-w-0 items-center gap-3 text-[13px] text-muted tabular-nums", large ? "mt-1.5" : "mt-0.5")}>
          <span className="min-w-0 truncate">{post.author}</span>
          {post.board && <span className={cn("flex min-w-0 items-center gap-1", tight && "max-sm:hidden")}><BoardGlyph name={post.board.name} className="size-3.5 shrink-0" strokeWidth={2.2} style={{ color: boardColor(post.board.id) }} fallback={<span aria-hidden className="pebble size-2 shrink-0" style={{ background: boardColor(post.board.id) }} />} /><span className="truncate">{post.board.name}</span></span>}
          <span className="flex shrink-0 items-center gap-1"><MessageCircle className="size-3.5" aria-hidden />{floorCount(post.replies, lang)}<span className="sr-only"> {t.feed.replies}</span></span>
          {large && <span className="flex shrink-0 items-center gap-1"><Heart className="size-3.5" aria-hidden />{floorCount(post.likes, lang)}<span className="sr-only"> {t.feed.likes}</span></span>}
        </span>
      </span>
      <RemoteImage src={post.picture} minWidth={2} className={cn("shrink-0 blob rounded-drop object-cover", large ? "size-16" : "size-11", tight && "max-sm:hidden")} fallback={null} />
    </span>
  );
}
