import { Check } from "lucide-react";
import { BrickIcon } from "@/components/brick/brick-icon";
import { displayName } from "@/lib/api/types";
import type { BountyCard, BountyView } from "@/lib/bounty";
import { bountyWords } from "@/lib/i18n/features/bounty";
import type { PlayParts } from "@/lib/play";
import { cn, compactNumber, timeUntil, toPlainText } from "@/lib/utils";
import { AcceptButton, AcceptedMark } from "./accept";
import { BountyBox } from "./box";

const tag = "flex shrink-0 items-center gap-1 rounded-drop px-2 py-0.5 text-xs font-semibold tabular-nums";

export const parts: PlayParts<BountyView, BountyCard> = {
  Box: ({ postId, view, isAuthor, loginHref, closed, t, lang, now }) => (
    <BountyBox postId={postId} view={view} isAuthor={isAuthor} loginHref={loginHref} closed={closed} left={Date.parse(view.deadline) > now ? timeUntil(view.deadline, lang, now) : null}
      winnerName={view.winner && displayName(view.winner, t)} answer={view.answer && toPlainText(view.answer, 200)} />
  ),
  Tag: ({ card: { amount, status }, lang }) => {
    const w = bountyWords[lang];
    if (status === "OPEN") return <span className={cn(tag, "bg-award/14 text-award")}><BrickIcon className="size-3.5" />{w.tag(compactNumber(amount, lang))}</span>;
    if (status === "PAID") return <span className={cn(tag, "bg-ok/12 text-ok")}><Check className="size-3" strokeWidth={3.5} aria-hidden />{w.tagPaid}</span>;
    return <span className={cn(tag, "bg-raised text-muted")}>{w.tagReturned}</span>;
  },
  FloorMark: ({ view, floor }) => (view.status === "PAID" && view.commentId === floor.id ? <AcceptedMark commentId={floor.id} amount={view.amount} picked={view.picked} /> : null),
  // 注销了的人收不到砖
  FloorAction: ({ postId, view, isAuthor, floor, t }) => (isAuthor && view.status === "OPEN" && !floor.mine && floor.author ? <AcceptButton postId={postId} commentId={floor.id} name={displayName(floor.author, t)} amount={view.amount} /> : null),
  DockHint: ({ view, isAuthor, lang }) => (view.status === "OPEN" && !isAuthor ? <p className="mb-2 flex w-fit items-center gap-2 rounded-stream bg-award/12 px-4 py-2 text-[15px] font-medium text-award"><BrickIcon className="size-4.5 shrink-0" />{bountyWords[lang].dock(view.amount)}</p> : null),
  deleteNote: (view, lang) => (view.status !== "OPEN" ? null : view.answers > 0 ? bountyWords[lang].deleteNote(view.amount) : bountyWords[lang].deleteBack(view.amount)),
  notice: (title, content, lang) => {
    const w = bountyWords[lang];
    const [amount, gone, quote] = [Number(content.amount) || 0, content.gone === true, String(content.title ?? "") || undefined];
    // 帖子已经不在了，点开去看砖
    const rest = { quote, icon: BrickIcon, tone: 2, ...(gone && { to: "bricks" }) };
    if (title === "BOUNTY_WON") return { text: content.picked === true ? w.noticeWon(amount) : w.noticeWonLiked(amount), ...rest };
    if (title === "BOUNTY_SETTLED") return { text: gone ? w.noticeSettledGone(amount) : w.noticeSettled(amount), ...rest };
    if (title === "BOUNTY_BACK") return { text: gone ? w.noticeBackGone(amount) : w.noticeBack(amount), ...rest };
    return null;
  },
};
