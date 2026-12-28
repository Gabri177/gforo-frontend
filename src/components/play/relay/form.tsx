import { useLang } from "@/lib/i18n/client";
import { relayWords } from "@/lib/i18n/features/relay";
import type { PlayForm } from "@/lib/play";
import { Pills } from "../pills";
import { RelayIcon } from "../play-icons";

type Setting = { hours: number; chapters: number };
const HOURS = [12, 24, 48], CHAPTERS = [3, 5, 8, 12, 20];
const start = (): Setting => ({ hours: 24, chapters: 5 });
const read = (value: unknown) => (value ?? {}) as Partial<Setting>;

function Editor({ value, onChange }: { value: Setting; onChange: (setting: Setting) => void }) {
  const lang = useLang();
  const w = relayWords[lang];
  const setting = { ...start(), ...read(value) };
  return (
    <div className="space-y-4">
      <Pills label={w.chapters} value={setting.chapters} options={CHAPTERS.map((n) => [n, w.chapterCount(n)] as const)} onChange={(chapters) => onChange({ ...setting, chapters })} />
      <Pills label={w.pace} value={setting.hours} options={HOURS.map((hours) => [hours, w.paces[hours]] as const)} onChange={(hours) => onChange({ ...setting, hours })} />
      <p className="text-[15px] text-muted">{w.plan}</p>
    </div>
  );
}

export const form: PlayForm<Setting> = {
  icon: RelayIcon, tone: 7, anonymous: true,
  label: (lang) => relayWords[lang].name,
  hint: (lang) => relayWords[lang].hint,
  start,
  check: (setting, lang) => {
    const { hours, chapters } = read(setting);
    return HOURS.includes(hours ?? 0) && CHAPTERS.includes(chapters ?? 0) ? null : relayWords[lang].badSetting;
  },
  send: (setting) => ({ hours: setting.hours, chapters: setting.chapters }),
  Editor,
};
