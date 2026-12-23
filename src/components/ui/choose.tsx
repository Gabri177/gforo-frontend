"use client";

import { Check, Search } from "lucide-react";
import { Popover } from "radix-ui";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { menuItemStyles } from "@/components/shell/styles";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Input } from "./field";

export type Choice = { value: string; label: string; icon?: ReactNode };

type Props = {
  id?: string; value: string; options: Choice[]; onChange: (value: string) => void;
  /** 外面没有写着名字的标签时填 */
  label?: string;
  /** 还没选时显示的字 */
  placeholder?: string;
  className?: string;
};

/** 多到这个数就能搜 */
const MANY = 10;
/** 多到这个数就要滚动，上下两头淡出 */
const TALL = 7;

/** 从几个里选一个。不用浏览器自带的 select：它弹出来的列表是系统的样子，改不了。 */
export function Choose({ id, value, options, onChange, label, placeholder, className }: Props) {
  const t = useDictionary();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const many = options.length > MANY;
  const wanted = query.trim().toLowerCase();
  const shown = wanted ? options.filter((option) => option.label.toLowerCase().includes(wanted)) : options;
  const chosen = options.find((option) => option.value === value);
  const optionId = (index: number) => `${uid}-${index}`;

  const change = (next: boolean) => {
    if (next) { setQuery(""); setActive(Math.max(0, options.findIndex((option) => option.value === value))); }
    setOpen(next);
  };
  const pick = (option?: Choice) => { if (option) { setOpen(false); if (option.value !== value) onChange(option.value); } };
  const go = (index: number) => { setActive(index); document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" }); };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing || !shown.length) return;
    const typing = event.target === search.current;
    const last = shown.length - 1;
    const { key } = event;
    if (key === "ArrowDown") go(active >= last ? 0 : active + 1);
    else if (key === "ArrowUp") go(active <= 0 ? last : active - 1);
    else if (key === "Home" && !typing) go(0);
    else if (key === "End" && !typing) go(last);
    else if (key === "Enter" || (key === " " && !typing)) pick(shown[active]);
    else if (!typing && key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      // 直接按一个字母，跳到下一个以它开头的
      const from = [...shown.keys()].map((step) => (active + 1 + step) % shown.length);
      const hit = from.find((index) => shown[index].label.toLowerCase().startsWith(key.toLowerCase()));
      if (hit === undefined) return;
      go(hit);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <Popover.Root modal open={open} onOpenChange={change}>
      <Popover.Trigger id={id} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${uid}-list` : undefined} aria-label={label && chosen ? `${label}: ${chosen.label}` : label}
        onKeyDown={(event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); change(true); } }}
        className={cn("field rim block h-12 w-full min-w-0 rounded-stream text-left text-base", className)}>
        <span className="chooser flex size-full items-center gap-2 pr-10 pl-4.5">{chosen?.icon}<span className={cn("truncate", !chosen && !placeholder && "text-muted")}>{chosen?.label ?? placeholder}</span></span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={12} onKeyDown={onKeyDown}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            // 手机上不抢着弹键盘，想搜的人自己点
            (many && matchMedia("(pointer: fine)").matches ? search : list).current?.focus({ preventScroll: true });
            document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
          }}
          className="panel sheet z-50 flex max-h-[min(21rem,var(--radix-popover-content-available-height))] w-max max-w-[min(24rem,calc(100vw-24px))] min-w-[max(11rem,var(--radix-popover-trigger-width))] flex-col p-1.5 text-ink outline-none">
          {many && (
            <div className="relative p-1.5 pb-0">
              <Search className="pointer-events-none absolute top-1/2 left-5 z-1 size-4.5 -translate-y-1/2 text-muted" aria-hidden />
              <Input ref={search} type="search" value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} role="combobox" aria-expanded aria-controls={`${uid}-list`} aria-activedescendant={shown.length ? optionId(active) : undefined} aria-label={t.nav.search} placeholder={t.nav.search} autoComplete="off" className="h-10" inputClassName="pl-10 text-[15px]" />
            </div>
          )}
          <ul ref={list} id={`${uid}-list`} role="listbox" tabIndex={-1} aria-label={label ?? placeholder} aria-activedescendant={shown.length ? optionId(active) : undefined}
            className={cn("min-h-0 overflow-y-auto overscroll-contain outline-none [scrollbar-width:thin]", shown.length > TALL && "fade-ends pt-2 pb-5")}>
            {shown.map((option, index) => (
              <li key={option.value} id={optionId(index)} role="option" aria-selected={option.value === value} data-highlighted={index === active || undefined}
                onPointerMove={() => { if (index !== active) setActive(index); }} onClick={() => pick(option)} className={cn(menuItemStyles, "gap-2.5")}>
                {option.icon}<span className="min-w-0 flex-1 truncate">{option.label}</span>
                <Check className={cn("size-4.5 shrink-0", option.value !== value && "invisible")} strokeWidth={3} aria-hidden />
              </li>
            ))}
          </ul>
          {!shown.length && <p role="status" className="px-4 py-3 text-[15px] text-muted">{t.nav.nothing}</p>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
