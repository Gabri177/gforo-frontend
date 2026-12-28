import { ChevronLeft, IdCard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { MEMBER_ROLE, roleName, roleNote } from "@/lib/admin";
import { getRoles } from "@/lib/api/admin";
import { getDictionary } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { allowed } from "../../guard";
import { rankTone } from "../ability-icons";
import { RoleEditor } from "../role-editor";

type Props = PageProps<"/[lang]/admin/roles/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).roles.heading, robots: { index: false } };
}

export default function RolePage(props: Props) {
  return <Await fallback={<div className="panel h-96 loading" />}><RolePanel {...props} /></Await>;
}

/** id 是 new 时新建。 */
async function RolePanel({ params }: Props) {
  const { id } = await params;
  const adding = id === "new";
  if (!adding && !/^[1-9]\d{0,15}$/.test(id)) notFound();
  const [t, user] = await Promise.all([getDictionary(), allowed(adding ? "permission:add-role-permission:any" : "permission:role-detail:any", `/admin/roles/${id}`)]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const { roles, grantable } = await getRoles();
  const role = adding ? null : roles.find((item) => item.id === Number(id)) ?? notFound();
  const builtIn = role?.buildin === 1;
  // 自带的身份只有站长能改，后端也这样检查
  const canEdit = adding || (can(user, "permission:update-role-permission:any") && (!builtIn || can(user, "system:login:any")));
  const templates = roles.toSorted((a, b) => (b.buildin ?? 0) - (a.buildin ?? 0) || b.level - a.level).map(({ id: from, name, permissions }) => ({ id: from, label: roleName(t, name), codes: permissions.map(({ code }) => code), base: name === MEMBER_ROLE }));
  return (
    <>
      <Link href="/admin/roles" className="mb-2 inline-flex h-9 items-center gap-1 rounded-drop pr-3 text-sm font-semibold text-muted hover:text-ink"><ChevronLeft className="size-4" aria-hidden />{t.roles.all}</Link>
      <PageTitle icon={IdCard} tone={rankTone(role?.level ?? 3)} intro={role ? [builtIn && roleNote(t, role), t.admin.people(role.people)].filter(Boolean).join(" · ") : t.roles.addIntro}>{role ? roleName(t, role.name) : t.roles.add}</PageTitle>
      <RoleEditor key={id} role={role && { id: role.id, name: role.name, description: role.description ?? "", builtIn, people: role.people, codes: role.permissions.map(({ code }) => code) }}
        grantable={grantable.map(({ id: permission, code }) => ({ id: permission, code }))} templates={templates} canEdit={canEdit} canDelete={!!role && !builtIn && can(user, "permission:delete-role:any")} />
    </>
  );
}
