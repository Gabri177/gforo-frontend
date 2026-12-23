"use client";

import { Hammer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { saveProposalGoal } from "@/lib/actions/bricks";
import { attempt } from "@/lib/attempt";
import { PROPOSAL_LIMITS } from "@/lib/bricks";
import { useDictionary } from "@/lib/i18n/client";

/** 建一个新板块要凑多少砖。 */
export function GoalForm({ goal }: { goal: number }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [text, setText] = useState(String(goal));
  const value = /^\d{1,6}$/.test(text.trim()) ? Number(text) : NaN;
  const valid = value >= PROPOSAL_LIMITS.goal[0] && value <= PROPOSAL_LIMITS.goal[1];
  const save = () => run(async () => {
    const result = await attempt(saveProposalGoal(value));
    if (!result.ok) return showError(result);
    toast.success(t.admin.goalSaved);
  });
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (valid) save(); }}>
      <Heading icon={Hammer} tone={2} className="mb-4">{t.proposals.heading}</Heading>
      <Field id="proposal-goal" label={t.admin.goal} hint={valid && t.admin.goalHint(Math.ceil(value / 5))} error={valid ? undefined : t.admin.goalRange}>
        <div className="flex gap-2"><Input id="proposal-goal" inputMode="numeric" autoComplete="off" value={text} onChange={(event) => setText(event.target.value)} aria-invalid={!valid} aria-describedby={valid ? "proposal-goal-hint" : "proposal-goal-error"} className="max-w-40" /><Button type="submit" className="h-12" pending={pending} disabled={!valid || value === goal}>{t.settings.save}</Button></div>
      </Field>
    </form>
  );
}
