import { Area } from "@/components/ui/field";
import { useLang } from "@/lib/i18n/client";
import { challengeWords } from "@/lib/i18n/features/challenge";
import type { PlayForm } from "@/lib/play";
import { Pills } from "../pills";
import { FlagIcon } from "../play-icons";

type Setting = { goal: string; days: number; size: number };
const DAYS = [7, 14, 21, 30], SIZES = [2, 3, 4, 5, 6], GOAL_MAX = 60;
/** 打满八成才算坚持下来，和后端一样往上取整 */
const needed = (days: number) => Math.ceil(days * 0.8);
const start = (): Setting => ({ goal: "", days: 21, size: 4 });
const read = (value: unknown): Setting => {
  const { goal, days, size } = (value ?? {}) as Partial<Record<keyof Setting, unknown>>;
  return { goal: typeof goal === "string" ? goal : "", days: Number(days), size: Number(size) };
};

function Editor({ value, onChange }: { value: Setting; onChange: (setting: Setting) => void }) {
  const lang = useLang();
  const w = challengeWords[lang];
  const setting = read(value);
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="challenge-goal" className="mb-1.5 block text-sm font-semibold">{w.goal}<span className="ml-2 font-normal text-muted">{w.optional}</span></label>
        <Area id="challenge-goal" value={setting.goal} rows={1} maxLength={GOAL_MAX} placeholder={w.example} onChange={(event) => onChange({ ...setting, goal: event.target.value.replace(/\n/g, " ") })} className="min-h-12" />
      </div>
      <Pills label={w.days} value={setting.days} options={DAYS.map((days) => [days, w.dayCount(days)] as const)} onChange={(days) => onChange({ ...setting, days })} />
      <Pills label={w.size} value={setting.size} options={SIZES.map((size) => [size, w.sizeCount(size)] as const)} onChange={(size) => onChange({ ...setting, size })} />
      {DAYS.includes(setting.days) && <p className="text-[15px] text-muted">{w.plan(setting.days, needed(setting.days))}</p>}
    </div>
  );
}

export const form: PlayForm<Setting> = {
  icon: FlagIcon, tone: 5, anonymous: false,
  label: (lang) => challengeWords[lang].name,
  hint: (lang) => challengeWords[lang].hint,
  start,
  check: (value, lang) => {
    const { days, size } = read(value);
    return DAYS.includes(days) && SIZES.includes(size) ? null : challengeWords[lang].badSetting;
  },
  send: (value) => { const { goal, days, size } = read(value); return { goal: goal.trim(), days, size }; },
  Editor,
};
