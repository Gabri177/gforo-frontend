"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { BriefCard } from "@/components/post/brief-card";
import { PostSearch } from "@/components/post/post-search";
import { ANNOUNCEMENT_LIMITS as MAX } from "@/lib/announcements";
import { useDictionary } from "@/lib/i18n/client";
import type { PostBrief } from "@/lib/post-brief";
import { cn } from "@/lib/utils";

const icon = "pebble grid size-9 shrink-0 place-items-center text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-30";

type Props = { id: string; picked: PostBrief[]; onChange: (posts: PostBrief[]) => void; onAdd: (post: PostBrief) => void };

/** 给公告选帖子：搜标题，或者直接贴链接。选好的列在上面，可以排先后、去掉。 */
export function PostPicker({ id, picked, onChange, onAdd }: Props) {
  const t = useDictionary().announcementAdmin;
  const full = picked.length >= MAX.posts;
  const has = (post: PostBrief) => picked.some((other) => other.id === post.id);
  const move = (index: number, by: number) => {
    const next = [...picked];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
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
      {full ? <p className="text-sm text-muted">{t.postsFull}</p> : <PostSearch id={id} has={has} onPick={onAdd} />}
    </div>
  );
}
