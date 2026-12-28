import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

const FRONT = "M2 17.800c0-2.600 1.300-3.700 4-3.800l34-.6c3.300 0 4.800 1.200 4.800 4l.1 13.100c0 3.300-1.300 4.700-4.500 4.700L7 35.900c-3.300 0-4.800-1.300-4.800-4.400z";

/** 一块金砖，正面、顶面和侧面各一种金色，顶上两颗小钉。glint 是一道扫过去的光。 */
export function GoldenBrick({ glint = false, className, ...props }: ComponentProps<"svg"> & { glint?: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 54 38" aria-hidden className={cn("overflow-visible", className)} {...props}>
      <path d="M12.500 9.200c-.2-3 1.300-4 4.300-4s4.700 1 4.500 4zM28.500 9.200c-.2-3 1.300-4 4.300-4s4.700 1 4.500 4z" fill="#ffe071" />
      <path d="M3.600 14.200C5.500 10.800 8 8.300 11 8.100L45 7.700c3 0 5.200.8 6.100 2.500L43 15.500 5 16.500z" fill="#ffe486" />
      <path d="M43.200 14.700l7.700-5.100c1.300 1.600 1.600 4.200 1.500 7.500l-.4 8.700c-.2 2.600-2.700 5-7.600 8.400z" fill="#c98708" />
      <path d={FRONT} fill="#f7b51d" />
      <path d="M6.200 18.300c0-1.300.7-1.900 2-1.900l30-.5" fill="none" stroke="#fff3c0" strokeWidth="1.900" strokeLinecap="round" />
      <path d="M23.300 19.600l1.700 3.700 4 .5-3 2.700.8 4-3.500-2-3.500 2 .8-4-3-2.700 4-.5z" fill="#fff3c0" />
      {glint && <g clipPath={`url(#${id})`}><clipPath id={id}><path d={FRONT} /></clipPath><path className="glint" d="M4 40L14 10H21L11 40Z" fill="#fff" opacity=".7" /></g>}
    </svg>
  );
}
