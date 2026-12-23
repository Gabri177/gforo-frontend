import type { ComponentProps } from "react";

/** 三块摞起来的砖。 */
export function BrickIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round" aria-hidden {...props}>
      <rect x="7" y="5" width="10" height="6.5" rx="1.6" /><rect x="2" y="13" width="9" height="6.5" rx="1.6" /><rect x="13" y="13" width="9" height="6.5" rx="1.6" />
    </svg>
  );
}
