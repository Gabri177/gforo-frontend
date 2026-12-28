"use client";

import { useCallback } from "react";
import { PictureMaker } from "@/components/post/share-card-maker";
import { spareBadge } from "@/lib/badges";
import { useLang } from "@/lib/i18n/client";
import { yearWords } from "@/lib/i18n/features/year";
import { drawYear, YEAR_LINE, type Look } from "@/lib/share-card-draw";
import { busiestHour, NUMBERS, type YearReport } from "@/lib/year";

export type YearPictureProps = { report: Omit<YearReport, "person">; name: string; avatar: string | null };

/** 年度报告做成一张图片。和谁聊得最多不写上去，那是两个人的事。 */
export default function YearPicture({ report, name, avatar }: YearPictureProps) {
  const lang = useLang();
  const draw = useCallback((look: Look) => {
    const w = yearWords[lang];
    const { year, board, best, streak, hours, badges } = report;
    return drawYear({
      path: "/", name, avatar, label: w.report(year), heading: w.mine(year), note: w.days(report.days),
      numbers: NUMBERS.filter((what) => report[what] > 0).map((what) => ({ value: report[what].toLocaleString("en-US"), label: w.numbers[what] })),
      lines: [
        { label: w.lines.hour, value: w.hour(busiestHour(hours)) }, ...(board ? [{ label: w.lines.board, value: board.name }] : []),
        ...(best ? [{ label: w.lines.best, value: best.title }] : []), ...(streak > 1 ? [{ label: w.lines.streak, value: w.inDays(streak) }] : []),
      ],
      badges: badges.map(({ iconUrl, conditionType }) => iconUrl || spareBadge(conditionType === "exp")), scan: w.scan,
    }, look);
  }, [report, name, avatar, lang]);
  return <PictureMaker draw={draw} alt={yearWords[lang].alt(report.year)} file={String(report.year)} line={YEAR_LINE} />;
}
