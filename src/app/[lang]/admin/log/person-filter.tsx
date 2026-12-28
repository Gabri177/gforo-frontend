"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Choose } from "@/components/ui/choose";
import { useGoing } from "@/lib/going";
import { useDictionary } from "@/lib/i18n/client";

export function PersonFilter({ value, kind, people }: { value: string; kind?: string; people: { id: number; name: string }[] }) {
  const t = useDictionary();
  const router = useRouter();
  const [going, go] = useTransition();
  useGoing(going);
  const href = (who: string) => {
    const next = new URLSearchParams({ ...(kind && { kind }), ...(who && { who }) });
    return next.size ? `/admin/log?${next}` : "/admin/log";
  };
  return <Choose value={value} label={t.log.who} className="w-full sm:w-56" options={[{ value: "", label: t.log.everyone }, ...people.map(({ id, name }) => ({ value: String(id), label: name }))]} onChange={(who) => go(() => router.push(href(who)))} />;
}
