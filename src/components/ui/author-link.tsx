import Link from "next/link";
import { knownId, type Author } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { UserName } from "./user-name";

/** 名字，点一下去这个人的主页。已注销的只显示名字。 */
export function AuthorLink({ user, name, className }: { user: Pick<Author, "id"> | null; name: string; className?: string }) {
  const id = knownId(user);
  if (id === null) return <UserName className={className}>{name}</UserName>;
  return <Link href={`/user/${id}`} className={cn("relative z-10 inline-flex max-w-full min-w-0 hover:underline hover:underline-offset-4", className)}><UserName>{name}</UserName></Link>;
}
