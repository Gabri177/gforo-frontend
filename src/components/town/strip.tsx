import { ChevronRight } from "lucide-react";
import { stripCard } from "@/components/home/strip-card";
import { ReadyLink } from "@/components/ui/ready-link";
import { ApiError } from "@/lib/api/backend";
import { requestTime } from "@/lib/api/queries";
import { getTown } from "@/lib/api/town";
import { townWords } from "@/lib/i18n/features/town";
import { getLang } from "@/lib/i18n/server";
import { skyline } from "@/lib/town/art";
import { lay } from "@/lib/town/city";
import { cn } from "@/lib/utils";
import { Living } from "./living";
import "./art.css";

type Props = { /** aside 是电脑右边那一栏，strip 是窄屏首页那一排里的一张，boards 是板块页上面的一条 */ place: "aside" | "strip" | "boards" };

const HEIGHT = 74;

/** 通往小镇的一小条：现在什么天，镇子长到多高了，亮着几扇窗。 */
export async function TownStrip({ place }: Props) {
  const [lang, town, now] = await Promise.all([getLang(), getTown().catch((error) => {
    if (error instanceof ApiError) return null;
    throw error;
  }), requestTime()]);
  if (!town?.districts.length) return null;
  const w = townWords[lang];
  const { sky, why, count } = town.weather;
  const width = place === "aside" ? 292 : 172;
  return (
    <ReadyLink href="/town" className={cn("town-mini-link group", { aside: "block max-lg:hidden", strip: `block ${stripCard}`, boards: "mb-4 block md:hidden" }[place])}>
      <Living className="town-mini" data-sky={sky} data-place={place}>
        <span aria-hidden className="mini-sky"><i className="mini-light" />{MINI[sky]}</span>
        <svg aria-hidden className="mini-line" viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="xMaxYMax meet" dangerouslySetInnerHTML={{ __html: skyline(lay(town.districts, now).plots, width, HEIGHT) }} />
        <span className="mini-words">
          <span className="flex items-center font-bold whitespace-nowrap">{w.town}<span aria-hidden className="mx-1">·</span>{w.sky[sky]}<ChevronRight className="size-4.5 transition-transform group-hover:translate-x-1" aria-hidden /></span>
          <span className="mini-why">{w.why[why](count)}</span>
        </span>
      </Living>
    </ReadyLink>
  );
}

/** 一小条里的天气，只有几笔 */
const MINI = {
  RAIN: <svg className="mini-rain" viewBox="0 0 300 90" preserveAspectRatio="none"><path d="M20-60l-5 18M62-40l-5 18M95-66l-5 18M140-46l-5 18M178-62l-5 18M214-38l-5 18M250-64l-5 18M288-44l-5 18M40-10l-5 18M80 12l-5 18M118-8l-5 18M160 14l-5 18M196-6l-5 18M236 12l-5 18M270-10l-5 18M20 40l-5 18M62 50l-5 18M95 34l-5 18M140 54l-5 18M178 38l-5 18M214 52l-5 18M250 36l-5 18M288 56l-5 18" /></svg>,
  METEOR: <svg className="mini-meteor" viewBox="0 0 300 90" preserveAspectRatio="none"><path d="M300-8L262 14" /><path d="M210-10L176 10" /><path d="M260-14L216 12" /></svg>,
  FOG: <i className="mini-fog" />,
  BREEZE: <svg className="mini-breeze" viewBox="0 0 300 90" preserveAspectRatio="none"><path d="M-20 22q5-5 10 0-5 5-10 0Z" /><path d="M-50 40q4-4 8 0-4 4-8 0Z" /><path d="M-90 14q4-4 8 0-4 4-8 0Z" /></svg>,
  SUNNY: null,
};
