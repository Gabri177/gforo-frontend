"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 数字变了会动一下：变大从下面涨上来，变小从上面落下来。第一次出现时不动。 */
export function Rolling({ value, className, children = value }: { value: number; className?: string; children?: ReactNode }) {
  const [last, setLast] = useState({ value, way: 0 });
  if (last.value !== value) setLast({ value, way: Math.sign(value - last.value) });
  return <span key={value} className={cn("inline-block tabular-nums", last.way > 0 && "roll-up", last.way < 0 && "roll-down", className)}>{children}</span>;
}
