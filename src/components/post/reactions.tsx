"use client";

import { SmilePlus } from "lucide-react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { useRef, useState, type CSSProperties } from "react";
import { Splash } from "@/components/ui/liquid";
import { Rolling } from "@/components/ui/rolling";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { setReaction } from "@/lib/actions/social";
import { attempt } from "@/lib/attempt";
import { useLang } from "@/lib/i18n/client";
import { rememberIntent } from "@/lib/intent";
import { play } from "@/lib/motion";
import { chooseReaction, useReacted } from "@/lib/reacted";
import { REACTIONS, reactionWords, type Reaction, type ReactionKind } from "@/lib/reactions";
import { cn } from "@/lib/utils";
import { actionStyles } from "./like-button";
import { ReactionFace } from "./reaction-face";

type Props = {
  kind: "post" | "comment"; id: number;
  /** 这一条收到的，没有就是空的 */
  reactions: Reaction[];
  loginHref: string | null; allowed: boolean;
};

/** 一条内容的表情：已经有的排成一排，点一下跟着回应；最后的笑脸打开一盘，选哪个，哪个就飞过来。 */
export function Reactions({ kind, id, reactions, loginHref, allowed }: Props) {
  const lang = useLang();
  const w = reactionWords[lang];
  const showError = useActionError();
  const [open, setOpen] = useState(false);
  const [splash, setSplash] = useState<{ kind: ReactionKind; times: number } | null>(null);
  const row = useRef<HTMLSpanElement>(null);
  const key = `react-${kind}-${id}`;
  const server = reactions.find(({ mine }) => mine)?.kind ?? null;
  const mine = useReacted(key, server);
  const count = (face: ReactionKind) => (reactions.find((item) => item.kind === face)?.count ?? 0) - (server === face ? 1 : 0) + (mine === face ? 1 : 0);
  const shown = REACTIONS.filter((face) => count(face) > 0);

  const choose = (face: ReactionKind, from?: Element) => {
    const next = mine === face ? null : face;
    const start = from?.getBoundingClientRect();
    if (next) setSplash((last) => ({ kind: face, times: (last?.times ?? 0) + 1 }));
    void chooseReaction(key, mine, next, async (wanted) => {
      const result = await attempt(setReaction(kind, id, wanted));
      if (!result.ok) showError(result, () => choose(face));
      return result.ok;
    });
    setOpen(false);
    // 从盘子里飞到那一排里自己的位置
    if (next && start) requestAnimationFrame(() => {
      const target = row.current?.querySelector(`[data-kind="${face}"]`);
      if (!target) return;
      const end = target.getBoundingClientRect();
      play(target, [{ translate: `${start.left - end.left}px ${start.top - end.top}px`, scale: String(start.width / Math.max(1, end.width)) }, { translate: "0px 0px", scale: "1" }], { duration: 620, spring: true });
    });
  };
  useIntent(key, !loginHref && allowed, () => setOpen(true));
  if (!shown.length && !loginHref && !allowed) return null;

  const pill = (face: ReactionKind) => {
    const on = mine === face;
    const inside = <><span className="relative grid place-items-center"><ReactionFace kind={face} lively={splash?.kind === face} key={splash?.kind === face ? splash.times : 0} className="size-5.5" />{on && splash?.kind === face && <span key={splash.times} className="absolute inset-0 text-award"><Splash /></span>}</span><Rolling value={count(face)} /></>;
    const look = cn("pop inline-flex h-9 items-center gap-1 rounded-drop px-1.5 text-sm font-semibold text-muted tabular-nums transition-colors", on ? "bg-signal/30 text-ink" : "hover:bg-raised hover:text-ink");
    const label = on ? w.undo(w.names[face]) : w.count(w.names[face], count(face));
    if (loginHref) return <Link key={face} href={loginHref} data-ask="react" data-intent={key} onClick={() => rememberIntent(key)} title={w.names[face]} aria-label={label} className={look}>{inside}</Link>;
    return <button key={face} type="button" disabled={!allowed} aria-pressed={on} title={w.names[face]} aria-label={label} onClick={() => choose(face)} className={look}>{inside}</button>;
  };
  const opener = <SmilePlus className="size-4.5" aria-hidden />;
  return (
    <span ref={row} className="inline-flex flex-wrap items-center">
      {shown.map(pill)}
      {loginHref
        ? <Link href={loginHref} data-ask="react" data-intent={key} onClick={() => rememberIntent(key)} aria-label={w.add} title={w.add} className={cn(actionStyles, "px-2.5")}>{opener}</Link>
        : allowed && (
          <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger aria-label={w.add} title={w.add} className={cn(actionStyles, "px-2.5 aria-expanded:bg-raised aria-expanded:text-ink")}>{opener}</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content side="top" sideOffset={6} collisionPadding={10} aria-label={w.add} className="panel sheet z-40 flex gap-0.5 px-2.5 py-2 shadow-lift outline-none">
                {REACTIONS.map((face, index) => (
                  <button key={face} type="button" aria-pressed={mine === face} onClick={(event) => choose(face, event.currentTarget.firstElementChild ?? undefined)} style={{ "--i": index } as CSSProperties}
                    className={cn("face-choice loose group flex w-12 flex-col items-center gap-1 rounded-stream py-1.5 max-[359px]:w-11", mine === face && "bg-signal/30")}>
                    <ReactionFace kind={face} className="size-8 transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-118 group-focus-visible:-translate-y-1 group-active:scale-90" />
                    <span className="text-[11px] leading-none font-medium whitespace-nowrap text-muted group-hover:text-ink">{lang === "en" ? w.names[face].split(" ")[0] : w.names[face]}</span>
                  </button>
                ))}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        )}
    </span>
  );
}
