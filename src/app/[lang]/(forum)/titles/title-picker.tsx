"use client";

import { Award, Building2, Check, Lock, Paperclip, Rocket } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Heading } from "@/components/ui/heading";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { TitleTag } from "@/components/ui/title-tag";
import { UserName } from "@/components/ui/user-name";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { wearTitle } from "@/lib/actions/titles";
import { attempt } from "@/lib/attempt";
import { formatSize } from "@/lib/files";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { isLevel, WEAR_NOTHING, type OwnTitle } from "@/lib/titles";

type Props = { name: string; avatar: string | null; exp: number; /** 现在戴着哪个，0 是没戴 */ worn: number; /** 从通知点进来时，刚得到的那个 */ fresh?: number; awards: OwnTitle[]; levels: (OwnTitle & { owned: boolean })[] };

const FIRST = 5;
/** 庆祝时散开的碎砖：往哪飞、转多少、什么颜色 */
const BITS = [[-104, -34, -160, "#d9604a"], [-82, -78, 120, "#ffcf3a"], [-44, -104, -90, "#7fb35f"], [2, -112, 200, "#d9604a"], [48, -100, 80, "#8f86d6"], [84, -72, -140, "#ffcf3a"], [108, -28, 170, "#5fb3c4"], [102, 22, -80, "#d9604a"], [-106, 18, 90, "#8f86d6"], [-70, 52, -200, "#5fb3c4"], [72, 56, 130, "#7fb35f"], [-22, -84, 220, "#f29b2e"], [26, -78, -170, "#f29b2e"]] as const;

