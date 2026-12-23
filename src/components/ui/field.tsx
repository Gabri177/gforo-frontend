import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const inner = "size-full bg-transparent px-4.5 text-base text-ink outline-none placeholder:text-muted/80";

type Shell = { /** 大小和位置 */ className?: string; /** 里面的字 */ inputClassName?: string; /** 平时不画描边 */ plain?: boolean };

/** 输入框没法裁成弯边，所以描边和底色画在外面这层壳上，里面的框是透明的。 */
const Shell = ({ className, plain, children }: Shell & { children: ReactNode }) =>
  <span className={cn("field rim block h-12 w-full min-w-0 rounded-stream", plain && "plain", className)}>{children}</span>;

export function Input({ className, inputClassName, plain, ...props }: ComponentProps<"input"> & Shell) {
  return <Shell className={className} plain={plain}><input className={cn(inner, inputClassName)} {...props} /></Shell>;
}

export function Select({ className, inputClassName, ...props }: ComponentProps<"select"> & Omit<Shell, "plain">) {
  return <Shell className={className}><select className={cn(inner, "chooser cursor-pointer pr-11", inputClassName)} {...props} /></Shell>;
}

/** 多行的输入框：写多了自己变高。不会自己变高的浏览器，右下角可以拖 */
export function Area({ className, ...props }: ComponentProps<"textarea">) {
  return <span className="area pool block"><textarea className={cn(inner, "field-sizing-content block h-auto max-h-80 min-h-24 resize-y py-2.5 supports-[field-sizing:content]:resize-none", className)} {...props} /></span>;
}

type FieldProps = { id: string; label: string; error?: string; hint?: ReactNode; className?: string; children: ReactNode };

export function Field({ id, label, error, hint, className, children }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="wobble text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** 整张表单的错误，不属于某一个输入框 */
export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="wobble rounded-stream bg-danger/10 px-5 py-3 font-semibold text-danger">{message}</p>;
}
