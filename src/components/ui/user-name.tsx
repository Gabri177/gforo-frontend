import { cn } from "@/lib/utils";

/** 昵称。太长时截断，不会撑破版面；bdi 防止从右到左的文字打乱旁边的内容。 */
export function UserName({ children, className }: { children: string; className?: string }) {
  return <bdi title={children} className={cn("min-w-0 max-w-full truncate", className)}>{children}</bdi>;
}
