import type { ReactNode } from "react";
import { Mark, type Icon } from "./mark";

type Props = { children: ReactNode; intro?: ReactNode; icon?: Icon; /** 图标的颜色，见 Mark */ tone?: number };

export function PageTitle({ children, intro, icon, tone }: Props) {
  return (
    <div className="mb-5 px-1">
      <h1 className="flex items-center gap-3 font-display text-[2rem] leading-tight font-extrabold tracking-tight">
        {icon && <Mark icon={icon} tone={tone} className="size-11" />}
        <span className="min-w-0 wrap-anywhere">{children}</span>
      </h1>
      {intro && <p className="mt-2 max-w-prose text-muted">{intro}</p>}
    </div>
  );
}
