"use client";

import { BellRing, Check, LogOut, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/field";
import { ResultDrop } from "@/components/ui/liquid";
import { Rolling } from "@/components/ui/rolling";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { checkInToday, joinTeam, leaveTeam, moreTeams, nudgeMate } from "@/lib/actions/rounds";
import { displayName } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { challengeWords } from "@/lib/i18n/features/challenge";
import { keepDetail, rememberIntent, takeDetail } from "@/lib/intent";
import { play } from "@/lib/motion";
import type { ChallengeView, Mate, MyTeam, Team } from "@/lib/play-views";
import { cn, compactNumber } from "@/lib/utils";
import { drip } from "../drip";
import { FlagIcon } from "../play-icons";
import { useView } from "../use-view";

type Props = { postId: number; view: ChallengeView; loginHref: string | null; closed: boolean };
type Where = { teamId?: number; fresh?: boolean };
const WATER = "var(--line-5)", NOTE_MAX = 60;

/** 今天打过以后马上该变成的样子。 */
function checkedIn(view: ChallengeView): ChallengeView {
  const team = view.mine;
  if (!team) return view;
  const mates = team.mates.map((mate) => (mate.me ? { ...mate, today: true, marks: `${mate.marks.slice(0, -1)}1` } : mate));
  return { ...view, mine: { ...team, checkIns: team.checkIns + 1, mates } };
}

/** 组队打卡。没进队时，最显眼的是“加入一队”；进了队，最显眼的是“今天打卡”。 */
export function ChallengeBox({ postId, view: fromServer, loginHref, closed }: Props) {
  const lang = useLang();
  const w = challengeWords[lang];
  const { view, pending, act } = useView(fromServer);
  const root = useRef<HTMLElement>(null);
  const [leaving, setLeaving] = useState(false);
  const { mine, days, size, others } = view;
  const active = mine !== null && !mine.done;
  const intent = `team-${postId}`;
  const join = (where: Where) => act(() => joinTeam(postId, where), { then: () => requestAnimationFrame(() => {
    // 进了哪一队就把那一队亮出来，今天的卡就在里面
    const team = root.current?.querySelector<HTMLElement>("[data-team]");
    team?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    play(team, [{ scale: "0.94 0.8", opacity: 0 }, { opacity: 1, offset: 0.4 }, { scale: "1", opacity: 1 }], { duration: 700, spring: true });
  }) });
  const leave = () => act(() => leaveTeam(postId), { failed: () => setLeaving(false), then: () => {
    setLeaving(false);
    requestAnimationFrame(() => play(root.current?.querySelector("[data-join]"), [{ scale: "0.96 0.86", opacity: 0 }, { scale: "1", opacity: 1 }], { duration: 560, spring: true }));
  } });
  // 没登录时点的“加入”，登录后自动进队
  useIntent(intent, !loginHref && !closed, () => { const where = takeDetail(intent) as Where | null; if (!active) join(where ?? {}); });
  const enter = (where: Where, label: string, className: string, name?: string) => loginHref
    ? <Link href={loginHref} data-ask="team" data-intent={intent} data-detail={JSON.stringify(where)} aria-label={name} onClick={() => { keepDetail(intent, where); rememberIntent(intent); }} className={className}>{label}</Link>
    : <button type="button" disabled={pending} aria-label={name} onClick={() => join(where)} className={className}>{label}</button>;
  const n = (value: number) => compactNumber(value, lang);

  return (
    <section ref={root} aria-label={w.name} className="mt-5 rounded-pond bg-raised/70 p-4 sm:p-5">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold"><span className="flex items-center gap-2"><FlagIcon className="size-4.5 shrink-0 text-(--line-5)" aria-hidden />{w.name}</span>
        {view.people > 0 && <span className="flex items-center gap-1.5 font-normal text-muted tabular-nums"><UsersRound className="size-3.5" aria-hidden />{w.people(n(view.people))}</span>}
        {view.finished > 0 && <span className="font-normal text-muted tabular-nums">{w.finished(n(view.finished))}</span>}
      </p>
      {view.goal && <p className="mt-1.5 text-[19px] leading-snug font-bold wrap-anywhere">{view.goal}</p>}
      <p className="mt-1 text-sm text-muted">{w.rule(days, size, view.needed)}</p>

      {mine && <MyTeamCard key={`mine-${mine.id}`} postId={postId} team={mine} view={view} pending={pending} closed={closed} act={act} onLeave={() => setLeaving(true)} />}

      {!active && !closed && (
        <div data-join className="mt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {enter({}, mine ? w.again : w.join, buttonStyles({ variant: "signal", size: "lg", className: pending ? "opacity-70" : undefined }))}
            {enter({ fresh: true }, w.fresh, buttonStyles({ size: "lg" }))}
          </div>
          <p className="mt-2 text-[13px] text-muted">{w.joinHint}</p>
        </div>
      )}
      <Teams key={`others-${mine?.id ?? 0}`} postId={postId} first={others.list} hasMore={others.more} view={view} heading={mine ? w.others : w.teams} enter={active || closed ? null : (team) => enter({ teamId: team.id }, w.joinThis, buttonStyles({ size: "sm" }), w.joinTeam(team.number))} />
      <ConfirmDialog open={leaving} onOpenChange={setLeaving} title={w.leaveTitle} body={w.leaveBody} action={w.leaveAction} icon={LogOut} pending={pending} onConfirm={leave} />
    </section>
  );
}

type TeamProps = { postId: number; team: MyTeam; view: ChallengeView; pending: boolean; closed: boolean; act: ReturnType<typeof useView<ChallengeView>>["act"]; onLeave: () => void };

function MyTeamCard({ postId, team, view, pending, closed, act, onLeave }: TeamProps) {
  const lang = useLang();
  const w = challengeWords[lang];
  const card = useRef<HTMLDivElement>(null);
  const [justNow, setJustNow] = useState(false);
  const me = team.mates.find((mate) => mate.me);
  const everyone = team.mates.length;
  const inToday = team.mates.filter(({ today }) => today).length;
  const doneDays = me ? count(me.marks) : 0;
  const check = (from: Element) => {
    const today = card.current?.querySelector("[data-me] [data-day='now']");
    drip(from, today, WATER);
    setJustNow(true);
    act(() => checkInToday(postId), { guess: checkedIn(view), failed: () => setJustNow(false) });
  };
  return (
    <div ref={card} data-team className="mt-4 rounded-pond bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="font-bold">{w.team(team.number)}<span className="ml-2 text-sm font-normal text-muted">{team.done ? w.ended : w.day(team.day, view.days)}</span></p>
        <p className="text-[13px] text-muted tabular-nums">{w.total(team.checkIns, everyone * view.days)}</p>
      </div>
      <div className="tube mt-2 h-3.5" role="progressbar" aria-valuemin={0} aria-valuemax={everyone * view.days} aria-valuenow={team.checkIns} aria-label={w.total(team.checkIns, everyone * view.days)}>
        {team.checkIns > 0 && <span className={cn(team.checkIns >= everyone * view.days && "full")} style={{ width: `${(team.checkIns / (everyone * view.days)) * 100}%`, "--water": WATER } as React.CSSProperties} />}
      </div>

      {team.done && me && (
        <p className={cn("mt-4 flex items-center gap-3 rounded-stream px-4 py-3", me.finished ? "tint-signal" : "bg-raised")}>
          {me.finished && <ResultDrop />}<span><b>{me.finished ? w.done : w.undone}</b><span className="block text-sm sm:ml-2 sm:inline">{w.doneText(doneDays, view.days)}</span></span>
        </p>
      )}
      {!team.done && me && (me.today
        ? <Note postId={postId} quiet={closed} note={me.note} open={justNow} allIn={inToday === everyone && everyone > 1} pending={pending} act={act} />
        : <Button variant="signal" size="lg" pending={pending} onClick={(event) => check(event.currentTarget)} className="mt-4 w-full text-[17px]">{w.checkIn}</Button>)}

      <ul className="mt-4 space-y-3.5">
        {team.mates.map((mate, index) => <Row key={mate.user?.id ?? `gone-${index}`} mate={mate} days={view.days} done={team.done} postId={postId} canNudge={!team.done && !mate.me && !mate.today && mate.user?.id != null} act={act} />)}
      </ul>
      {!team.done && (
        <div className="mt-3 flex min-h-9 flex-wrap items-center justify-between gap-x-4 text-[13px] text-muted">
          <span>{team.seats > 0 && !closed && w.waiting(team.seats)}</span>
          <Button size="sm" variant="ghost" onClick={onLeave} className="-mr-2 ml-auto text-[13px]"><LogOut className="size-3.5" aria-hidden />{w.leave}</Button>
        </div>
      )}
    </div>
  );
}

const count = (marks: string) => marks.split("1").length - 1;

/** 一个人的每一天：打了的满着，缺的空着，今天的等着。 */
function Row({ mate, days, done, postId, canNudge, act }: { mate: Mate; days: number; done: boolean; postId: number; canNudge: boolean; act: TeamProps["act"] }) {
  const t = useDictionary();
  const w = challengeWords[useLang()];
  const name = displayName(mate.user, t);
  const now = done ? -1 : mate.marks.length - 1;
  const kept = count(mate.marks);
  const missed = mate.marks.length - kept - (now >= 0 && !mate.today ? 1 : 0);
  const nudge = (button: HTMLElement) => {
    play(button.querySelector("svg"), [{ rotate: "0deg" }, { rotate: "-18deg" }, { rotate: "15deg" }, { rotate: "-9deg" }, { rotate: "0deg" }], { duration: 620, easing: "ease-in-out" });
    act(() => nudgeMate(postId, mate.user!.id), { then: () => toast.success(w.sent) });
  };
  return (
    <li data-me={mate.me || undefined}>
      <div className="flex min-h-9 items-center gap-2">
        <Avatar src={mate.user?.headerUrl} name={name} className="size-7 text-xs" />
        <AuthorLink user={mate.user} name={name} className={cn("text-[15px]", mate.me && "font-semibold")} />
        {mate.me && <span className="tint-signal shrink-0 rounded-drop px-2 py-0.5 text-xs font-semibold">{w.me}</span>}
        {done && mate.finished && <ResultDrop className="size-5" />}
        <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[13px] text-muted tabular-nums">
          {canNudge && (mate.nudged
            ? <span className="px-2">{w.nudged}</span>
            : <Button size="sm" variant="ghost" aria-label={w.nudgeName(name)} onClick={(event) => nudge(event.currentTarget)} className="px-2.5 text-[13px]"><BellRing className="size-4" aria-hidden />{w.nudge}</Button>)}
          {mate.today && !done && <Check className="size-4 text-(--line-5)" strokeWidth={3} aria-hidden />}
          <Rolling value={kept} />
        </span>
      </div>
      <div role="img" aria-label={w.row(name, kept, missed)} className="mt-1.5 grid max-w-(--row) gap-[3px]" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))`, "--row": `${days * 25}px` } as React.CSSProperties}>
        {Array.from({ length: days }, (_, day) => {
          const mark = mate.marks[day];
          return <span key={day} className="day-drop" data-day={mark === "1" ? "in" : day === now ? "now" : mark === "0" ? "missed" : undefined} />;
        })}
      </div>
      {mate.note && <p className="mt-1.5 text-sm text-muted wrap-anywhere">“{mate.note}”</p>}
    </li>
  );
}

/** 打完卡才问一句今天怎么样，不写也行。quiet 是帖子锁了或者在禁言，卡照打，话不能留。 */
function Note({ postId, quiet, note, open: justNow, allIn, pending, act }: { postId: number; quiet: boolean; note: string | null; open: boolean; allIn: boolean; pending: boolean; act: TeamProps["act"] }) {
  const w = challengeWords[useLang()];
  const [open, setOpen] = useState(justNow && !quiet);
  const [text, setText] = useState(note ?? "");
  const save = () => { if (text.trim() !== (note ?? "")) act(() => checkInToday(postId, text.trim()), { then: () => setOpen(false) }); else setOpen(false); };
  return (
    <div className="mt-4">
      <p className="flex min-h-9 items-center gap-2 font-semibold"><ResultDrop />{allIn ? w.allIn : w.checkedIn}{!open && !note && !quiet && <Button size="sm" variant="ghost" onClick={() => setOpen(true)} className="ml-auto text-[13px]">{w.addNote}</Button>}</p>
      {open && (
        <form className="unfold" onSubmit={(event) => { event.preventDefault(); save(); }}><div className="flex min-h-0 gap-2 pt-2">
          <Input value={text} maxLength={NOTE_MAX} placeholder={w.note} aria-label={w.addNote} onChange={(event) => setText(event.target.value)} className="h-11" />
          <Button type="submit" pending={pending} disabled={!text.trim()} className="h-11">{w.saveNote}</Button>
        </div></form>
      )}
    </div>
  );
}

function Teams({ postId, first, hasMore, view, heading, enter }: { postId: number; first: Team[]; hasMore: boolean; view: ChallengeView; heading: string; enter: ((team: Team) => React.ReactNode) | null }) {
  const t = useDictionary();
  const lang = useLang();
  const w = challengeWords[lang];
  const showError = useActionError();
  const [rest, setRest] = useState<{ list: Team[]; more: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const seen = new Set(first.map(({ id }) => id));
  const list = [...first, ...(rest?.list ?? []).filter(({ id }) => !seen.has(id))];
  const load = async () => {
    setLoading(true);
    const result = await attempt(moreTeams(postId, first.length + (rest?.list.length ?? 0)));
    setLoading(false);
    if (!result.ok) return showError(result);
    setRest({ list: [...(rest?.list ?? []), ...result.data.list], more: result.data.more });
  };
  if (!list.length) return null;
  return (
    <div className="mt-5">
      <p className="mb-1.5 text-sm font-semibold">{heading}</p>
      <ul className="divide-y divide-rule/70">
        {list.map((team) => {
          const names = team.members.map((member) => displayName(member, t));
          return (
            <li key={team.id} className="flex min-h-14 items-center gap-3 py-2">
              <span className="min-w-0 flex-1 text-sm leading-snug">
                <span className="flex items-center gap-2 font-semibold">{w.team(team.number)}
                  <span className="flex shrink-0 -space-x-1.5" title={names.join(lang === "zh" ? "、" : ", ")}>{team.members.map((member, index) => <Avatar key={member?.id ?? index} src={member?.headerUrl} name={names[index]} className="size-6 text-[11px]" />)}</span>
                </span>
                <span className="mt-0.5 block truncate text-[13px] text-muted tabular-nums">{[team.done ? w.ended : w.day(team.day, view.days), team.done ? w.total(team.checkIns, team.members.length * view.days) : w.todayIn(team.today, team.members.length), team.seats > 0 && enter && w.seats(team.seats)].filter(Boolean).join(" · ")}</span>
              </span>
              {team.seats > 0 && enter?.(team)}
            </li>
          );
        })}
      </ul>
      {(rest?.more ?? hasMore) && <div className="mt-2 text-center"><Button size="sm" pending={loading} onClick={load} className="[--rim:transparent]">{w.more}</Button></div>}
    </div>
  );
}
