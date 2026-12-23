"use client";

import { ArrowDown } from "lucide-react";
import { ReadyLink } from "@/components/ui/ready-link";
import { floorHref, type Building } from "@/lib/floors";
import { useDictionary } from "@/lib/i18n/client";
import { useLastFloor } from "@/lib/reading";

/** 看过不到这么多层时，往下滑两下就到，不用提示。 */
const WORTH_IT = 6;

/** 长帖看到一半走开，再进来时可以直接接着看。上次已经看完的，就去新盖的那几层。 */
export function ResumeReading({ building }: { building: Building }) {
  const t = useDictionary();
  const last = useLastFloor(building.postId);
  const { total } = building;
  if (last < WORTH_IT || total <= last) return null;
  const next = last + 1;
  return (
    <ReadyLink likely href={floorHref(building, next)}
      className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-drop bg-signal px-3.5 text-sm font-semibold text-on-signal transition-colors hover:bg-signal-press">
      <ArrowDown className="size-4" strokeWidth={2.5} aria-hidden />{t.thread.resume(next)}
    </ReadyLink>
  );
}
