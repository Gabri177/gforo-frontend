"use client";

import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Choose } from "@/components/ui/choose";
import { Heading } from "@/components/ui/heading";
import { useActionError } from "@/components/use-action-error";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { saveCompression } from "@/lib/actions/uploads";
import { attempt } from "@/lib/attempt";
import { formatSize } from "@/lib/files";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { mediaWords } from "@/lib/i18n/features/media";
import { EXAMPLE, SIDES } from "@/lib/media";
import { QUALITIES, type Compression } from "@/lib/uploads";
import { cn } from "@/lib/utils";

/** 开关、压到什么程度、视频最长的边。 */
export function CompressionForm({ compression }: { compression: Compression }) {
  const t = useDictionary();
  const lang = useLang();
  const w = mediaWords[lang].admin;
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [{ enabled, quality, maxSide }, setForm] = useState(compression);
  const change = (part: Partial<Compression>) => setForm((form) => ({ ...form, ...part }));
  const changed = enabled !== compression.enabled || quality !== compression.quality || maxSide !== compression.maxSide;
  useLeaveWarning(changed && !pending);
  const save = () => run(async () => {
    const result = await attempt(saveCompression({ enabled, quality, maxSide }));
    if (!result.ok) return showError(result, save);
    toast.success(enabled === compression.enabled ? w.saved : enabled ? w.turnedOn : w.turnedOff);
  });
  const size = (bytes: number) => formatSize(bytes, lang);
  const sides = SIDES.includes(maxSide) ? SIDES : [...SIDES, maxSide].sort((a, b) => a - b);
  return (
    <form onSubmit={(event) => { event.preventDefault(); save(); }} data-unsaved={changed || undefined} className="panel space-y-5 p-5 sm:p-6">
      <Heading icon={SlidersHorizontal} tone={3}>{w.formHeading}</Heading>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-0.5" checked={enabled} onChange={(event) => change({ enabled: event.target.checked })} />
        <span className="min-w-0 leading-snug"><span className="block font-semibold">{w.enable}</span><span className="text-sm text-muted">{w.enableHint}</span></span>
      </label>
      <fieldset disabled={!enabled} className={cn("transition-opacity", !enabled && "opacity-55")}>
        <legend className="mb-1.5 text-sm font-semibold">{w.quality}</legend>
        <div className="-mx-2 space-y-1">
          {QUALITIES.map((one) => {
            const [name, about] = w.qualities[one];
            return (
              <label key={one} className={cn("wash flex items-start gap-3 px-3.5 py-2.5", enabled && "cursor-pointer")}>
                <input type="radio" name="quality" className="mt-0.5" checked={quality === one} onChange={() => change({ quality: one })} />
                <span className="min-w-0 leading-snug">
                  <span className="font-semibold">{name}</span> <span className="text-sm text-muted">{about}</span>
                  <span className="mt-0.5 block text-sm tabular-nums">{w.example(size(EXAMPLE.photo[one]), size(EXAMPLE.minute[one]))}</span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="mt-1.5 text-sm text-muted">{w.examples(size(EXAMPLE.photo.before), size(EXAMPLE.minute.before))}</p>
      </fieldset>
      {enabled && (
        <div className="space-y-1.5">
          <label htmlFor="media-side" className="block text-sm font-semibold">{w.side}</label>
          <Choose id="media-side" value={String(maxSide)} options={sides.map((side) => ({ value: String(side), label: w.sides[side] ?? String(side) }))} onChange={(value) => change({ maxSide: Number(value) })} />
          <p className="text-sm text-muted">{w.sideHint}</p>
        </div>
      )}
      <div className="flex justify-end"><Button type="submit" variant="signal" pending={pending} disabled={!changed}>{t.mail.save}</Button></div>
    </form>
  );
}
