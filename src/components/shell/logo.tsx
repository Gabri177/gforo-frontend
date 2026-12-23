import { ReadyLink } from "@/components/ui/ready-link";
import { cn } from "@/lib/utils";

/** 标志是一颗亮着的电梯按钮，G 是 Gforo，也是主楼所在的 G 层。
    旁边放不下名字时，名字会换到下一行，正好被挡住，只留那颗按钮。 */
export function Logo({ className, textClassName }: { className?: string; textClassName?: string }) {
  return (
    <ReadyLink href="/" className={cn("flex h-10 min-w-10 flex-wrap content-start items-center gap-x-2.5 overflow-hidden", className)}>
      <span aria-hidden className="pebble grid size-10 shrink-0 place-items-center bg-signal font-display text-2xl leading-none font-black text-on-signal">G</span>
      <span className={cn("flex h-10 items-center font-display text-[1.6rem] leading-none font-extrabold tracking-tight", textClassName)}>Gforo</span>
    </ReadyLink>
  );
}
