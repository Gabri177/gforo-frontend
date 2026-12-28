import { cn } from "@/lib/utils";

/** 头像角上的一小滴绿水，表示这个人在线。 */
export const OnlineDot = ({ label, className }: { label: string; className?: string }) =>
  <span title={label} className={cn("absolute right-0 bottom-0 size-3.5 pebble bg-ok ring-2 ring-surface", className)}><span className="sr-only">{label}</span></span>;
