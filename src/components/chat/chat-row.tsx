import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { UserName } from "@/components/ui/user-name";

type Props = { id: number; current: boolean; name: string; avatar: string | null; text: string | null; time?: string; unread?: boolean; /** 给读屏软件念的“未读” */ unreadLabel?: string; /** 在小窗里：用掉打开它时多记的那一步历史 */ replace?: boolean };

/** 一段聊天。私信页的列表和点铃铛弹出的小窗共用。 */
export function ChatRow({ id, current, name, avatar, text, time, unread = false, unreadLabel, replace }: Props) {
  return (
    <li>
      {/* 打开聊天就算读过了，所以不能提前加载 */}
      <Link href={`/messages/${id}`} prefetch={false} replace={replace} data-fresh={unread ? "" : undefined} aria-current={current ? "page" : undefined}
        className="flex items-center gap-3 wash p-2.5">
        <Avatar src={avatar} name={name} className="size-12" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <UserName className="font-semibold">{name}</UserName>
            {time && <span className="shrink-0 text-xs text-muted">{time}</span>}
          </span>
          <span className="flex items-center gap-2">
            <span className={unread ? "min-w-0 flex-1 truncate text-[15px] font-medium" : "min-w-0 flex-1 truncate text-[15px] text-muted"}>{text}</span>
            {unread && <span className="size-2.5 shrink-0 pebble bg-danger"><span className="sr-only">{unreadLabel}</span></span>}
          </span>
        </span>
      </Link>
    </li>
  );
}
