import { avatarNumber, avatarUrl, isBorrowed } from "@/lib/avatars";
import { cn, firstLetter } from "@/lib/utils";
import { RemoteImage } from "./remote-image";

/** 头像加载失败时显示首字。 */
export function Avatar({ src, name, className }: { src: string | null | undefined; name: string; className?: string }) {
  const number = src ? avatarNumber(src) : null;
  const base = cn("pebble size-9 shrink-0 overflow-hidden bg-raised", className);
  return (
    <RemoteImage data-anon={isBorrowed(src) || undefined} data-face data-shape={name.length % 4} src={number ? avatarUrl(number) : src} className={cn(base, "object-cover")}
      fallback={<span aria-hidden data-face data-shape={name.length % 4} className={cn(base, "grid place-items-center font-bold text-muted")}>{firstLetter(name)}</span>} />
  );
}
