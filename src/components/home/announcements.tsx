"use client";

import { ArrowUpRight, ChevronDown, ChevronRight, Megaphone, MessageCircle } from "lucide-react";
import { useCallback, useRef, useState, type MouseEvent } from "react";
import { BriefCard } from "@/components/post/brief-card";
import { Thumbnails } from "@/components/post/thumbnails";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { HereCard } from "@/components/ui/here-card";
import { Mark } from "@/components/ui/mark";
import { ReadyLink } from "@/components/ui/ready-link";
import { RemoteImage } from "@/components/ui/remote-image";
import type { AnnouncementItem } from "@/lib/announcements";
import { useDictionary, useLang } from "@/lib/i18n/client";
import type { PostBrief } from "@/lib/post-brief";
import { middle, type Source } from "@/lib/source";
import { cn, floorCount } from "@/lib/utils";

type Props = { items: AnnouncementItem[]; /** aside：右侧栏里的一张卡片；strip：窄屏时正文上方可以横着滑的一排 */ place: "aside" | "strip" };

/** 右侧栏里先列这么多条，再多就收起来，不把下面的挤没。 */
const FIRST = 4;

/** 首页公告。只占很小的地方；带了帖子的，下面直接有一张小卡片。点开就地看全文，不换页。 */
export function Announcements({ items, place }: Props) {
  const t = useDictionary();
  const aside = place === "aside";
  const [all, setAll] = useState(false);
  const from = useRef<Source>({ x: 0, y: 0, element: null });
  const [shown, setShown] = useState<AnnouncementItem | null>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const read = (item: AnnouncementItem, event: MouseEvent<HTMLElement>) => {
    // 用键盘打开的没有位置，从按钮中间出来
    from.current = { ...(event.detail > 0 ? { x: event.clientX, y: event.clientY } : middle(event.currentTarget)), element: event.currentTarget };
    setShown(item);
    setOpen(true);
  };
  const folded = aside && !all && items.length > FIRST + 1;
  return (
    <section aria-label={t.home.announcements} className={aside ? "panel p-2 pt-4 max-lg:hidden" : "lg:hidden"}>
      {aside && <h2 className="mb-1.5 flex items-center gap-2 px-3 text-[17px] font-bold"><Mark icon={Megaphone} tone={4} className="size-8" />{t.home.announcements}</h2>}
      <ul className={aside ? "space-y-1" : "no-scrollbar flex snap-x scroll-px-3 gap-2.5 overflow-x-auto max-md:-mx-3 max-md:px-3"}>
        {(folded ? items.slice(0, FIRST) : items).map((item) => (
          <li key={item.id} className={aside ? undefined : cn("panel shrink-0 snap-start p-1.5", items.length === 1 ? "w-full" : "w-[min(18rem,82%)]")}>
            <Row item={item} small={!aside} onRead={(event) => read(item, event)} />
          </li>
        ))}
      </ul>
      {folded && <button type="button" onClick={() => setAll(true)} className="wash flex h-10 w-full items-center justify-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">{t.home.moreNews(items.length - FIRST)}<ChevronDown className="size-4" aria-hidden /></button>}
      <HereCard open={open} onClose={close} from={from} title={shown?.title || t.home.announcements}
        header={<p className="flex items-center gap-2.5 pl-2 text-[17px] font-bold md:pl-3"><Mark icon={Megaphone} tone={4} className="size-8" />{t.home.announcements}</p>}>
        {shown && <Whole item={shown} />}
      </HereCard>
    </section>
  );
}

/** small：横着滑的一排里，每条一样高，帖子就写在第二行，不另起一张卡片。 */
function Row({ item, small, onRead }: { item: AnnouncementItem; small: boolean; onRead: (event: MouseEvent<HTMLElement>) => void }) {
  const t = useDictionary();
  const lang = useLang();
  const [post] = item.posts;
  const style = "wash flex w-full items-center gap-3 px-2.5 py-2 text-left";
  const body = (
    <>
      <RemoteImage src={item.imageUrl} minWidth={2} loading="eager" className="size-11 shrink-0 blob rounded-drop object-cover"
        fallback={<span aria-hidden className="grid size-11 shrink-0 place-items-center blob rounded-drop bg-raised text-muted"><Megaphone className="size-5" /></span>} />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block truncate font-medium">{item.title || t.home.announcements}</span>
        {small && post
          ? <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted"><Avatar src={post.avatar} name={post.author} className="size-4.5 text-[9px]" /><span className="min-w-0 truncate">{post.title}</span></span>
          : item.description && <span className="block truncate text-[13px] text-muted">{item.description}</span>}
      </span>
    </>
  );
  // 站长选了“直接打开帖子”；帖子要是没了，就照常看公告
  if (item.openPost && post) return <ReadyLink likely href={`/post/${post.id}`} className={style}>{body}<ChevronRight className="size-4 shrink-0 text-muted" aria-hidden /></ReadyLink>;
  return (
    <>
      <button type="button" onClick={onRead} className={style}>{body}</button>
      {!small && post && (
        <ReadyLink likely href={`/post/${post.id}`} className="mx-1.5 mt-0.5 mb-1.5 flex items-center gap-2 rounded-stream bg-raised px-3.5 py-2 transition-colors hover:bg-[color-mix(in_srgb,var(--ink)_9%,var(--surface))]">
          <Avatar src={post.avatar} name={post.author} className="size-6 text-[11px]" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{post.title}</span>
          <span className="flex shrink-0 items-center gap-1 text-[13px] text-muted tabular-nums"><MessageCircle className="size-3.5" aria-hidden />{floorCount(post.replies, lang)}<span className="sr-only"> {t.feed.replies}</span></span>
        </ReadyLink>
      )}
      {!small && item.posts.length > 1 && <button type="button" onClick={onRead} className="mb-1 ml-4 rounded-drop px-1 text-[13px] font-semibold text-link hover:underline">{t.home.morePosts(item.posts.length - 1)}</button>}
    </>
  );
}

function Whole({ item }: { item: AnnouncementItem }) {
  const t = useDictionary();
  return (
    <div>
      <h2 className="text-xl leading-snug font-extrabold wrap-anywhere">{item.title || t.home.announcements}</h2>
      {item.description && <p className="mt-2 leading-relaxed wrap-anywhere whitespace-pre-line">{item.description}</p>}
      {item.imageUrl && <Thumbnails images={[item.imageUrl]} />}
      {item.posts.length > 0 && <ul className="mt-5 space-y-2.5">{item.posts.map((post) => <PostLink key={post.id} post={post} />)}</ul>}
      {item.targetUrl && <OpenTarget href={item.targetUrl} label={t.home.open} />}
    </div>
  );
}

function PostLink({ post }: { post: PostBrief }) {
  return <li><ReadyLink likely href={`/post/${post.id}`} className="panel inner block p-3.5 sm:p-4"><BriefCard post={post} large /></ReadyLink></li>;
}

function OpenTarget({ href, label }: { href: string; label: string }) {
  const style = buttonStyles({ variant: "signal", className: "mt-5" });
  return href.startsWith("/")
    ? <ReadyLink href={href} className={style}>{label}</ReadyLink>
    : <a href={href} target="_blank" rel="noopener noreferrer" className={style}>{label}<ArrowUpRight className="size-4" aria-hidden /></a>;
}
