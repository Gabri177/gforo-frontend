import { ReadyLink } from "@/components/ui/ready-link";
import { boardColor, boardTint, cn } from "@/lib/utils";
import { BoardGlyph } from "./board-glyph";

/** 帖子上标的板块名。 */
export function BoardChip({ id, name, className }: { id: number; name: string; className?: string }) {
  return (
    <ReadyLink href={`/board/${id}`} style={{ background: boardTint(id) }}
      className={cn("relative z-10 inline-flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-drop px-2.5 text-[13px] font-medium hover:underline hover:underline-offset-4", className)}>
      
      <BoardGlyph name={name} className="size-3.5 shrink-0" strokeWidth={2.2} style={{ color: boardColor(id) }} fallback={<span aria-hidden className="pebble size-2.5 shrink-0" style={{ background: boardColor(id) }} />} /><span className="truncate">{name}</span>
    </ReadyLink>
  );
}
