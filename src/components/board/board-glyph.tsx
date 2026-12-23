import { createElement, type ReactNode, type SVGProps } from "react";
import { boardIcon } from "@/lib/board-icons";

/** 按板块名字配的小图标，配不出来时显示 fallback。 */
export function BoardGlyph({ name, fallback, ...props }: { name: string; fallback: ReactNode } & SVGProps<SVGSVGElement>) {
  const icon = boardIcon(name);
  return icon ? createElement(icon, { "aria-hidden": true, ...props }) : fallback;
}
