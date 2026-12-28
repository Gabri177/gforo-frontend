import { LayoutGrid } from "lucide-react";
import { ReadyLink } from "@/components/ui/ready-link";
import { BoardIcon, type BoardItem } from "./board-card";

/** 首页的一排板块。手机上左右滑；电脑上只显示排得下的那一行，其余的在“全部板块”里。 */
export function BoardStrip({ boards, all, label }: { boards: BoardItem[]; /** 最后一格写的字 */ all: string; label: string }) {
  const cell = "group flex flex-col items-center gap-2 text-center max-md:w-[72px]";
  const name = "-mx-1 w-[calc(100%+0.5rem)] line-clamp-2 leading-tight text-balance wrap-anywhere hyphens-auto text-[13px] font-medium";
  return (
    <nav aria-label={label} className="flex gap-2 max-md:-mx-3">
      <ul className="no-scrollbar min-w-0 flex-1 max-md:flex max-md:gap-2 max-md:overflow-x-auto max-md:px-3 md:grid md:auto-rows-[0] md:grid-cols-[repeat(auto-fill,minmax(68px,1fr))] md:grid-rows-[auto] md:gap-x-2 md:overflow-hidden">
        {boards.map((board) => (
          <li key={board.id} className="min-w-0 max-md:shrink-0">
            <ReadyLink href={`/board/${board.id}`} title={board.name} className={cell}>
              <BoardIcon board={board} className="size-14 text-[1.35rem]" />
              <span className={name}>{board.name}</span>
            </ReadyLink>
          </li>
        ))}
        <li className="shrink-0 md:hidden"><AllBoards label={all} className={cell} /></li>
      </ul>
      <AllBoards label={all} className={`${cell} w-[68px] shrink-0 max-md:hidden`} />
    </nav>
  );
}

function AllBoards({ label, className }: { label: string; className: string }) {
  return (
    <ReadyLink href="/boards" className={className}>
      <span className="pebble grid size-14 place-items-center bg-surface"><LayoutGrid className="size-5" aria-hidden /></span>
      <span className="-mx-1 w-[calc(100%+0.5rem)] line-clamp-2 leading-tight text-balance wrap-anywhere hyphens-auto text-[13px] font-medium">{label}</span>
    </ReadyLink>
  );
}
