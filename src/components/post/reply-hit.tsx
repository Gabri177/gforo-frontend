import { CornerDownRight } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ReadyLink } from "@/components/ui/ready-link";
import { UserName } from "@/components/ui/user-name";
import { displayName, type ReplyHit } from "@/lib/api/types";
import type { Dictionary, Lang } from "@/lib/i18n/dictionaries";
import { timeAgo, toPlainText } from "@/lib/utils";

const BEFORE = 40;
const LENGTH = 220;

/** 从提到关键词的地方往前一点开始，不然长回复里看不到它。 */
function excerpt(content: string, keyword: string): string {
  const text = toPlainText(content, 5000);
  const at = text.toLowerCase().indexOf(keyword.toLowerCase());
  const from = at > BEFORE * 2 ? at - BEFORE : 0;
  const part = Array.from(text.slice(from)).slice(0, LENGTH).join("");
  return `${from ? "…" : ""}${part}${text.length - from > part.length ? "…" : ""}`;
}

function Highlight({ text, keyword }: { text: string; keyword: string }) {
  const parts = text.split(new RegExp(`(${keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
  return parts.map((part, index) => (index % 2 ? <mark key={index} className="rounded-[1em_0.4em_0.9em_0.45em/0.5em_1em_0.4em_0.9em] box-decoration-clone bg-signal/45 px-0.5 text-ink">{part}</mark> : part));
}

/** 搜到的一条回复。点了直接到帖子里的那一层。 */
export function ReplyHitCard({ hit, keyword, t, lang, now }: { hit: ReplyHit; keyword: string; t: Dictionary; lang: Lang; now: number }) {
  const name = displayName(hit.author, t.thread.deletedUser);
  return (
    <li className="panel relative p-4 transition-shadow hover:shadow-lift sm:p-5">
      <p className="flex items-center gap-2 text-sm">
        <Avatar src={hit.author?.headerUrl} name={name} className="size-7 text-xs" />
        <UserName className="font-semibold">{name}</UserName>
        <time dateTime={hit.createTime} className="shrink-0 text-[13px] text-muted">{timeAgo(hit.createTime, lang, now)}</time>
      </p>
      <p className="mt-2 leading-relaxed wrap-anywhere">
        <ReadyLink href={`/post/${hit.postId}?reply=${hit.id}`} className="cover after:absolute after:inset-0 after:rounded-panel"><Highlight text={excerpt(hit.content, keyword)} keyword={keyword} /></ReadyLink>
      </p>
      <p className="mt-2 flex items-center gap-1.5 text-[13px] text-muted"><CornerDownRight className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{hit.postTitle}</span></p>
    </li>
  );
}
