import { Award, ChartColumn, Flag, Globe, History, IdCard, ImagePlay, KeyRound, LayoutGrid, MailCheck, Megaphone, MessagesSquare, Radio, ShieldCheck, Trash2, UsersRound, Sparkles } from "lucide-react";
import { AppShell } from "@/components/shell/app-shell";
import { NavLink } from "@/components/shell/nav-link";
import { Await } from "@/components/ui/await";
import { Flow } from "@/components/ui/flow";
import { AllPages } from "@/components/admin/all-pages";
import { ADMIN_GROUPS, ADMIN_SECTIONS } from "@/lib/admin";
import { getCurrentUser } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { Icon } from "@/components/ui/mark";
import { BrickIcon } from "@/components/brick/brick-icon";
import { ConnectIcon } from "@/components/connect/pictures";

export default function AdminLayout({ children }: LayoutProps<"/[lang]/admin">) {
  return (
    <AppShell>
      <div className="lg:grid lg:grid-cols-[10.5rem_minmax(0,1fr)] lg:gap-7">
        <Await fallback={<div className="mb-5 h-10" />}><AdminNav /></Await>
        <main id="main" className="min-w-0 lg:col-start-2">{children}</main>
      </div>
    </AppShell>
  );
}

const ICONS: Record<(typeof ADMIN_SECTIONS)[number]["key"], Icon> = { overview: ChartColumn, reports: Flag, users: UsersRound, roles: IdCard, replies: MessagesSquare, deleted: Trash2, log: History, bricks: BrickIcon, titles: Award, site: Globe, uploads: ImagePlay, boards: LayoutGrid, announcements: Megaphone, community: ShieldCheck, broadcast: Radio, mail: MailCheck, google: KeyRound, connect: ConnectIcon, ai: Sparkles };

/** 只列出这个人能用的几项，按用途分组。电脑上在左边，一直看得见；窄屏上是一行，横着滑，选中的那项会自己滑进来。 */
async function AdminNav() {
  const [t, user] = await Promise.all([getDictionary(), getCurrentUser()]);
  const sections = ADMIN_SECTIONS.filter(({ permission }) => can(user, permission));
  if (sections.length < 2) return null;
  const groups = ADMIN_GROUPS.map((group) => ({ group, items: sections.filter((section) => section.group === group) })).filter(({ items }) => items.length);
  const link = ({ key, href }: (typeof sections)[number], className: string) => {
    const Icon = ICONS[key];
    return (
      <NavLink key={key} href={href} within={key === "overview" ? undefined : `${href}/`} className={cn("group flex h-10 items-center gap-2 rounded-drop px-3 font-semibold whitespace-nowrap text-muted transition-colors hover:bg-surface/70 hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink", className)}><Icon className="size-[18px] shrink-0 group-aria-[current=page]:text-award" aria-hidden />{t.admin[key]}</NavLink>
    );
  };
  const grouped = (row: string, list?: string) => groups.map(({ group, items }) => (
    <div key={group} role="group" aria-label={t.admin.group[group]}>
      {groups.length > 1 && <p aria-hidden className="px-3 pb-1 text-[13px] text-muted">{t.admin.group[group]}</p>}
      <div className={list}>{items.map((item) => link(item, row))}</div>
    </div>
  ));
  return (
    <>
      <nav aria-label={t.admin.heading} className="no-scrollbar column -mt-2.5 -ml-3 max-lg:hidden lg:sticky lg:top-20 lg:max-h-[calc(100dvh-5.5rem)] lg:self-start lg:overflow-y-auto">
        <Flow id="admin" className="flex flex-col gap-4">{grouped("w-full")}</Flow>
      </nav>
      <div className="mb-5 flex items-center gap-1 lg:hidden">
        <AllPages><div className="space-y-4">{grouped("px-2.5 hover:bg-raised aria-[current=page]:bg-raised", "grid grid-cols-2 gap-x-1")}</div></AllPages>
        <nav aria-label={t.admin.heading} className="no-scrollbar min-w-0 flex-1 overflow-x-auto max-md:-mr-3 max-md:pr-3">
          <Flow id="admin-row" className="flex w-max gap-1">{sections.map((item) => link(item, "shrink-0"))}</Flow>
        </nav>
      </div>
    </>
  );
}
