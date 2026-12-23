import { PencilLine } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ReadyLink } from "@/components/ui/ready-link";
import { getCurrentUser } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import { getDictionary } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";

/** 首页最上面的一条：登录后是发帖入口，没登录时长得一样，点了先问要不要去登录。 */
export async function Opener() {
  const [t, user] = await Promise.all([getDictionary(), getCurrentUser()]);
  const row = "relative flex h-17 items-center gap-7 pr-6 pl-2.5 text-muted [--drop-size:4.25rem]";
  const water = <span aria-hidden className="opener-water"><span /><span /></span>;
  if (!user) {
    return (
      <ReadyLink href="/new" className={row}>
        {water}
        <span aria-hidden className="tint-signal pebble relative grid size-12 shrink-0 place-items-center"><PencilLine className="size-5" /></span>
        <span className="relative min-w-0 flex-1 truncate text-ink">{t.home.welcome}</span>
        <span className="relative shrink-0 text-sm max-sm:hidden">{t.home.join}</span>
      </ReadyLink>
    );
  }
  if (!can(user, "post:publish")) return null;
  return (
    <ReadyLink href="/new" className={row}>
      {water}
      <Avatar src={user.headerUrl} name={displayName(user, "")} className="relative size-12" />
      <span className="relative min-w-0 flex-1 truncate">{t.home.compose}</span>
      <PencilLine className="relative size-5 shrink-0" aria-hidden />
    </ReadyLink>
  );
}
