import { Bell, Building2, CircleUserRound, House, LayoutGrid, Plus, Search, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { GuestMark } from "@/components/auth/login-here";
import { InboxLink } from "@/components/inbox/inbox-link";
import { buttonStyles } from "@/components/ui/button";
import { ADMIN_SECTIONS } from "@/lib/admin";
import { cannotTellWho, getCurrentUser } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { getDictionary } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { Flow } from "@/components/ui/flow";
import { AccountMenu, type Account } from "./account-menu";
import { BackButton } from "./back-button";
import { Logo } from "./logo";
import { GoingStream } from "./going-stream";
import { HeaderInbox } from "./header-inbox";
import { GuestLink, NavLink, NewPostLink } from "./nav-link";
import { Reconnecting } from "./reconnecting";
import { TopSearch } from "./search-box";
import { iconButtonStyles, shellWidth } from "./styles";
import { TabBarFrame } from "./tab-bar-frame";
import { UnreadBadge } from "./unread";

async function getAccount(): Promise<Account | null> {
  const user = await getCurrentUser();
  return user && {
    id: user.id, name: displayName(user, ""), username: user.username, avatar: user.headerUrl,
    adminHref: ADMIN_SECTIONS.find(({ permission }) => can(user, permission))?.href ?? null,
  };
}

/** 顶部一条，一直在屏幕上。手机上只留返回、标志和右边的按钮，其余在底部标签栏；没有标签栏的页面，铃铛也在这里。 */
export async function Header() {
  const t = await getDictionary();
  return (
    <header className="site-header shore-bottom sticky top-0 z-30 bg-bg">
      <GoingStream />
      <div className={cn(shellWidth, "flex h-14 items-center gap-1 md:h-17 md:gap-2")}>
        <Suspense><BackButton className="-ml-2 md:hidden" /></Suspense>
        <Logo />
        <nav aria-label={t.nav.main} className="max-md:hidden md:ml-3">
          <Suspense><Flow id="main" className="flex">
            {([{ href: "/", label: t.nav.home, icon: House }, { href: "/boards", label: t.nav.boards, icon: LayoutGrid, within: "/board/" }, { href: "/town", label: t.nav.town, icon: Building2 }] satisfies Destination[]).map(({ icon: Icon, ...item }: Destination) => (
              <NavLink key={item.href} href={item.href} within={item.within}
                className="group flex h-10 items-center gap-2 rounded-drop px-4 font-medium text-muted transition-colors hover:bg-surface/70 hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink">
                <Icon className="size-[18px] shrink-0 group-aria-[current=page]:text-award" strokeWidth={2.2} aria-hidden />{item.label}
              </NavLink>
            ))}
          </Flow></Suspense>
        </nav>
        <Suspense fallback={<div className="flex-1" />}><TopSearch className="flex-1 max-md:invisible max-md:w-0 max-md:min-w-0 md:mx-3" /></Suspense>
        <Suspense fallback={<div className="size-10" />}><HeaderAccount /></Suspense>
      </div>
    </header>
  );
}

async function HeaderAccount() {
  const [t, account] = await Promise.all([getDictionary(), getAccount()]);
  if (!account && (await cannotTellWho())) return <Reconnecting />;
  return (
    <>
      {account ? (
        <>
          <Link href="/search" aria-label={t.nav.search} className={cn(iconButtonStyles, "text-ink md:hidden")}><Search className="size-[22px]" aria-hidden /></Link>
          <HeaderInbox />
          <NewPostLink className={buttonStyles({ variant: "signal", className: "mx-1.5 max-md:hidden" })}><Plus className="size-[18px]" strokeWidth={2.8} aria-hidden />{t.nav.newPost}</NewPostLink>
        </>
      ) : (
        <>
          <GuestMark />
          {/* 手机上，登录在底部的标签栏里 */}
          <GuestLink className={buttonStyles({ variant: "signal", className: "mx-1.5 px-6 max-md:hidden" })}>{t.nav.login}</GuestLink>
        </>
      )}
      <AccountMenu account={account} />
    </>
  );
}

/** 手机底部的标签栏。帖子页的那个位置留给回复框。 */
export async function TabBar() {
  const t = await getDictionary();
  return <TabBarFrame label={t.nav.main}><Suspense><Flow id="tabs" color="var(--raised)" className="tall grid h-15 grid-cols-5"><TabItems t={t} /></Flow></Suspense></TabBarFrame>;
}

const tabStyles = "group relative isolate flex flex-col items-center justify-center gap-1 text-muted transition-colors hover:text-ink aria-[current=page]:text-ink";

type Destination = { href: string; label: string; icon: LucideIcon; within?: string };

async function TabItems({ t }: { t: Dictionary }) {
  const account = await getAccount();
  const waiting = !account && (await cannotTellWho());
  const face = (Icon: LucideIcon, label: string) => (
    <>
      {/* 选中和悬停的那滴水，图标和文字都盖住 */}
      <span data-spot aria-hidden className="absolute inset-x-0.5 inset-y-0.5 -z-1 rounded-drop transition-colors group-hover:bg-raised/70 group-aria-expanded:bg-raised/70 group-aria-[current=page]:bg-transparent" />
      <Icon className="size-6 group-aria-[current=page]:stroke-[2.5]" strokeWidth={1.9} aria-hidden />
      <span className="text-[11px] leading-none font-medium">{label}</span>
    </>
  );
  const tab = ({ href, label, icon, within }: Destination) => (
    <NavLink key={href} href={href} within={within} className={tabStyles}>{face(icon, label)}</NavLink>
  );
  return (
    <>
      {tab({ href: "/", label: t.nav.home, icon: House })}
      {tab({ href: "/boards", label: t.nav.boards, icon: LayoutGrid, within: "/board/" })}
      <NewPostLink aria-label={t.nav.newPost} className="grid place-items-center"><span className="pebble -mt-5 grid size-13 place-items-center bg-signal text-on-signal"><Plus className="size-6" strokeWidth={2.8} aria-hidden /></span></NewPostLink>
      {account ? <InboxLink side="top" className={tabStyles}>{face(Bell, t.nav.inbox)}<UnreadBadge className="top-1 left-1/2 ml-1" /></InboxLink> : tab({ href: "/search", label: t.nav.search, icon: Search })}
      {account ? tab({ href: `/user/${account.id}`, label: t.nav.me, icon: CircleUserRound }) : waiting ? <Reconnecting tab /> : <GuestLink className={tabStyles}>{face(CircleUserRound, t.nav.login)}</GuestLink>}
    </>
  );
}
