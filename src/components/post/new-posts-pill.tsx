"use client";

import { ArrowUp } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Level } from "@/components/ui/liquid";
import { Rolling } from "@/components/ui/rolling";
import type { NewPost } from "@/lib/api/types";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const FACES = 3;

/** 从顶上落下来的一滴：谁发了新帖，几个人就叠几个头像。放在列表最前面，往下看时一直贴在顶栏下面。 */
export function NewPostsPill({ posts, pending, onClick }: { posts: NewPost[]; pending: boolean; onClick: () => void }) {
  const t = useDictionary();
  // 收起来的动画播完之前，上面还显示原来的内容
  const [shown, setShown] = useState(posts);
  const open = posts.length > 0;
  if (open && shown !== posts && (shown.length !== posts.length || shown.some(({ id }, i) => id !== posts[i].id))) setShown(posts);
  const people = [...new Map([...shown].reverse().map((post) => [post.userId, post])).values()].slice(0, FACES);
  const label = shown.length > 99 ? t.feed.newPosts("99+") : t.feed.newPosts(shown.length);
  return (
    <div className="pointer-events-none sticky top-17 z-20 -mt-6 mb-6 flex h-0 justify-center md:top-20">
      <p role="status" className="sr-only">{open && label}</p>
      {shown.length > 0 && (
        <div data-state={open ? "open" : "closed"} onAnimationEnd={(event) => { if (!open && event.target === event.currentTarget) setShown([]); }} className="fall-in afloat h-10">
          <button type="button" onClick={onClick} disabled={!open} aria-busy={pending || undefined}
            className="pointer-events-auto relative isolate flex h-10 items-center gap-2 rounded-stream bg-signal pr-3.5 pl-2 text-[15px] font-semibold whitespace-nowrap text-on-signal transition-colors hover:bg-signal-press aria-busy:cursor-progress">
            {pending && <Level value={0.88} color="#f3b300" className="filling -z-1" />}
            <span aria-hidden className="flex">
              {people.map((post, i) => (
                <span key={post.userId} data-shape={(post.name || "?").length % 4} style={{ zIndex: FACES - i }} className={cn("pop pebble relative bg-signal p-[2px]", i > 0 && "-ml-2.5")}><Avatar src={post.avatar} name={post.name || "?"} className="size-6.5 bg-surface text-xs" /></span>
              ))}
            </span>
            <Rolling value={shown.length}>{label}</Rolling>
            <ArrowUp className="size-4" strokeWidth={2.8} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
