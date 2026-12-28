import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

/** 一段能复制的命令或代码。复制的按钮一直在，手机上也点得到。 */
export function Code({ children, label, className }: { children: string; label: string; className?: string }) {
  return (
    <div className={cn("pool relative", className)}>
      <pre tabIndex={0} className="overflow-x-auto py-3.5 pr-16 pl-4.5 font-mono text-[13.5px] leading-relaxed [scrollbar-width:thin]"><code>{children}</code></pre>
      <CopyButton text={children} label={label} quiet className="absolute top-1.5 right-1.5 bg-raised px-3" />
    </div>
  );
}
