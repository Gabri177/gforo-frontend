import { cn } from "@/lib/utils";

type Props<T> = { label: string; options: readonly (readonly [value: T, text: string])[]; value: T | null; onChange: (value: T) => void };

/** 一排选一个，发帖时填玩法用。 */
export function Pills<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-sm font-semibold" aria-hidden>{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map(([option, text]) => (
          <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}
            className={cn("rim h-10 rounded-drop px-3.5 text-[15px] font-medium transition-[scale] hover:[--rim:var(--ink)] active:scale-95", option === value && "font-semibold [--fill:color-mix(in_srgb,var(--signal)_38%,var(--surface))] [--rim-w:2.2px] [--rim:var(--ink)]")}>{text}</button>
        ))}
      </div>
    </div>
  );
}