/** 点一下就戴上，不用再按保存。 */
export function TitlePicker({ name, avatar, exp, worn, fresh, awards, levels }: Props) {
  const t = useDictionary();
  const lang = useLang();
  const showError = useActionError();
  const [, run] = useSubmit();
  const [chosen, setChosen] = useState(worn);
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState(false);
  const [won] = useState(() => [...awards, ...levels].find(({ id }) => id === fresh));
  // 刷新时不再庆祝一遍
  useEffect(() => { if (fresh) window.history.replaceState(null, "", "/titles"); }, [fresh]);
  // 点得比网络快时，只保存最后选的那个
  const wanted = useRef(worn);
  const saved = useRef(worn);
  const choose = (id: number) => {
    wanted.current = id;
    setChosen(id);
    setPicked(true);
    run(async () => {
      while (wanted.current !== saved.current) {
        const target = wanted.current;
        const result = await attempt(wearTitle(target));
        if (!result.ok) {
          wanted.current = saved.current;
          setChosen(saved.current);
          return showError(result);
        }
        saved.current = target;
      }
    });
  };

  // 奖励很多时先列几个，现在戴着的总在里面
  const listed = all || awards.length <= FIRST + 1 ? awards : awards.filter(({ id }, index) => index < FIRST || id === worn);
  const showing = [...awards, ...levels].find(({ id }) => id === chosen);
  const next = levels.find(({ conditionValue }) => (conditionValue ?? 0) > exp);
  const from = levels.findLast(({ conditionValue }) => (conditionValue ?? 0) <= exp)?.conditionValue ?? 0;
  const to = next?.conditionValue ?? exp;
  const percent = next ? Math.floor(((exp - from) / (to - from)) * 100) : 100;
  const number = (n: number) => n.toLocaleString("en-US");

  const size = ({ fileMb }: OwnTitle) => formatSize((fileMb ?? 0) * 1024 * 1024, lang);
  /** 这个称号比别的都大时，才说能传更大的了 */
  const grew = won && (won.fileMb ?? 0) > Math.max(50, ...[...awards, ...levels.filter(({ owned }) => owned)].filter(({ id }) => id !== won.id).map(({ fileMb }) => fileMb ?? 0));
  const carries = (title: OwnTitle) => !!title.fileMb && <span className="mt-0.5 flex items-center gap-1 text-[13px] text-muted"><Paperclip className="size-3.5 shrink-0" aria-hidden />{t.titles.carries(size(title))}</span>;

  const option = (id: number, label: string, hint: string | null, title?: OwnTitle) => (
    <li key={id}>
      <label className="badge-host wash flex cursor-pointer items-center gap-3.5 px-4 py-2.5 has-focus-visible:outline-2">
        <input type="radio" name="title" checked={chosen === id} onChange={() => choose(id)} className="sr-only" />
        {title && <Badge key={String(chosen === id)} art={title} level={isLevel(title)} lively={picked && chosen === id} className="size-12" />}
        <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold wrap-anywhere">{label}</span>{hint && <span className="block text-sm text-muted wrap-anywhere">{hint}</span>}{title && carries(title)}</span>
        {chosen === id && <Check className={cn("size-5 shrink-0", picked && "pop")} strokeWidth={2.5} aria-hidden />}
      </label>
    </li>
  );
  const heading = "px-3 pt-3 pb-2 sm:px-4 sm:pt-4";
  return (
    <div className="space-y-4">
      {won && (
        <section className="panel flex flex-col items-center px-6 pt-8 pb-7 text-center">
          <div className="relative">
            <Badge art={won} level={isLevel(won)} lively className="size-28" />
            {BITS.map(([x, y, turn, color], index) => <span key={index} aria-hidden className="brick-bit" style={{ "--x": `${x}px`, "--y": `${y}px`, "--r": `${turn}deg`, "--d": `${isLevel(won) ? 0.8 : 0.15}s`, background: color } as CSSProperties} />)}
          </div>
          <h2 className="mt-4 text-2xl font-extrabold wrap-anywhere">{t.titles.fresh(won.name)}</h2>
          {won.description && <p className="mt-1 max-w-prose text-muted wrap-anywhere">{won.description}</p>}
          {grew && <p className="mt-3 flex items-center gap-2 font-semibold"><Mark icon={Rocket} tone={2} className="size-8" />{t.titles.unlocked(size(won))}</p>}
          <div className="mt-4 flex min-h-11 items-center">{chosen === won.id ? <span className="flex items-center gap-1.5 font-medium text-muted"><Check className="size-4.5" strokeWidth={2.5} aria-hidden />{t.titles.worn}</span> : <Button variant="signal" onClick={() => choose(won.id)}>{t.titles.wear}</Button>}</div>
        </section>
      )}
      <section className="panel p-5 sm:p-6">
        <div className="flex items-center gap-3.5">
          <Avatar src={avatar} name={name} className="size-14 text-xl" />
          <div className="min-w-0 flex-1 leading-snug">
            <p className="flex text-lg font-bold"><UserName>{name}</UserName></p>
            <p className="flex min-h-5">{showing ? <TitleTag title={{ ...showing, titleName: showing.name, titleDesc: showing.description }} className="text-sm" /> : <span className="text-sm text-muted">{t.titles.none}</span>}</p>
          </div>
        </div>
        {levels.length > 0 && (
          <>
            <div role="progressbar" aria-label={t.titles.levels} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="tube mt-5 h-3.5"><div className={cn("grow-x", percent >= 100 && "full")} style={{ width: `${percent}%` }} /></div>
            <p className="mt-2 text-[15px] font-medium wrap-anywhere">{next ? t.titles.next(number(to - exp), next.name) : t.titles.top}</p>
            <p className="text-sm text-muted tabular-nums">{t.titles.earn(number(exp))}</p>
          </>
        )}
      </section>
      <fieldset className="panel p-2">
        <legend className="sr-only">{t.titles.pick}</legend>
        {awards.length > 0 && (
          <>
            <Heading icon={Award} tone={4} className={heading}>{t.titles.awards}</Heading>
            <ul>{listed.map((title) => option(title.id, title.name, title.description, title))}</ul>
            {listed.length < awards.length && <Button variant="ghost" size="sm" className="mx-1 my-1" onClick={() => setAll(true)}>{t.titles.more(awards.length - listed.length)}</Button>}
          </>
        )}
        <Heading icon={Building2} tone={2} className={heading}>{t.titles.levels}</Heading>
        <ul>
          {levels.map((level) => (level.owned ? option(level.id, level.name, level.description, level) : (
            <li key={level.id} className="flex items-center gap-3.5 px-3 py-2.5 text-muted">
              <Badge art={level} level className="size-12 opacity-45 grayscale" />
              <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold wrap-anywhere">{level.name}</span>{level.description && <span className="block text-sm wrap-anywhere">{level.description}</span>}{carries(level)}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-sm tabular-nums"><Lock className="size-3.5" aria-hidden />{t.titles.needs(number(level.conditionValue ?? 0))}</span>
            </li>
          )))}
        </ul>
        <hr className="ripple-line mx-4 my-2" />
        <ul>{option(WEAR_NOTHING, t.titles.none, null)}</ul>
      </fieldset>
    </div>
  );
}
