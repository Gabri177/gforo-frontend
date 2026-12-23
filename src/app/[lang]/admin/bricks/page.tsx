import type { Metadata } from "next";
import Link from "next/link";
import { Await } from "@/components/ui/await";
import { BrickIcon } from "@/components/brick/brick-icon";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getBrickGrants, getProposals } from "@/lib/api/bricks";
import { requestTime } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { cn, timeAgo } from "@/lib/utils";
import { allowed } from "../guard";
import { GoalForm } from "./goal-form";
import { GrantForm } from "./grant-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.bricks, robots: { index: false } };
}

export default async function BrickAdminPage() {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={BrickIcon} intro={t.admin.bricksIntro}>{t.admin.bricks}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><BrickPanel /></Await>
    </>
  );
}

async function BrickPanel() {
  const [t, lang, now, user] = await Promise.all([getDictionary(), getLang(), requestTime(), allowed("brick:grant:any", "/admin/bricks")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const [grants, { goal }] = await Promise.all([getBrickGrants(), getProposals(true, 1, 1)]);
  return (
    <div className="space-y-4">
      <section className="panel p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4"><h2 className="text-lg font-bold">{t.admin.toEveryone}</h2><Link href="/admin/users" className="text-sm font-semibold text-link hover:underline">{t.admin.toOne}</Link></div>
        <GrantForm />
      </section>
      <section className="panel p-5 sm:p-6"><GoalForm key={goal} goal={goal} /></section>
      <section>
        <h2 className="mb-2 px-1 text-lg font-bold">{t.admin.recent}</h2>
        {grants.length ? (
          <ul className="panel p-2">
            {grants.map(({ id, people, amount, note, createTime, operator, user: to }) => (
              <li key={id} className="flex items-center gap-4 px-3 py-2.5">
                <div className="min-w-0 flex-1 leading-snug">
                  <p className="truncate font-medium">{to ? displayName(to, t.thread.deletedUser) : t.admin.everyone(people)}</p>
                  <p className="text-sm text-muted wrap-anywhere">{note}</p>
                  <p className="truncate text-[13px] text-muted">{operator && `${displayName(operator, t.thread.deletedUser)} · `}{timeAgo(createTime, lang, now)}</p>
                </div>
                <p className={cn("shrink-0 font-bold tabular-nums", amount > 0 && "text-ok")}>{amount > 0 ? `+${amount}` : `−${-amount}`}</p>
              </li>
            ))}
          </ul>
        ) : <Empty pet="builder" icon={BrickIcon}>{t.admin.noGrants}</Empty>}
      </section>
    </div>
  );
}
