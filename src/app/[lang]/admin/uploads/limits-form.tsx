"use client";

import { Award, Gauge, TriangleAlert, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Choose } from "@/components/ui/choose";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { useActionError } from "@/components/use-action-error";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { saveLimits, type LimitsInput } from "@/lib/actions/uploads";
import { attempt } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { uploadWords } from "@/lib/i18n/features/uploads";
import { isLevel } from "@/lib/titles";
import { phoneVideoMinutes, reach, readMb, SIZE_KEYS, type SizedTitle, type SizeKey, type UploadEffect, type UploadSettings, type UploadSize, writeMb } from "@/lib/uploads";
import { cn } from "@/lib/utils";

/** 别人先改过了 */
const CHANGED = 70290;
/** 还没有等级的那一行 */
const START = 0;
/** 弹窗里最多列几条 */
const LISTED = 3;

type Typed = Record<SizeKey, string>;
type Draft = Record<number, Typed>;

const COLUMNS = "grid grid-cols-3 gap-x-2 sm:gap-x-3 md:grid-cols-[minmax(0,1.15fr)_repeat(3,minmax(0,1fr))]";
const typed = (size: UploadSize): Typed => ({ imageMb: String(size.imageMb ?? ""), fileMb: String(size.fileMb ?? ""), spaceMb: String(size.spaceMb ?? "") });
const draftOf = ({ start, titles }: UploadSettings): Draft => Object.fromEntries([[START, typed(start)], ...titles.map((title) => [title.id, typed(title)] as const)]);
const savedOf = ({ start, titles }: UploadSettings) => new Map<number, UploadSize>([[START, start], ...titles.map((title) => [title.id, title] as const)]);
const carries = (size: UploadSize) => SIZE_KEYS.some((key) => size[key] !== null);

/** 换成最新的，自己改过的那几格留着。 */
function rebase(draft: Draft, before: UploadSettings, now: UploadSettings): Draft {
  const old = savedOf(before);
  const next = draftOf(now);
  for (const [id, row] of Object.entries(next)) {
    const [mine, was] = [draft[Number(id)], old.get(Number(id))];
    if (mine && was) for (const key of SIZE_KEYS) if (readMb(mine[key]) !== was[key] && readMb(mine[key]) !== readMb(row[key])) row[key] = mine[key];
  }
  return next;
}

/** 上下键在同一列里走，和表格软件一样；左右键留给光标，Tab 去下一格，回车保存。 */
function walk(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  const { form, dataset } = event.currentTarget;
  const column = [...(form?.querySelectorAll<HTMLInputElement>(`input[data-col="${dataset.col}"]`) ?? [])];
  const next = column[column.indexOf(event.currentTarget) + (event.key === "ArrowUp" ? -1 : 1)];
  event.preventDefault();
  next?.focus();
}

