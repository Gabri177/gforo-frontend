"use client";

import { ArrowDown, ArrowUp, Check, CloudOff, Search, SearchX, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { BriefCard } from "@/components/post/brief-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { ANNOUNCEMENT_LIMITS as MAX } from "@/lib/announcements";
import { useDictionary } from "@/lib/i18n/client";
import type { PostBrief } from "@/lib/post-brief";
import { cn } from "@/lib/utils";

const TYPING_MS = 250;
const GIVE_UP_MS = 12_000;

type Found = { query: string; posts: PostBrief[] | "failed" };

/** 打字停一下再去找。还没打字时，列出最近的帖子。 */
function useFound(open: boolean, query: string) {
  const [found, setFound] = useState<Found | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      const posts: Found["posts"] = await fetch(`/posts/find?${new URLSearchParams({ q: query })}`, { signal: AbortSignal.any([stop.signal, AbortSignal.timeout(GIVE_UP_MS)]) })
        .then(async (response): Promise<Found["posts"]> => (response.ok ? response.json() : "failed")).catch(() => "failed");
      if (!stop.signal.aborted) setFound({ query, posts });
    }, query ? TYPING_MS : 0);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [open, query, round]);
  return { found, retry: () => { setFound(null); setRound((n) => n + 1); } };
}

const icon = "pebble grid size-9 shrink-0 place-items-center text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-30";

type Props = { id: string; picked: PostBrief[]; onChange: (posts: PostBrief[]) => void; onAdd: (post: PostBrief) => void };

/** 给公告选帖子：搜标题，或者直接贴链接。选好的列在上面，可以排先后、去掉。 */
export function PostPicker({ id, picked, onChange, onAdd }: Props) {
  const t = useDictionary().announcementAdmin;
  const retryLabel = useDictionary().errors.retry;
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const query = text.trim();
  const { found, retry } = useFound(open, query);
  const full = picked.length >= MAX.posts;
  const posts = found && found.posts !== "failed" ? found.posts : [];
  const has = (post: PostBrief) => picked.some((other) => other.id === post.id);
  const move = (index: number, by: number) => {
    const next = [...picked];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  };
  const add = (post: PostBrief) => {
    if (has(post) || full) return;
    onAdd(post);
    setText("");
    setOpen(false);
  };
  const point = (index: number) => {
    setAt(index);
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // 输入法选字时按的回车、方向键不算
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (open && posts[at] && found?.query === query) add(posts[at]);
      else setOpen(true);
    } else if (event.key === "Escape" && open) {
      // 只收起列表；窗口那边认得出来，不会跟着关，见 components/ui/modal.tsx
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      if (posts.length) point((at + (event.key === "ArrowDown" ? 1 : posts.length - 1)) % posts.length);
    }
  };
  return (
    <div className="space-y-2">
      {picked.length > 0 && (
        <ul className="space-y-2">
          {picked.map((post, index) => (
            <li key={post.id} className="flex items-center gap-1 rounded-stream bg-raised py-2.5 pr-3 pl-4">
              <BriefCard post={post} tight className="flex-1" />
              {picked.length > 1 && <span className="flex shrink-0 max-sm:flex-col">
                <button type="button" className={cn(icon, "max-sm:h-7")} disabled={!index} aria-label={t.forward(post.title)} onClick={() => move(index, -1)}><ArrowUp className="size-4" aria-hidden /></button>
                <button type="button" className={cn(icon, "max-sm:h-7")} disabled={index === picked.length - 1} aria-label={t.backward(post.title)} onClick={() => move(index, 1)}><ArrowDown className="size-4" aria-hidden /></button>
              </span>}
              <button type="button" className={icon} aria-label={t.dropPost(post.title)} onClick={() => onChange(picked.filter((other) => other !== post))}><X className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      {full ? <p className="text-sm text-muted">{t.postsFull}</p> : (
        <div onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
          <span className="relative block">
            <Search className="pointer-events-none absolute inset-y-0 left-4 z-1 my-auto size-[18px] text-muted" aria-hidden />
            <Input id={id} type="search" role="combobox" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={t.findPost} aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && posts[at] ? `${id}-${posts[at].id}` : undefined}
              value={text} onChange={(event) => { setText(event.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKeyDown} inputClassName="pl-11" />
          </span>
          {open && (
            // 按下时不让输入框失去焦点，不然列表先收起来，就点不到了
            <div className="mt-2" onMouseDown={(event) => event.preventDefault()}>
              {!query && posts.length > 0 && <p className="mb-1 px-2 text-[13px] font-semibold text-muted">{t.recentPosts}</p>}
              {!found ? <Waiting />
                : found.posts === "failed" ? <p role="alert" className="flex items-center gap-2 px-2 py-2 text-sm text-muted"><CloudOff className="size-4 shrink-0" aria-hidden /><span className="min-w-0 flex-1">{t.findFailed}</span><Button size="sm" onClick={retry}>{retryLabel}</Button></p>
                : !posts.length ? <p role="status" className="flex items-center gap-2 px-2 py-2 text-sm text-muted"><SearchX className="size-4 shrink-0" aria-hidden /><span className="min-w-0 wrap-anywhere">{t.noPost(found.query)}</span></p>
                : (
                  <ul ref={list} id={`${id}-list`} role="listbox" aria-label={t.findPost} className={cn("fade-ends max-h-72 overflow-y-auto overscroll-contain transition-opacity", found.query !== query && "opacity-50")}>
                    {posts.map((post, index) => (
                      <li key={post.id} id={`${id}-${post.id}`} role="option" aria-selected={has(post)} data-fresh={index === at ? "" : undefined} onClick={() => add(post)} onPointerMove={() => at !== index && setAt(index)}
                        className={cn("wash flex items-center gap-2 px-2.5 py-2", has(post) ? "opacity-55" : "cursor-pointer")}>
                        <BriefCard post={post} className="flex-1" />
                        {has(post) && <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-ok"><Check className="size-4" strokeWidth={3} aria-hidden />{t.picked}</span>}
                      </li>
                    ))}
                  </ul>
                )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Waiting() {
  return (
    <div aria-hidden>
      {["w-3/5", "w-4/5", "w-1/2"].map((width) => <div key={width} className="loading flex items-center gap-3 px-2.5 py-2"><span className="pebble size-9 shrink-0 bg-raised" /><span className="flex-1 space-y-1.5"><span className={cn("block h-4 rounded-drop bg-raised", width)} /><span className="block h-3 w-1/3 rounded-drop bg-raised" /></span></div>)}
    </div>
  );
}
