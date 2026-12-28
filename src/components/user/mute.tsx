"use client";

import { MicOff } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { muteUser } from "@/lib/actions/admin";
import { MUTE_HOURS, MUTE_REASON_MAX } from "@/lib/admin";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import type { Person } from "./block";

/** 禁言一个人。先选好了 1 天，多数时候点一下就行。 */
export function MuteDialog({ person, open, onOpenChange }: { person: Person; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useDictionary();
  return <Modal open={open} onOpenChange={onOpenChange} title={t.admin.muteFor(person.name)} icon={MicOff} tone={8} className="max-w-md"><MuteForm person={person} onDone={() => onOpenChange(false)} /></Modal>;
}

function MuteForm({ person, onDone }: { person: Person; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [hours, setHours] = useState<number>(24);
  const [reason, setReason] = useState("");
  const save = () => run(async () => {
    const result = await attempt(muteUser({ userId: person.id, hours, reason }));
    if (!result.ok) return showError(result);
    toast.success(t.admin.mutedToast(person.name));
    onDone();
  });
  return (
    <form onSubmit={(event) => { event.preventDefault(); save(); }} className="space-y-4">
      <p className="text-muted">{t.admin.muteIntro}</p>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t.admin.howLong}</legend>
        <div className="flex flex-wrap gap-2">
          {MUTE_HOURS.map((choice) => (
            <label key={choice} className="cursor-pointer rounded-drop rim px-4 py-2 font-semibold hover:[--rim:var(--ink)] has-checked:[--fill:color-mix(in_srgb,var(--signal)_30%,var(--surface))] has-checked:[--rim-w:2.2px] has-checked:[--rim:var(--ink)] has-focus-visible:outline-2">
              <input type="radio" name="hours" className="sr-only" checked={hours === choice} onChange={() => setHours(choice)} />{t.admin.muteHours[choice]}
            </label>
          ))}
        </div>
      </fieldset>
      <Field id="mute-reason" label={t.admin.muteReason}><Input id="mute-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={MUTE_REASON_MAX} placeholder={t.admin.muteReasonHint} autoComplete="off" /></Field>
      <div className="flex justify-end"><Button type="submit" variant="signal" pending={pending}>{t.admin.mute}</Button></div>
    </form>
  );
}
