"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SwitchRow } from "@/components/ui/switch";
import { useActionError } from "@/components/use-action-error";
import { savePrivacy } from "@/lib/actions/friends";
import { attempt } from "@/lib/attempt";
import type { Privacy } from "@/lib/friends";
import { useLang } from "@/lib/i18n/client";
import { friendsWords } from "@/lib/i18n/features/friends";

/** 只收好友的私信、好友之间看得到在不在线。点了马上变，没存上就变回去。 */
export function PrivacySwitches({ saved }: { saved: Privacy }) {
  const w = friendsWords[useLang()];
  const showError = useActionError();
  const [chosen, setChosen] = useState(saved);
  const [busy, setBusy] = useState<keyof Privacy | null>(null);
  const change = async (key: keyof Privacy, on: boolean) => {
    const next = { ...chosen, [key]: on };
    setChosen(next);
    setBusy(key);
    const result = await attempt(savePrivacy(next));
    setBusy(null);
    if (result.ok) return void toast.success(w.saved, { id: "privacy" });
    setChosen(chosen);
    showError(result, () => void change(key, on));
  };
  return (
    <div className="space-y-1">
      <SwitchRow on={chosen.friendsOnly} busy={busy === "friendsOnly"} disabled={busy !== null && busy !== "friendsOnly"} onChange={(on) => { if (!busy) void change("friendsOnly", on); }} label={w.friendsOnly} hint={w.friendsOnlyHint} />
      <SwitchRow on={chosen.showOnline} busy={busy === "showOnline"} disabled={busy !== null && busy !== "showOnline"} onChange={(on) => { if (!busy) void change("showOnline", on); }} label={w.showOnline} hint={w.showOnlineHint} />
    </div>
  );
}
