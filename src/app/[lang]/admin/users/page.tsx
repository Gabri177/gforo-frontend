import { UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Pagination } from "@/components/post/pagination";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { USER_STATUS } from "@/lib/admin";
import { getUsers } from "@/lib/api/admin";
import { getBoards, PAGE_SIZE, requestTime } from "@/lib/api/queries";
import { getAllTitles } from "@/lib/api/titles";
import { displayName } from "@/lib/api/types";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { isLevel } from "@/lib/titles";
import { cn, pageNumber, SEARCH_MAX, timeAgo } from "@/lib/utils";
import { allowed } from "../guard";
import { UserActions, UserSearch } from "./user-actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.users, robots: { index: false } };
}

export default async function UsersPage({ searchParams }: PageProps<"/[lang]/admin/users">) {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={UsersRound} tone={3}>{t.admin.users}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Users searchParams={searchParams} /></Await>
    </>
  );
}

async function Users({ searchParams }: Pick<PageProps<"/[lang]/admin/users">, "searchParams">) {
  const [params, t, lang, now, user] = await Promise.all([searchParams, getDictionary(), getLang(), requestTime(), allowed("user:info:any", "/admin/users")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const query = ([params.q].flat()[0] ?? "").trim().slice(0, SEARCH_MAX);
  const page = pageNumber(params.page);
  const canGive = can(user, "title:grant:any") && can(user, "title:list:any") && can(user, "title:user-info:any");
  const [{ userInfoList: users, totalRows }, boards, titles] = await Promise.all([getUsers(page, query), getBoards(), canGive ? getAllTitles() : []]);
  const awards = titles.filter((title) => !isLevel(title)).map(({ id, name, iconUrl, effect }) => ({ id, name, iconUrl, effect }));
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number) => {
    const next = new URLSearchParams({ ...(query && { q: query }), ...(n > 1 && { page: String(n) }) });
    return next.size ? `/admin/users?${next}` : "/admin/users";
  };
  if (page > last) redirect(href(last));
  const rights = {
    role: can(user, "permission:update-user-role:any"), bricks: can(user, "brick:grant:any"), titles: canGive,
    disable: can(user, "user:disable:any"), signOut: can(user, "user:logout:any"),
    // 只有站长能任命管理员
    appointAdmin: can(user, "carousel:update:any"),
  };
  return (
    <>
      <UserSearch key={query} query={query} />
      <p role="status" className="my-3 px-1 text-sm text-muted">{users.length ? t.admin.people(totalRows) : t.admin.noUser(query)}</p>
      {users.length > 0 && (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
          {users.map((person) => {
            const roles = person.accessControl?.roles ?? [];
            const name = displayName(person, t.thread.deletedUser);
            const special = roles.filter((role) => role !== "ROLE_USER");
            return (
              <li key={person.id} className={cn("panel flex items-center gap-3.5 p-4", person.status !== USER_STATUS.normal && "text-muted")}>
                <Avatar src={person.headerUrl} name={name} className="size-11" />
                <div className="min-w-0 flex-1 leading-snug">
                  <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <AuthorLink user={person} name={name} className="font-semibold" />
                    {special.map((role) => <span key={role} className="tint-signal rounded-drop px-2 text-xs leading-5 font-semibold">{t.admin.role[role] ?? role}</span>)}
                    {person.status !== USER_STATUS.normal && <span className="rounded-drop bg-danger/10 px-2 text-xs leading-5 font-semibold text-danger">{person.status === USER_STATUS.disabled ? t.admin.disabled : t.admin.closed}</span>}
                  </p>
                  <p className="truncate text-sm text-muted">@{person.username} · {person.email}</p>
                  <p className="truncate text-[13px] text-muted tabular-nums">{t.user.joined(timeAgo(person.createTime, lang, now))} · {t.feed.posts(person.postCount ?? 0)} · {t.feed.comments(person.commentCount ?? 0)}</p>
                </div>
                {person.id !== user.id && person.status !== USER_STATUS.closed && !roles.includes("ROLE_SUPER_ADMIN") && (!roles.includes("ROLE_ADMIN") || rights.appointAdmin) && (
                  <UserActions person={{ id: person.id, name, active: person.status === USER_STATUS.normal, roles, boardIds: person.accessControl?.boardIds ?? [] }} rights={rights} boards={boards.map(({ id, name: board }) => ({ id, name: board }))} awards={awards} />
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}
