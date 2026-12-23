import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Level, ResultDrop } from "./liquid";

const variants = cva(
  "relative isolate inline-flex shrink-0 items-center justify-center gap-1.5 rounded-drop font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:not-aria-busy:opacity-55 aria-busy:cursor-progress",
  {
    variants: {
      variant: {
        signal: "bg-signal text-on-signal hover:bg-signal-press",
        outline: "rim text-ink hover:[--rim:var(--ink)]",
        ghost: "text-muted hover:bg-raised hover:text-ink",
        ink: "bg-ink text-bg hover:opacity-85",
        danger: "bg-danger text-surface hover:opacity-90",
      },
      size: { sm: "h-9 px-4 text-sm", md: "h-10 px-5 text-[15px]", lg: "h-12 px-6 text-base", icon: "size-9" },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

/** 进行中时，按钮里那层水的颜色。上面的字要一直看得清。 */
const WATER = { signal: "#f3b300", outline: "color-mix(in srgb, var(--ink) 11%, transparent)", ghost: "color-mix(in srgb, var(--ink) 11%, transparent)", ink: "color-mix(in srgb, var(--bg) 24%, transparent)", danger: "rgb(0 0 0 / 0.2)" };

/** 链接也能长得像按钮。className 里的样式优先。 */
export const buttonStyles = (options?: Parameters<typeof variants>[0]) => cn(variants(options));

type Props = ComponentProps<"button"> & VariantProps<typeof variants> & {
  /** 正在进行：按钮里的水慢慢涨起来，宽度和字都不变 */
  pending?: boolean;
  /** 知道进度时填，水就涨到这么高 */
  progress?: number;
  /** 刚刚做成了：前面出现一个勾 */
  done?: boolean;
};

export function Button({ className, variant, size, pending, progress, done, disabled, children, type = "button", ...props }: Props) {
  return (
    <button type={type} disabled={disabled || pending} aria-busy={pending || undefined} className={buttonStyles({ variant, size, className: cn(done && "opacity-100!", className) })} {...props}>
      {pending && <Level value={progress ?? 0.88} color={WATER[variant ?? "outline"]} className={cn("-z-1", progress === undefined && "filling")} />}
      {done && <ResultDrop className="-ml-1 size-5" />}
      {children}
    </button>
  );
}
