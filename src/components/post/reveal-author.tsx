"use client";

import { VenetianMask } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { revealAuthor } from "@/lib/actions/admin";
import { displayName } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { readingWords } from "@/lib/i18n/features/reading";

/** 看匿名板块里的一条是谁写的。先说清楚会留下记录，再看。 */
export function RevealAuthor({ kind, id, open, onOpenChange }: { kind: "post" | "comment"; id: number; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useDictionary();
  const w = readingWords[useLang()];
  const router = useRouter();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const look = () => run(async () => {
    const result = await attempt(revealAuthor(kind, id));
    onOpenChange(false);
    if (!result.ok) return showError(result);
    const { data: person } = result;
    toast(w.revealed(displayName(person, t)), { duration: 12_000, ...(person?.id && { action: { label: w.openProfile, onClick: () => router.push(`/user/${person.id}`) } }) });
  });
  return <ConfirmDialog open={open} onOpenChange={onOpenChange} pending={pending} onConfirm={look} icon={VenetianMask} tone="signal" title={w.revealTitle} body={w.revealBody} action={w.revealAction} />;
}
