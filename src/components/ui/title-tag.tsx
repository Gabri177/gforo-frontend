import { hasTitle, type Floor } from "@/lib/api/types";
import { isLevel } from "@/lib/titles";
import { cn } from "@/lib/utils";
import { Badge } from "./badge";

/** 名字旁边的称号：一个徽章加名字。奖励的字深一点，等级淡一点。 */
export function TitleTag({ title, className }: { title: Floor["authorTitle"]; className?: string }) {
  if (!hasTitle(title)) return null;
  const level = isLevel(title);
  return (
    <span title={title.titleDesc || undefined} className={cn("badge-host inline-flex max-w-full min-w-0 items-center gap-1 text-xs", level ? "text-muted" : "font-medium text-award", className)}>
      <Badge art={title} level={level} />
      <bdi className="truncate">{title.titleName}</bdi>
    </span>
  );
}
