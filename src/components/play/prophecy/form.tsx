import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { Area, Input } from "@/components/ui/field";
import { useLang } from "@/lib/i18n/client";
import { prophecyWords } from "@/lib/i18n/features/prophecy";
import { dayAfter, dayText } from "@/lib/play-days";
import type { PlayForm } from "@/lib/play";
import { Pills } from "../pills";
import { OrbIcon } from "../play-icons";

type Setting = { statement: string; date: string };
const STATEMENT_MAX = 200, LONGEST = 366;
const PICKS = { tomorrow: 1, week: 7, month: 30, quarter: 91, year: 365 } as const;
type Pick = keyof typeof PICKS;

const start = (): Setting => ({ statement: "", date: dayAfter(PICKS.month) });
const read = (value: unknown): Setting => {
  const { statement, date } = (value ?? {}) as Partial<Record<keyof Setting, unknown>>;
  return { statement: typeof statement === "string" ? statement : "", date: typeof date === "string" ? date : "" };
};
/** 写成 2027-01-27 时，按字母比大小就是按日子比 */
const fits = (date: string) => /^\d{4}-\d\d-\d\d$/.test(date) && date >= dayAfter(1) && date <= dayAfter(LONGEST);

function Editor({ value, onChange }: { value: Setting; onChange: (setting: Setting) => void }) {
  const lang = useLang();
  const w = prophecyWords[lang];
  const { statement, date } = read(value);
  const [now] = useState(() => Date.now());
  const picks = Object.entries(PICKS).map(([pick, days]) => [pick as Pick, dayAfter(days, now)] as const);
  const [custom, setCustom] = useState(false);
  const picked = custom ? null : picks.find(([, day]) => day === date)?.[0] ?? null;
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="prophecy-statement" className="mb-1.5 block text-sm font-semibold">{w.statement}<span className="ml-2 font-normal text-muted">{w.optional}</span></label>
        <Area id="prophecy-statement" value={statement} maxLength={STATEMENT_MAX} rows={2} placeholder={w.example} onChange={(event) => onChange({ statement: event.target.value, date })} className="min-h-16" />
      </div>
      <Pills label={w.reveal} value={picked ?? "custom"} options={[...picks.map(([pick]) => [pick, w.picks[pick]] as const), ["custom", w.custom] as const]}
        onChange={(pick) => { setCustom(pick === "custom"); if (pick !== "custom") onChange({ statement, date: dayAfter(PICKS[pick], now) }); }} />
      {!picked && <Input type="date" value={date} min={dayAfter(1, now)} max={dayAfter(LONGEST, now)} onChange={(event) => { setCustom(true); onChange({ statement, date: event.target.value }); }} aria-label={w.reveal} className="h-11 max-w-56" />}
      {fits(date) && <p className="flex items-start gap-2 text-[15px] text-muted"><CalendarDays className="mt-0.5 size-4.5 shrink-0 text-(--line-4)" aria-hidden />{w.plan(dayText(date, lang, now))}</p>}
    </div>
  );
}

export const form: PlayForm<Setting> = {
  icon: OrbIcon, tone: 4, anonymous: false,
  label: (lang) => prophecyWords[lang].name,
  hint: (lang) => prophecyWords[lang].hint,
  start,
  check: (setting, lang) => (fits(read(setting).date) ? null : prophecyWords[lang].badDay),
  send: (setting) => ({ statement: read(setting).statement.trim(), date: read(setting).date }),
  Editor,
};
