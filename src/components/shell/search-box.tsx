"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";
import { Input } from "@/components/ui/field";
import { useDictionary } from "@/lib/i18n/client";
import { cn, SEARCH_MAX } from "@/lib/utils";
import { FormGoing } from "./going-stream";
import { useCurrentPath } from "./nav-link";

/** 顶部导航和搜索页共用的搜索框。 */
export function SearchBox({ className, boxClassName, ...props }: { className?: string; boxClassName?: string } & Omit<ComponentProps<"input">, "className">) {
  const t = useDictionary();
  return (
    <Form action="/search" role="search" onSubmit={(event) => { const box = event.currentTarget.querySelector("input"); if (!box?.value.trim()) { event.preventDefault(); box?.focus(); } }} className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 z-1 left-4 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
      <Input plain name="q" type="search" maxLength={SEARCH_MAX} aria-label={t.search.placeholder} placeholder={t.search.placeholder} autoComplete="off" enterKeyHint="search"
        className={boxClassName} inputClassName="pr-4 pl-11" {...props} />
      <FormGoing />
    </Form>
  );
}

/** 顶部导航里的搜索框。在搜索页时显示正在搜的词。 */
export function TopSearch({ className }: { className?: string }) {
  const path = useCurrentPath();
  const query = useSearchParams().get("q") ?? "";
  const keyword = path === "/search" ? query : "";
  return <SearchBox key={keyword} defaultValue={keyword} className={className} boxClassName="h-11" />;
}
