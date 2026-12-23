import { ReadyLink } from "@/components/ui/ready-link";
import { BoardCounts, BoardIcon, type BoardItem } from "./board-card";

/** 小号的板块入口，用在搜索结果里。 */
export function BoardTile({ board }: { board: BoardItem }) {
  return (
    <li className="panel relative flex min-w-0 items-center gap-3 p-3 transition-shadow hover:shadow-lift">
      <BoardIcon board={board} className="size-11" />
      <div className="min-w-0 flex-1">
        <h2 className="truncate leading-snug font-bold"><ReadyLink href={`/board/${board.id}`} title={board.name} className="cover after:absolute after:inset-0 after:rounded-panel">{board.name}</ReadyLink></h2>
        <BoardCounts board={board} className="text-[13px]" />
      </div>
    </li>
  );
}
