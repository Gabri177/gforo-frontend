"use client";

import { Award, Bookmark, CircleUserRound, Ellipsis, FolderOpen, Hourglass, Languages, LogOut, Moon, Settings, ShieldCheck, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useRef, useTransition, type ComponentType, type SVGProps } from "react";
import { toast } from "sonner";
import { BrickIcon } from "@/components/brick/brick-icon";
import { ConnectIcon } from "@/components/connect/pictures";
import { FriendsIcon } from "@/components/friends/icon";
import { useReadNotice } from "@/components/community/community-here";
import { Avatar } from "@/components/ui/avatar";
import { UserName } from "@/components/ui/user-name";
import { logout } from "@/lib/actions/auth";
import { clearDrafts } from "@/lib/drafts";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { connectWords } from "@/lib/i18n/features/connect";
import { capsuleWords } from "@/lib/i18n/features/capsules";
import { friendsWords } from "@/lib/i18n/features/friends";
import { forgetLikes } from "@/lib/likes";
import { forgetReactions } from "@/lib/reacted";
import { disablePush } from "@/lib/push";
import { clearReading } from "@/lib/reading";
import { middle } from "@/lib/source";
import { cn } from "@/lib/utils";
import { iconButtonStyles, menuItemStyles, menuStyles } from "./styles";
import { toggleLang, toggleTheme } from "./toggles";
import { useUnread } from "./unread";

export type Account = { id: number; name: string; username: string; avatar: string | null; /** 能进管理后台的哪一页，都不能进就是 null */ adminHref: string | null };

/** 右上角的头像菜单。没登录时 account 是 null，菜单里只剩外观和语言。 */
export function AccountMenu({ account }: { account: Account | null }) {
  const t = useDictionary();
  const lang = useLang();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { bricks } = useUnread();
  const read = useReadNotice();
  const trigger = useRef<HTMLButtonElement>(null);

  const link = (href: string, label: string, Icon: ComponentType<SVGProps<SVGSVGElement>>, extra?: string) => (
    <DropdownMenu.Item key={href} className={menuItemStyles} onSelect={() => router.push(href)}><Icon className="size-[18px] text-muted" aria-hidden />{label}{extra && <span className="ml-auto pl-4 font-semibold text-muted tabular-nums">{extra}</span>}</DropdownMenu.Item>
  );
  const separator = <DropdownMenu.Separator className="ripple-line mx-3 my-0.5" />;
  const signOut = () => startTransition(async () => { await disablePush(); await logout().then(() => { clearDrafts(); clearReading(); forgetLikes(); forgetReactions(); router.refresh(); toast.success(t.nav.loggedOut); }, () => toast.error(t.errors.offline)); });

  return (
    <DropdownMenu.Root modal={false}>
      {account ? (
        <DropdownMenu.Trigger ref={trigger} aria-label={t.nav.account} disabled={pending} data-purse
          className="pebble shrink-0 disabled:opacity-60">
          <Avatar src={account.avatar} name={account.name} className="size-10" />
        </DropdownMenu.Trigger>
      ) : (
        <DropdownMenu.Trigger ref={trigger} aria-label={t.nav.menu} title={t.nav.menu} className={iconButtonStyles}><Ellipsis className="size-[22px]" aria-hidden /></DropdownMenu.Trigger>
      )}
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} collisionPadding={12} className={cn(menuStyles, "no-scrollbar max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto overscroll-contain")}>
          {account && (
            <>
              <div className="px-3 pt-1.5 pb-1 leading-tight">
                <p className="flex max-w-60 font-semibold"><UserName>{account.name}</UserName></p>
                <p className="mt-0.5 text-sm text-muted">@{account.username}</p>
              </div>
              {separator}
              {link(`/user/${account.id}`, t.nav.profile, CircleUserRound)}
              {link("/friends", friendsWords[lang].heading, FriendsIcon)}
              {link("/favorites", t.nav.favorites, Bookmark)}
              {link("/bricks", t.nav.bricks, BrickIcon, bricks?.balance.toLocaleString("en-US"))}
              {link("/titles", t.titles.heading, Award)}
              {link("/capsules", capsuleWords[lang].title, Hourglass)}
              {link("/files", t.nav.files, FolderOpen)}
              {link("/connect", connectWords[lang].menu, ConnectIcon)}
              {link("/settings", t.nav.settings, Settings)}
              {account.adminHref && link(account.adminHref, t.nav.admin, ShieldCheck)}
              {separator}
            </>
          )}
          {/* 切换深浅色后菜单不关，能马上看到效果 */}
          <DropdownMenu.Item className={menuItemStyles} onSelect={(event) => { event.preventDefault(); toggleTheme(event.target as Element); }}>
            <Sun className="size-[18px] text-muted not-dark:hidden" aria-hidden /><Moon className="size-[18px] text-muted dark:hidden" aria-hidden />
            <span className="not-dark:hidden">{t.nav.light}</span><span className="dark:hidden">{t.nav.dark}</span>
          </DropdownMenu.Item>
          <DropdownMenu.Item className={menuItemStyles} onSelect={() => toggleLang(lang)}><Languages className="size-[18px] text-muted" aria-hidden />{t.nav.language}</DropdownMenu.Item>
          {account && <DropdownMenu.Item className={menuItemStyles} onSelect={signOut}><LogOut className="size-[18px] text-muted" aria-hidden />{t.nav.logout}</DropdownMenu.Item>}
          {separator}
          <div className="flex px-1.5">{(["rules", "privacy"] as const).map((name) => <DropdownMenu.Item key={name} className="cursor-pointer rounded-stream px-2 py-1.5 text-[13px] text-muted outline-none data-highlighted:bg-ink/7 data-highlighted:text-ink" onSelect={(event) => read(name, { ...middle(event.target as Element), element: trigger.current })}>{t.nav[name]}</DropdownMenu.Item>)}</div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