export function LimitsForm({ settings, focus }: { settings: UploadSettings; /** 从称号页过来时，先停在这一个上 */ focus?: number }) {
  const t = useDictionary();
  const lang = useLang();
  const w = uploadWords[lang];
  const router = useRouter();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const form = useRef<HTMLFormElement>(null);
  const [base, setBase] = useState(settings);
  const [draft, setDraft] = useState(() => draftOf(settings));
  /** 还没写数字、但是要显示出来的别的称号 */
  const [added, setAdded] = useState<number[]>(focus ? [focus] : []);
  const [checked, setChecked] = useState(false);
  const [asking, setAsking] = useState<{ effect: UploadEffect; body: string } | null>(null);
  if (settings.version !== base.version) {
    setBase(settings);
    setDraft(rebase(draft, base, settings));
  }

  const { most, titles } = settings;
  const saved = savedOf(settings);
  const levels = titles.filter(isLevel);
  const others = titles.filter((title) => !isLevel(title));
  const shown = others.filter((title) => carries(title) || added.includes(title.id) || SIZE_KEYS.some((key) => draft[title.id]?.[key]));
  const hidden = others.filter((title) => !shown.includes(title));

  const number = (id: number, key: SizeKey) => readMb(draft[id]?.[key] ?? "");
  const wrong = (id: number, key: SizeKey) => {
    const mb = number(id, key);
    if (mb === null) return id === START ? w.needed : null;
    return mb === undefined || mb < 1 || mb > (most[key] ?? 0) ? w.range((most[key] ?? 0).toLocaleString("en-US")) : null;
  };
  /** 填错的先当作空的，别的格子照样算得出来 */
  const read = (id: number): UploadSize => {
    const one = (key: SizeKey) => (wrong(id, key) ? null : number(id, key) ?? null);
    return { imageMb: one("imageMb"), fileMb: one("fileMb"), spaceMb: one("spaceMb") };
  };
  const rows = [{ id: START, name: w.start }, ...levels];
  const reached = reach(rows.map(({ id }) => read(id)));
  const changed = [...rows, ...shown].flatMap(({ id }) => SIZE_KEYS.filter((key) => number(id, key) !== saved.get(id)?.[key]).map((key) => ({ id, key })));
  const errors = [...rows, ...shown].some(({ id }) => SIZE_KEYS.some((key) => wrong(id, key)));
  const tooSmall = ({ fileMb, spaceMb }: UploadSize) => fileMb !== null && spaceMb !== null && spaceMb < fileMb;
  useLeaveWarning(changed.length > 0 && !pending);

  // 从称号页过来的，停在那一行上
  useEffect(() => {
    const target = focus && form.current?.querySelector<HTMLInputElement>(`#size-${focus}-fileMb`);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "center" });
  }, [focus]);

  // 选好一个称号，直接去填它的第一格。选单关上时会把焦点还给自己，所以那时再转过去一次
  const landing = useRef("");
  const land = () => {
    const target = landing.current && document.getElementById(landing.current);
    landing.current = "";
    if (target) target.focus();
  };

  const set = (id: number, key: SizeKey, value: string) => setDraft((current) => ({ ...current, [id]: { ...current[id], [key]: value } }));

  /** 高一级反而少的、总空间放不下一个文件的 */
  const odd = (of: (id: number) => UploadSize) => {
    const reached = reach(rows.map(({ id }) => of(id)));
    return rows.flatMap(({ id, name }, index) => {
      const { below, size } = reached[index];
      const less = SIZE_KEYS.flatMap((key) => {
        const [mine, under] = [of(id)[key], below[key]];
        return mine !== null && under !== null && mine < under ? [w.oddLess(name, w.cols[key], writeMb(mine), writeMb(under))] : [];
      });
      return tooSmall(size) && !(index && tooSmall(reached[index - 1].size)) ? [...less, w.oddSpace(name)] : less;
    });
  };

  const send = (ask: "always" | "ifFewer" | "never", problems: string[] = []) => run(async () => {
    const ids = new Set(changed.map(({ id }) => id));
    const start = read(START);
    const input = { version: settings.version, start, titles: titles.filter(({ id }) => ids.has(id)).map(({ id }) => ({ id, ...read(id) })) } as LimitsInput;
    const result = await attempt(saveLimits(input, ask));
    if (result.ok && result.data) {
      const { people, full } = result.data;
      const rest = problems.length - LISTED;
      return setAsking({ effect: result.data, body: [people > 0 && w.keep, full > 0 && w.full(full), ...problems.slice(0, LISTED), rest > 0 && w.more(rest)].filter(Boolean).join("\n\n") });
    }
    setAsking(null);
    if (result.ok) {
      setChecked(false);
      return void toast.success(w.saved);
    }
    if (result.code !== CHANGED) return showError(result, () => send(ask, problems));
    // 换上最新的，自己改的那几格还在，看一眼再存
    toast.error(errorText(t, CHANGED), { duration: 9000 });
    router.refresh();
  });
  const submit = () => {
    if (!changed.length) return;
    setChecked(true);
    if (errors) {
      toast.error(w.fix);
      return form.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
    }
    // 以前就这样、已经问过的，不再问
    const known = odd((id) => saved.get(id)!);
    const problems = odd(read).filter((line) => !known.includes(line));
    send(problems.length ? "always" : "ifFewer", problems);
  };

  /** 正好是整 GB、TB 的，顺便换算出来 */
  const whole = (mb: number) => mb % 1024 === 0 && writeMb(mb);
  const example = (key: SizeKey, { imageMb, fileMb, spaceMb }: UploadSize): string | null => {
    if (key === "imageMb") return imageMb === null ? null : w.picture[imageMb < 2 ? 0 : imageMb < 6 ? 1 : imageMb < 20 ? 2 : 3];
    if (key === "spaceMb") return spaceMb === null ? null : [whole(spaceMb), fileMb !== null && (spaceMb < fileMb ? w.holdsNone : w.holds(Math.floor(spaceMb / fileMb).toLocaleString("en-US")))].filter(Boolean).join(" · ");
    if (fileMb === null) return null;
    const minutes = phoneVideoMinutes(fileMb);
    const video = minutes < 0.95 ? w.seconds(Math.max(5, Math.round(minutes * 12) * 5)) : minutes < 100 ? w.minutes(Math.round(minutes)) : w.hours(Math.round(minutes / 60));
    return [whole(fileMb), video].filter(Boolean).join(" · ");
  };

  /** 一格：数字，下面一句大白话 */
  const cell = (id: number, name: string, key: SizeKey, real: UploadSize, below?: UploadSize) => {
    const error = wrong(id, key);
    const own = error ? null : number(id, key) ?? null;
    const under = below?.[key] ?? null;
    const less = own !== null && under !== null && own < under;
    // 刚删空准备重新填的，不急着说错；按过保存就一直说
    const visible = error && (checked || !!draft[id][key]) ? error : null;
    const field = `size-${id}-${key}`;
    return (
      <div key={key} className="min-w-0">
        <Input id={field} data-col={key} inputMode="numeric" autoComplete="off" enterKeyHint="done" value={draft[id][key]} placeholder={under !== null ? String(under) : below || id === START ? "" : w.adds}
          aria-label={w.cell(name, w.cols[key])} aria-invalid={!!visible} aria-describedby={`${field}-note`} onKeyDown={walk} onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => set(id, key, event.target.value)} onBlur={() => { const mb = readMb(draft[id][key]); if (mb) set(id, key, String(mb)); }}
          // 手机上格子很窄，用短的那种弯边，长的会断开
          className="max-sm:[--shape:var(--wave)]!" inputClassName="scroll-mt-40 scroll-mb-40 font-semibold tabular-nums placeholder:font-normal max-sm:px-3.5" />
        <p id={`${field}-note`} role={visible ? "alert" : undefined} className={cn("mt-1 px-1 text-[13px] leading-snug wrap-anywhere", visible ? "font-semibold text-danger" : less ? "font-semibold text-award" : "text-muted")}>
          {visible ?? (less ? w.less(writeMb(under)) : own !== null && example(key, real))}
        </p>
      </div>
    );
  };
  const row = (id: number, name: string, about: string, art: ReactNode, real: UploadSize, below?: UploadSize) => (
    <li key={id} className={cn(COLUMNS, "items-start gap-y-2 py-3.5")}>
      <div className="col-span-3 flex min-w-0 items-center gap-3 md:col-span-1 md:min-h-12">
        {art}
        <p className="min-w-0 leading-snug max-md:flex max-md:flex-1 max-md:flex-wrap max-md:items-baseline max-md:gap-x-2"><span className="block font-semibold wrap-anywhere">{name}</span><span className="block text-sm text-muted">{about}</span></p>
      </div>
      {SIZE_KEYS.map((key) => cell(id, name, key, real, below))}
    </li>
  );
  const badge = (title: SizedTitle) => <Badge art={title} level={isLevel(title)} className="size-10" />;
  const top = (first: string) => (
    <div aria-hidden className={cn(COLUMNS, "ripple-under sticky! top-14 z-10 mt-1 items-end bg-surface pt-4 pb-3 text-sm leading-tight font-semibold md:top-17")}>
      <span className="max-md:hidden">{first}</span>
      {SIZE_KEYS.map((key) => <span key={key} className="px-1">{w.cols[key]} <span className="font-normal text-muted">MB</span></span>)}
    </div>
  );

  return (
    <form ref={form} onSubmit={(event) => { event.preventDefault(); submit(); }} noValidate data-unsaved={changed.length > 0 || undefined} className="space-y-4">
      <section className="panel p-5 sm:p-6">
        <Heading icon={Gauge} tone={2}>{w.levels}</Heading>
        <p className="mt-2 max-w-prose text-sm text-muted">{w.levelsHint}</p>
        {top(w.who)}
        <ul className="ripple-list">
          {row(START, w.start, w.startHint, <svg aria-hidden viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-10 shrink-0 text-muted/70"><path strokeDasharray="3.2 4" d="M20 3.6 34 11.8v16.4L20 36.4 6 28.2V11.8Z" /><path d="M14 27c1.7-1.4 3.9-2 6-2s4.3.6 6 2M20 25v-7.5M20 19c0-2.8 1.7-4.6 4.5-4.8" /></svg>, reached[0].size)}
          {levels.map((level, index) => row(level.id, level.name, level.conditionValue ? w.exp(level.conditionValue.toLocaleString("en-US")) : w.atStart, badge(level), reached[index + 1].size, reached[index + 1].below))}
        </ul>
      </section>
      {others.length > 0 && (
        <section className="panel p-5 sm:p-6">
          <Heading icon={Award} tone={4}>{w.others}</Heading>
          <p className="mt-2 max-w-prose text-sm text-muted">{shown.length ? w.othersHint : `${w.noOther}${lang === "zh" ? "" : " "}${w.othersHint}`}</p>
          {shown.length > 0 && <>{top(w.title)}<ul className="ripple-list">{shown.map((title) => row(title.id, title.name, title.description ?? "", badge(title), read(title.id)))}</ul></>}
          {hidden.length > 0 && (
            <div className="mt-4 max-w-72" onFocus={land}>
              <Choose value="" placeholder={w.addOther} label={w.addOther} options={hidden.map((title) => ({ value: String(title.id), label: title.name, icon: <Badge art={title} level={false} className="size-6" /> }))}
                onChange={(value) => { landing.current = `size-${value}-imageMb`; setAdded([...added, Number(value)]); }} />
            </div>
          )}
        </section>
      )}
      {changed.length > 0 && <div className="panel lifted pop sticky bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-10 ml-auto flex w-fit items-center gap-1.5 p-2.5 max-md:bottom-[calc(5.25rem+env(safe-area-inset-bottom))]">
        <span role="status" className="pl-3 text-sm font-semibold tabular-nums">{w.changes(changed.length)}</span>
        <Button variant="ghost" onClick={() => { setDraft(draftOf(settings)); setChecked(false); }}><Undo2 className="size-4" aria-hidden />{w.undo}</Button>
        <Button type="submit" variant="signal" pending={pending && !asking}>{w.save}</Button>
      </div>}
      <ConfirmDialog open={asking !== null} onOpenChange={(open) => !open && setAsking(null)} icon={TriangleAlert} tone="signal" title={asking?.effect.people ? w.fewer(asking.effect.people) : w.odd} body={asking?.body ?? ""} action={w.sure} dismiss={w.back} pending={pending} onConfirm={() => send("never")} />
    </form>
  );
}
