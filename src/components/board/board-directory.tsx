"use client";

import { Hammer, Search, SearchX } from "lucide-react";
import { useId, useState } from "react";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { findBoards } from "@/lib/boards";
import { PROPOSAL_LIMITS } from "@/lib/bricks";
import { useDictionary } from "@/lib/i18n/client";
import { BoardCard, type BoardItem } from "./board-card";
import { Empty } from "@/components/ui/empty";

/** 全部板块，可以按名字或简介筛选。板块一次就取完了，所以在浏览器里筛。 */
export function BoardDirectory({ boards }: { boards: BoardItem[] }) {
  const t = useDictionary();
  const id = useId();
  const [query, setQuery] = useState("");
  const shown = findBoards(boards, query);
  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 z-1 left-3.5 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
        <label htmlFor={id} className="sr-only">{t.boards.filter}</label>
        <Input id={id} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.boards.filter} autoComplete="off" inputClassName="pl-10" />
      </div>
      <p role="status" className="sr-only">{query.trim() && t.boards.count(shown.length)}</p>
      {shown.length ? (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((board) => <BoardCard key={board.id} board={board} />)}
        </ul>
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
