"use client";

import { Hammer, LayoutGrid, Search, SearchX } from "lucide-react";
import { useId, useRef, useState } from "react";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Mark } from "@/components/ui/mark";
import type { Category } from "@/lib/api/types";
import { findBoards } from "@/lib/boards";
import { PROPOSAL_LIMITS } from "@/lib/bricks";
import { useDictionary } from "@/lib/i18n/client";
import { BoardCard, type BoardItem } from "./board-card";
import { Empty } from "@/components/ui/empty";

/** 全部板块，可以按名字或简介筛选。板块一次就取完了，所以在浏览器里筛。 */
export function BoardDirectory({ boards, categories }: { boards: BoardItem[]; categories: Category[] }) {
  const t = useDictionary();
  const id = useId();
  const [query, setQuery] = useState("");
  const shown = findBoards(boards, query);
  const root = useRef<HTMLDivElement>(null);
  // 按站长排好的分类，一类一段；没分类的放最后。正在找的时候不分段
  const known = new Set(categories.map((category) => category.id));
  const groups = query.trim() ? [] : [
    ...categories.map(({ id: key, name }) => ({ key, name, boards: shown.filter((board) => board.categoryId === key) })),
    { key: 0, name: t.boards.others, boards: shown.filter((board) => !known.has(board.categoryId ?? 0)) },
  ].filter((group) => group.boards.length);
  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 z-1 left-3.5 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
        <label htmlFor={id} className="sr-only">{t.boards.filter}</label>
        <Input id={id} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.boards.filter} autoComplete="off" inputClassName="pl-10" />
      </div>
      <p role="status" className="sr-only">{query.trim() && t.boards.count(shown.length)}</p>
      {shown.length ? (
        groups.length > 1 ? (
          <div ref={root} className="space-y-7">
            {groups.length > 2 && (
              <div className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3 md:flex-wrap">
                {groups.map(({ key, name }) => <button key={key} type="button" onClick={() => root.current?.querySelector(`[data-category="${key}"]`)?.scrollIntoView()} className="h-9 max-w-48 shrink-0 truncate rounded-drop bg-surface px-3.5 text-sm font-semibold text-muted transition-colors hover:text-ink">{name}</button>)}
              </div>
            )}
            {groups.map((group) => (
              <section key={group.key} data-category={group.key} aria-label={group.name} className="scroll-mt-24">
                <h2 className="mb-3 flex items-center gap-2.5 px-1 text-xl font-bold"><Mark icon={LayoutGrid} tone={group.key ? (group.key % 8) + 1 : 6} className="size-8" /><span className="min-w-0 truncate">{group.name}</span><span className="text-sm font-semibold text-muted tabular-nums">{group.boards.length}</span></h2>
                <BoardGrid boards={group.boards} />
              </section>
            ))}
          </div>
        ) : <BoardGrid boards={shown} />
      ) : (
        <Empty pet="looking" icon={SearchX} tone={7} action={(
          <>
            <Button onClick={() => setQuery("")}>{t.boards.clear}</Button>
            <Link href={`/proposals?name=${encodeURIComponent(query.trim().slice(0, PROPOSAL_LIMITS.name))}`} className={buttonStyles({ variant: "signal", className: "max-w-full" })}><Hammer className="size-[18px] shrink-0" aria-hidden /><span className="truncate">{t.proposals.suggest(query.trim())}</span></Link>
          </>
        )}>{t.boards.noMatch(query.trim())}</Empty>
      )}
    </div>
  );
}

const BoardGrid = ({ boards }: { boards: BoardItem[] }) => (
  <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{boards.map((board) => <BoardCard key={board.id} board={board} />)}</ul>
);
