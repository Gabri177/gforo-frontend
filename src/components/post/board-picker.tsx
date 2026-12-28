"use client";

import { Choose } from "@/components/ui/choose";
import { BoardGlyph } from "@/components/board/board-glyph";
import { Check } from "lucide-react";
import type { CSSProperties, Ref } from "react";
import { useDictionary } from "@/lib/i18n/client";
import { boardColor, boardTint, cn } from "@/lib/utils";

export type BoardChoice = { id: number; name: string; /** 不显示是谁写的 */ anonymous?: boolean };

type Props = {
  id: string; value: string; onChange: (value: string) => void; invalid: boolean; describedBy?: string;
  /** 最可能选的几个，点一下就好 */
  quick: BoardChoice[];
  /** 其余的收在最后一格里 */
  others: BoardChoice[];
  /** 没选就提交时，焦点回到这里 */
  ref?: Ref<HTMLInputElement>;
};

const pill = "h-10 max-w-60 items-center rounded-drop rim text-[15px] font-medium hover:[--rim:var(--ink)]";
const chosen = "[--rim-w:2.2px] [--rim:var(--ink)]";
const missing = "[--rim:var(--danger)]";

/** 选发在哪个板块。 */
export function BoardPicker({ id, value, onChange, invalid, describedBy, quick, others, ref }: Props) {
  const t = useDictionary();
  const inOthers = others.some((board) => String(board.id) === value);
  return (
    <div role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={describedBy} className="flex gap-2 sm:flex-wrap">
      {/* 手机上排成一行，横着滑；“其他板块”一直在右边 */}
      <div className="no-scrollbar -my-1 flex min-w-0 gap-2 py-1 max-sm:-ml-5 max-sm:flex-1 max-sm:overflow-x-auto max-sm:mask-[linear-gradient(90deg,#000_calc(100%-22px),transparent)] max-sm:pr-5 max-sm:pl-5 sm:contents">
        {quick.map((board, index) => (
          <label key={board.id} style={{ "--tint": boardTint(board.id), "--color": boardColor(board.id) } as CSSProperties} className="group relative max-w-full min-w-0 cursor-pointer max-sm:max-w-52 max-sm:shrink-0">
            <input ref={index === 0 ? ref : undefined} type="radio" name={id} value={board.id} checked={String(board.id) === value} onChange={() => onChange(String(board.id))}
              className="peer absolute inset-0 cursor-pointer opacity-0" />
            <span className={cn(pill, "flex gap-2 px-3.5 peer-checked:[--fill:var(--tint)] peer-checked:[--rim:var(--color)] peer-checked:font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink", invalid && missing)}>
              <BoardGlyph name={board.name} className="size-4 shrink-0 text-(--color) group-has-checked:hidden" fallback={<span aria-hidden className="pebble size-2.5 shrink-0 bg-(--color) group-has-checked:hidden" />} /><Check aria-hidden strokeWidth={3} className="pop hidden size-4 shrink-0 text-(--color) group-has-checked:block" /><span className="truncate">{board.name}</span>
            </span>
          </label>
        ))}
      </div>
      {others.length > 0 && (
        <Choose label={t.editor.otherBoards} placeholder={t.editor.otherBoards} value={inOthers ? value : ""} onChange={onChange}
          options={others.map((board) => ({ value: String(board.id), label: board.name, icon: <BoardGlyph name={board.name} style={{ color: boardColor(board.id) }} className="size-4 shrink-0" fallback={<span aria-hidden style={{ background: boardColor(board.id) }} className="pebble mx-[3px] size-2.5 shrink-0" />} /> }))}
          className={cn("h-10 w-auto max-w-60 rounded-drop text-[15px] font-medium hover:[--rim:var(--ink)] max-sm:w-34 max-sm:shrink-0", inOthers && chosen, invalid && missing)} />
      )}
    </div>
  );
}
