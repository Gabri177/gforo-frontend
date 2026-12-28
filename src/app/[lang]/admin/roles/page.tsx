import { ChevronRight, IdCard, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { PageTitle } from "@/components/ui/page-title";
import { ABILITIES, abilitiesIn } from "@/lib/abilities";
import { roleName, roleNote } from "@/lib/admin";
import { getRoles } from "@/lib/api/admin";
import { getDictionary } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { allowed } from "../guard";
import { ABILITY_ICONS, rankTone } from "./ability-icons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).roles.heading, robots: { index: false } };
}

export default async function RolesPage() {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={IdCard} tone={5} intro={t.roles.intro}>{t.roles.heading}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Roles /></Await>
    </>
  );
}

const SHOWN = 6;

async function Roles() {
  const [t, user] = await Promise.all([getDictionary(), allowed("permission:role-detail:any", "/admin/roles")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const { roles } = await getRoles();
  // 自带的在前，权力从小到大；自己建的在后
  const sorted = roles.toSorted((a, b) => (b.buildin ?? 0) - (a.buildin ?? 0) || b.level - a.level || a.id - b.id);
  return (
    <>
      {can(user, "permission:add-role-permission:any") && <div className="mb-3 flex justify-end"><Link href="/admin/roles/new" className={buttonStyles({ variant: "signal" })}><Plus className="size-4" strokeWidth={3} aria-hidden />{t.roles.add}</Link></div>}
      <ul className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))] lg:gap-4">
        {sorted.map((role) => {
          const able = new Set(abilitiesIn(role.permissions.map(({ code }) => code)));
          // 整个论坛都能管的，就不再写“只在管的板块里”那一项
          const wider = { featureHere: "featureAny", removeHere: "removeAny" } as const;
          const special = ABILITIES.filter(({ key, group }) => able.has(key) && group !== "daily" && !(key in wider && able.has(wider[key as keyof typeof wider])));
          const listed = special.length ? special : ABILITIES.filter(({ key }) => able.has(key));
          return (
            <li key={role.id} className="panel relative p-5 transition-shadow hover:shadow-lift">
              <div className="flex items-start gap-3.5">
                <Mark icon={IdCard} tone={rankTone(role.level)} className="size-12" />
                <div className="min-w-0 flex-1 leading-snug">
                  <h2 className="flex flex-wrap items-center gap-x-2 font-semibold">
                    <Link href={`/admin/roles/${role.id}`} className="cover text-lg wrap-anywhere after:absolute after:inset-0 after:rounded-panel">{roleName(t, role.name)}</Link>
                    {role.buildin === 1 && <span className="rounded-drop bg-raised px-2 text-xs leading-5 font-semibold text-muted">{t.roles.builtIn}</span>}
                  </h2>
                  <p className="text-sm text-muted wrap-anywhere">{[roleNote(t, role), t.admin.people(role.people)].filter(Boolean).join(" · ")}</p>
                </div>
                <ChevronRight className="mt-3.5 size-4 shrink-0 text-muted" aria-hidden />
              </div>
              <ul className="mt-3.5 flex flex-wrap gap-1.5 text-[13px]">
                {listed.slice(0, SHOWN).map(({ key }) => {
                  const Icon = ABILITY_ICONS[key];
                  return <li key={key} className="flex items-center gap-1.5 rounded-drop bg-raised px-2.5 py-1 font-medium"><Icon className="size-3.5 text-muted" aria-hidden />{t.roles.ability[key][0]}</li>;
                })}
                {listed.length > SHOWN && <li className="px-1.5 py-1 text-muted">{t.roles.more(listed.length - SHOWN)}</li>}
                {!listed.length && <li className="text-muted">{t.roles.onlyLook}</li>}
              </ul>
            </li>
          );
        })}
      </ul>
    </>
  );
}
