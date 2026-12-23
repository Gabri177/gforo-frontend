"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";
import { LinkGoing, ReadyLink } from "@/components/ui/ready-link";
import { withNext } from "@/lib/utils";

/** 网址由 proxy 改写过，服务端看到的路径可能带 /zh 或 /en，比较前先去掉。 */
export const useCurrentPath = () => usePathname().replace(/^\/(zh|en)(?=\/|$)/, "") || "/";

/** within：下级页面也算在这一项里，比如 /board/3 属于“板块”。 */
export function NavLink({ href, within, ...props }: ComponentProps<typeof ReadyLink> & { href: string; within?: string }) {
  const path = useCurrentPath();
  const current = path === href || (within !== undefined && path.startsWith(within));
  return <ReadyLink href={href} aria-current={current ? "page" : undefined} {...props} />;
}

/** 登录，注册也在那一页里。完成后回到现在这一页。 */
export function GuestLink({ children, ...props }: Omit<ComponentProps<typeof Link>, "href">) {
  const path = useCurrentPath();
  const query = useSearchParams().toString();
  return <Link href={withNext("/login", query ? `${path}?${query}` : path)} {...props}>{children}<LinkGoing /></Link>;
}

/** 在板块里点发帖，直接选好这个板块。 */
export function NewPostLink(props: Omit<ComponentProps<typeof ReadyLink>, "href">) {
  const board = /^\/board\/(\d+)$/.exec(useCurrentPath())?.[1];
  return <ReadyLink href={board ? `/new?board=${board}` : "/new"} {...props} />;
}
