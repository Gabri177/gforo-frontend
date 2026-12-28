import { Hourglass, MessageCircle, PenLine } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { Heading } from "@/components/ui/heading";
import { ReadyLink } from "@/components/ui/ready-link";
import { toBriefs } from "@/lib/api/briefs";
import { getBlockedIds, requestTime } from "@/lib/api/queries";
import { getMemories } from "@/lib/api/town";
import { knownId } from "@/lib/api/types";
import { townWords } from "@/lib/i18n/features/town";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { howLongAgo } from "@/lib/town/dates";
import { boardColor, compactNumber } from "@/lib/utils";
import { StampArt } from "./stamp";

/** 摆成两排刚好 */
const SHOWN = 8;
/** 有几张时一排放几张，不让最后一排孤零零剩一张 */
const ACROSS: Record<number, number> = { 1: 3, 2: 3, 3: 3, 5: 5, 6: 3 };

/** 往年的今天，这里的人在聊什么：一叠寄回来的明信片。 */
export async function Memories() {
  const [lang, t, posts, blocked, now] = await Promise.all([getLang(), getDictionary(), getMemories(), getBlockedIds(), requestTime()]);
  const w = townWords[lang];
  const visible = posts.filter(({ user }) => !blocked.has(knownId(user) ?? 0)).slice(0, SHOWN);
  const cards = (await toBriefs(visible, t)).map((brief, i) => ({ ...brief, time: visible[i].discussPosts.createTime }));
  return (
    <section aria-labelledby="memories-title">
      <Heading id="memories-title" icon={Hourglass} tone={7} className="px-1">{w.memories}</Heading>
      {cards.length ? (
        <ul className="postcards no-scrollbar" style={{ "--across": ACROSS[cards.length] ?? 4 } as React.CSSProperties}>
          {cards.map(({ id, title, excerpt, author, avatar, board, replies, picture, time }, i) => {
            const { years, months } = howLongAgo(time, now);
            return (
              <li key={id}>
                <ReadyLink href={`/post/${id}`} className="postcard group" data-shape={i % 3} style={{ "--c": boardColor(board?.id ?? 0) } as React.CSSProperties}>
                  <span className="postcard-front">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {picture ? <img src={picture} alt="" loading="lazy" decoding="async" /> : <span className="postcard-words" aria-hidden>{excerpt || title}</span>}
                    <span aria-hidden className="postcard-stamp"><StampArt seed={id} /></span>
                    <time dateTime={time} className="postcard-mark"><b>{years > 0 ? w.yearsAgo(years) : w.monthsAgo(months)}</b></time>
                  </span>
                  <span className="postcard-back">
                    <span className="line-clamp-2 leading-snug font-bold wrap-anywhere">{title}</span>
                    <span className="mt-1.5 flex min-w-0 items-center gap-2 text-sm text-muted">
                      <Avatar src={avatar} name={author} className="size-6" /><span className="min-w-0 flex-1 truncate">{author}</span>
                      <span className="flex shrink-0 items-center gap-1 tabular-nums" aria-label={w.replied(String(replies))}><MessageCircle className="size-4" aria-hidden />{compactNumber(replies, lang)}</span>
                    </span>
                  </span>
                </ReadyLink>
              </li>
            );
          })}
        </ul>
      ) : <Empty pet="reading" icon={Hourglass} tone={7} title={w.noMemories} className="mt-4" action={<ReadyLink href="/new" className={buttonStyles({ variant: "signal" })}><PenLine className="size-4.5" aria-hidden />{w.write}</ReadyLink>}>{w.keepOne}</Empty>}
    </section>
  );
}
