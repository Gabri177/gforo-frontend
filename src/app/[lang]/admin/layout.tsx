import { Award, ChartColumn, Flag, LayoutGrid, MailCheck, Megaphone, Radio, ShieldCheck, UsersRound } from "lucide-react";
import { AppShell } from "@/components/shell/app-shell";
import { NavLink } from "@/components/shell/nav-link";
import { Await } from "@/components/ui/await";
import { Flow } from "@/components/ui/flow";
import { ADMIN_SECTIONS } from "@/lib/admin";
import { getCurrentUser } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import type { Icon } from "@/components/ui/mark";
import { BrickIcon } from "@/components/brick/brick-icon";

export default function AdminLayout({ children }: LayoutProps<"/[lang]/admin">) {
  return (
    <AppShell>
      <Await fallback={<div className="mb-5 h-10" />}><AdminNav /></Await>
      <main id="main">{children}</main>
    </AppShell>
  );
}

const ICONS: Record<(typeof ADMIN_SECTIONS)[number]["key"], Icon> = { overview: ChartColumn, reports: Flag, users: UsersRound, bricks: BrickIcon, titles: Award, boards: LayoutGrid, announcements: Megaphone, community: ShieldCheck, broadcast: Radio, mail: MailCheck };

/** 只列出这个人能用的几项。放不下时横着滑，选中的那项会自己滑进来。 */
async function AdminNav() {
  const [t, user] = await Promise.all([getDictionary(), getCurrentUser()]);
  const sections = ADMIN_SECTIONS.filter(({ permission }) => can(user, permission));
  if (sections.length < 2) return null;
  return (
    <nav aria-label={t.admin.heading} className="no-scrollbar -mx-3 mb-5 overflow-x-auto px-3">
      <Flow id="admin" className="flex w-max gap-1">
      {sections.map(({ key, href }) => {
        const Icon = ICONS[key];
        return (
        <NavLink key={key} href={href} within={key === "overview" ? undefined : `${href}/`} className="group flex h-10 shrink-0 items-center gap-1.5 rounded-drop px-3 font-semibold whitespace-nowrap text-muted transition-colors hover:bg-surface/70 hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink"><Icon className="size-[18px] shrink-0 group-aria-[current=page]:text-award" aria-hidden />{t.admin[key]}</NavLink>
        );
      })}
      </Flow>
    </nav>
  );
}
