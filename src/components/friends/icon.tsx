import type { ComponentProps } from "react";

/** 两滴水碰到一起，中间是两个人共有的那一点：互相关注就是好友。 */
export function FriendsIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M8.700 5.300c3.700-.4 6.700 2.500 6.800 6.300.1 4-2.600 7-6.200 7.200-3.900.2-6.900-2.500-7-6.500-.1-3.700 2.600-6.600 6.400-7Z" />
      <path d="M15.300 5.200c3.600.2 6.500 3.100 6.400 7-.1 3.800-3.100 6.700-6.900 6.500-3.600-.2-6.400-3.200-6.300-7 .1-3.900 3.200-6.700 6.800-6.500Z" />
      <path d="M12.100 7.300c2 1.600 2.700 3 2.600 4.800-.1 1.700-.9 3.200-2.700 4.600-1.700-1.400-2.700-3-2.600-4.800.1-1.700 1-3.200 2.700-4.600Z" fill="currentColor" stroke="none" />
    </svg>
  );
}
