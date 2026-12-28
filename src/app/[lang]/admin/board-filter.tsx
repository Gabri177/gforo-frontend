"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Choose } from "@/components/ui/choose";
import { useGoing } from "@/lib/going";
import { useDictionary } from "@/lib/i18n/client";

type Props = { value: string; boards: { id: number; name: string }[]; /** 在哪一页里筛选 */ path: string; /** 换板块时地址里要留着的 */ keep?: Record<string, string> };

/** 只看一个板块的。 */
export function BoardFilter({ value, boards, path, keep }: Props) {
  const t = useDictionary();
  const router = useRouter();
  const [going, go] = useTransition();
  useGoing(going);
  const href = (board: string) => {
    const next = new URLSearchParams({ ...keep, ...(board && { board }) });
    return next.size ? `${path}?${next}` : path;
  };
  return <Choose value={value} label={t.moderate.board} className="w-full sm:w-64" options={[{ value: "", label: t.moderate.everyBoard }, ...boards.map(({ id, name }) => ({ value: String(id), label: name }))]} onChange={(next) => go(() => router.push(href(next)))} />;
}
