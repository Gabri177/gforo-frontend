"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef } from "react";
import { toast } from "sonner";
import { useUnread } from "@/components/shell/unread";
import { checkIn } from "@/lib/actions/bricks";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";

/** 正开着小窗口时先不说：提示条会盖住窗口上半截正要填的东西。 */
const noDialog = () => new Promise<void>((resolve) => {
  const look = () => document.querySelector("[role=dialog][data-state=open]") ? void setTimeout(look, 700) : resolve();
  look();
});

/** 每天第一次打开论坛，砖自动到手，不用去哪里签到。 */
export function DailyBricks() {
  const t = useDictionary();
  const router = useRouter();
  const { bricks, reload } = useUnread();
  const asked = useRef(false);
  const waiting = bricks !== null && !bricks.checkedIn;
  const collect = useEffectEvent(async () => {
    if (asked.current) return;
    asked.current = true;
    const result = await attempt(checkIn());
    // 一直开着的标签页，过了零点还要再领
    asked.current = false;
    if (!result.ok || !result.data.earned) return;
    reload();
    await noDialog();
    toast(t.bricks.earned(result.data.earned), { description: result.data.streak > 1 ? t.bricks.streak(result.data.streak) : undefined, action: { label: t.bricks.see, onClick: () => router.push("/bricks") } });
  });
  useEffect(() => { if (waiting) void collect(); }, [waiting]);
  return null;
}
