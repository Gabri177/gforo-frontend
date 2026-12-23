"use client";

import { Check, CloudOff, Search, SearchX } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useDictionary } from "@/lib/i18n/client";
import type { PostBrief } from "@/lib/post-brief";
import { recentPosts } from "@/lib/reading";
import { cn } from "@/lib/utils";
import { BriefCard } from "./brief-card";

const TYPING_MS = 250;
const GIVE_UP_MS = 12_000;
/** 先列这么多个刚看过的，和 posts/find 里的一样 */
const SEEN_SHOWN = 4;

type Found = { query: string; posts: PostBrief[] | "failed"; /** 前面有几个是刚看过的 */ seen: number };

/** 正在看的这个帖子，没打字时不列出来，没人会在帖子里引用它自己。 */
const openPost = () => Number(/\/post\/(\d+)/.exec(location.pathname)?.[1]);

/** 打字停一下再去找。还没打字时，列出刚看过的和最新的。 */
function useFound(open: boolean, query: string) {
  const [found, setFound] = useState<Found | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      const here = query ? 0 : openPost();
      const seen = query ? [] : recentPosts().filter((id) => id !== here).slice(0, SEEN_SHOWN);
      const posts: Found["posts"] = await fetch(`/posts/find?${new URLSearchParams(query ? { q: query } : { seen: seen.join(",") })}`, { signal: AbortSignal.any([stop.signal, AbortSignal.timeout(GIVE_UP_MS)]) })
        .then(async (response): Promise<Found["posts"]> => (response.ok ? ((await response.json()) as PostBrief[]).filter(({ id }) => id !== here) : "failed")).catch(() => "failed");
      if (stop.signal.aborted) return;
      const rest = posts === "failed" ? 0 : posts.findIndex(({ id }) => !seen.includes(id));
      setFound({ query, posts, seen: rest < 0 ? posts.length : rest });
    }, query ? TYPING_MS : 0);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [open, query, round]);
  return { found, retry: () => { setFound(null); setRound((n) => n + 1); } };
}

type Props = {
  id: string;
  onPick: (post: PostBrief) => void;
  /** 已经选过的，列出来但不能再选 */
  has?: (post: PostBrief) => boolean;
  /** 列表一直开着；不写的话，点了输入框才出来 */
  always?: boolean;
  autoFocus?: boolean;
  /** 列表已经收起来时，再按 Esc */
  onEscape?: () => void;
  searchClassName?: string;
  listClassName?: string;
};

/** 搜帖子：打标题里的字，或者直接贴链接。 */
export function PostSearch({ id, onPick, has = () => false, always = false, autoFocus, onEscape, searchClassName, listClassName = "max-h-72" }: Props) {
  const t = useDictionary().quote;
  const retryLabel = useDictionary().errors.retry;
  const [text, setText] = useState("");
  const [opened, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const open = always || opened;
  const query = text.trim();
  const { found, retry } = useFound(open, query);
  const posts = found && found.posts !== "failed" ? found.posts : [];
  const pick = (post: PostBrief) => {
    if (has(post)) return;
    onPick(post);
    setText("");
    setOpen(false);
  };
  const point = (index: number) => {
    setAt(index);
    list.current?.querySelectorAll("[role=option]")[index]?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // 输入法选字时按的回车、方向键不算
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (open && posts[at] && found?.query === query) pick(posts[at]);
      else setOpen(true);
    } else if (event.key === "Escape" && (opened || onEscape)) {
      // 只收起列表；窗口那边认得出来，不会跟着关，见 components/ui/modal.tsx
      if (always || !opened) { event.stopPropagation(); onEscape?.(); }
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      if (posts.length) point((at + (event.key === "ArrowDown" ? 1 : posts.length - 1)) % posts.length);
    }
  };
  const heading = (index: number) => (query || !found ? null : index === 0 ? (found.seen ? t.seen : t.latest) : index === found.seen ? t.latest : null);
  return (
    <div onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
      <span className={cn("relative block", searchClassName)}>
        <Search className="pointer-events-none absolute inset-y-0 left-4 z-1 my-auto size-[18px] text-muted" aria-hidden />
        <Input id={id} type="search" role="combobox" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus={autoFocus} placeholder={t.find} aria-label={t.find} aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && posts[at] ? `${id}-${posts[at].id}` : undefined}
          value={text} onChange={(event) => { setText(event.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKeyDown} inputClassName="pl-11" />
      </span>
      {open && (
        // 按下时不让输入框失去焦点，不然列表先收起来，就点不到了
        <div className="mt-2" onMouseDown={(event) => event.preventDefault()}>
          {!found ? <Waiting className={always ? listClassName : undefined} />
            : found.posts === "failed" ? <p role="alert" className="flex items-center gap-2 px-2 py-2 text-sm text-muted"><CloudOff className="size-4 shrink-0" aria-hidden /><span className="min-w-0 flex-1">{t.failed}</span><Button size="sm" onClick={retry}>{retryLabel}</Button></p>
            : !posts.length ? <p role="status" className="flex items-center gap-2 px-2 py-2 text-sm text-muted"><SearchX className="size-4 shrink-0" aria-hidden /><span className="min-w-0 wrap-anywhere">{t.none(found.query)}</span></p>
            : (
              <ul ref={list} id={`${id}-list`} role="listbox" aria-label={t.find} className={cn("fade-ends overflow-y-auto overscroll-contain transition-opacity", listClassName, found.query !== query && "opacity-50")}>
                {posts.map((post, index) => (
                  <Fragment key={post.id}>
                    {heading(index) && <li role="presentation" className={cn("px-2.5 pb-0.5 text-[13px] font-semibold text-muted", index ? "pt-3" : "pt-1.5")}>{heading(index)}</li>}
                    <li id={`${id}-${post.id}`} role="option" aria-selected={has(post)} data-fresh={index === at ? "" : undefined} onClick={() => pick(post)} onPointerMove={() => at !== index && setAt(index)}
                      className={cn("wash flex items-center gap-2 px-2.5 py-2", has(post) ? "opacity-55" : "cursor-pointer")}>
                      <BriefCard post={post} className="flex-1" />
                      {has(post) && <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-ok"><Check className="size-4" strokeWidth={3} aria-hidden />{t.added}</span>}
                    </li>
                  </Fragment>
                ))}
              </ul>
            )}
        </div>
      )}
    </div>
  );
}

function Waiting({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("overflow-hidden", className)}>
      {["w-3/5", "w-4/5", "w-1/2"].map((width) => <div key={width} className="loading flex items-center gap-3 px-2.5 py-2"><span className="pebble size-9 shrink-0 bg-raised" /><span className="flex-1 space-y-1.5"><span className={cn("block h-4 rounded-drop bg-raised", width)} /><span className="block h-3 w-1/3 rounded-drop bg-raised" /></span></div>)}
    </div>
  );
}
