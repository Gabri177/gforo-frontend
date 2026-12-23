"use client";

import { BellRing, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { disablePush, enablePush, pushState, type PushState } from "@/lib/push";

/** null 是还没查到。换到别的标签页改了权限再回来，要重新查。 */
function usePush() {
  const t = useDictionary();
  const lang = useLang();
  const showError = useActionError();
  const [state, setState] = useState<PushState | null>(null);
  const [pending, run] = useSubmit();
  useEffect(() => {
    let left = false;
    const check = () => void pushState().then((next) => { if (!left) setState(next); });
    check();
    document.addEventListener("visibilitychange", check);
    return () => { left = true; document.removeEventListener("visibilitychange", check); };
  }, []);
  const turnOn = () => run(async () => {
    const result = await enablePush(lang).catch(() => undefined);
    if (result?.ok) toast.success(t.settings.pushEnabled);
    else if (result) showError(result, turnOn);
    else if (result === undefined) toast.error(t.settings.pushFailed);
    setState(await pushState());
  });
  const turnOff = () => run(async () => {
    await disablePush();
    toast.success(t.settings.pushDisabled);
    setState(await pushState());
  });
  return { state, pending, turnOn, turnOff };
}

export function PushSettings() {
  const t = useDictionary();
  const { state, pending, turnOn, turnOff } = usePush();
  const note = state && { unsupported: t.settings.pushUnsupported, install: t.settings.pushInstall, denied: t.settings.pushDenied, off: t.settings.pushIntro, on: t.settings.pushIsOn }[state];
  return (
    <section aria-labelledby="push-heading" className="panel flex items-start gap-3.5 p-5 sm:px-6">
      <Mark icon={BellRing} tone={4} />
      <div className="min-w-0 flex-1"><h2 id="push-heading" className="font-semibold">{t.settings.push}</h2><p className="mt-0.5 min-h-6 text-[15px] text-muted">{note}</p></div>
      {state === "off" && <Button variant="signal" size="sm" pending={pending} onClick={turnOn}>{t.settings.pushOn}</Button>}
      {state === "on" && <Button size="sm" pending={pending} onClick={turnOff}>{t.settings.pushOff}</Button>}
    </section>
  );
}

const DISMISSED = "gf_push_hint";
const dismissed = () => { try { return localStorage.getItem(DISMISSED) !== null; } catch { return true; } };

/** 通知页上提一句可以打开推送。关掉以后不再出现，设置里随时能打开。 */
export function PushHint() {
  const t = useDictionary();
  const { state, pending, turnOn } = usePush();
  const [closed, setClosed] = useState(false);
  if (closed || state !== "off" || dismissed()) return null;
  const close = () => {
    setClosed(true);
    try { localStorage.setItem(DISMISSED, "1"); } catch { /* 存不了就下次再问 */ }
  };
  return (
    <div className="unfold"><div className="min-h-0"><div className="panel mb-3 flex items-center gap-3 p-3 pl-4">
      <Mark icon={BellRing} tone={4} className="size-9" />
      <p className="min-w-0 flex-1 text-[15px]">{t.settings.pushIntro}</p>
      <Button variant="signal" size="sm" pending={pending} onClick={turnOn}>{t.settings.pushOn}</Button>
      <button type="button" onClick={close} aria-label={t.nav.close} className="pebble grid size-9 shrink-0 place-items-center text-muted hover:bg-raised hover:text-ink"><X className="size-4.5" aria-hidden /></button>
    </div></div></div>
  );
}
