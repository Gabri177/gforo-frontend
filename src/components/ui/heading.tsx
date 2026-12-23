import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Mark, type Icon } from "./mark";

type Props = { id?: string; icon: Icon; /** 图标的颜色，见 Mark */ tone?: number; className?: string; children: ReactNode };

/** 每张卡片、每一段内容上面的小标题：一小滴颜色加名字。整站都用这一个，大小和间距才一样。页面最上面的大标题用 PageTitle。 */
export const Heading = ({ id, icon, tone, className, children }: Props) => (
  <h2 id={id} className={cn("flex min-w-0 items-center gap-2.5 text-lg leading-snug font-bold", className)}><Mark icon={icon} tone={tone} className="size-9" /><span className="min-w-0 wrap-anywhere">{children}</span></h2>
);
