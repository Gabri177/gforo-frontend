import { ChevronLeft, Paperclip, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Pagination } from "@/components/post/pagination";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { Await } from "@/components/ui/await";
import { Badge } from "@/components/ui/badge";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { PAGE_SIZE, requestTime } from "@/lib/api/queries";
import { getAllTitles, getTitlePeople } from "@/lib/api/titles";
import { displayName } from "@/lib/api/types";
import { sizeWords, uploadWords } from "@/lib/i18n/features/uploads";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { isLevel } from "@/lib/titles";
import { cn, pageNumber, SEARCH_MAX, timeAgo } from "@/lib/utils";
import { allowed } from "../../guard";
import { GiveButton, PersonSearch, TitleActions } from "../title-forms";

type Props = PageProps<"/[lang]/admin/titles/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).titleAdmin.heading, robots: { index: false } };
}

export default function TitlePage(props: Props) {
  return <Await fallback={<div className="panel h-96 loading" />}><Title {...props} /></Await>;
}

async function Title({ params, searchParams }: Props) {
  const { id } = await params;
  if (!/^[1-9]\d{0,15}$/.test(id)) notFound();
  const [search, t, lang, now, user] = await Promise.all([searchParams, getDictionary(), getLang(), requestTime(), allowed("title:list:any", `/admin/titles/${id}`)]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const page = pageNumber(search.page);
  const titles = await getAllTitles();
  const title = titles.find((item) => item.id === Number(id)) ?? notFound();
  const level = isLevel(title);
  const canGive = !level && can(user, "title:grant:any");
  const query = canGive ? ([search.q].flat()[0] ?? "").trim().slice(0, SEARCH_MAX) : "";
  const { people, totalRows } = await getTitlePeople(title.id, page, query);
  const base = `/admin/titles/${title.id}`;
  const href = (n: number) => {
    const next = new URLSearchParams({ ...(query && { q: query }), ...(n > 1 && { page: String(n) }) });
    return next.size ? `${base}?${next}` : base;
  };
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  if (page > last) redirect(href(last));
  const from = level ? (title.conditionValue ? t.titleAdmin.auto(title.conditionValue.toLocaleString("en-US")) : t.titleAdmin.atStart) : null;
  return (
    <>
      <Link href={level ? "/admin/titles?tab=levels" : "/admin/titles"} className="mb-2 inline-flex h-9 items-center gap-1 rounded-drop pr-3 text-sm font-semibold text-muted hover:text-ink"><ChevronLeft className="size-4" aria-hidden />{t.titleAdmin.all}</Link>
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <div className="flex min-w-0 items-start gap-4 max-sm:gap-3">
          <Badge key={`${title.iconUrl}${title.effect}`} art={title} level={level} lively className="size-18 max-sm:size-14" />
          <PageTitle intro={[title.description, from].filter(Boolean).join(" · ") || undefined}>{title.name}</PageTitle>
        </div>
        <TitleActions key={title.id} title={title} canEdit={can(user, "title:update:any")} canDelete={can(user, "title:delete:any") && title.buildin !== 1} />
      </div>
      <p className="panel mb-4 flex items-center gap-3 px-4 py-3 text-[15px] sm:px-5">
        <Paperclip className="size-4.5 shrink-0 text-muted" aria-hidden />
        <span className="min-w-0 flex-1 leading-snug wrap-anywhere tabular-nums"><span className="mr-2 font-semibold">{uploadWords[lang].can}</span><span className="text-muted">{sizeWords(title, lang) || uploadWords[lang].carriesNothing}</span></span>
        {can(user, "system:upload:any") && <Link href={`/admin/uploads?title=${title.id}`} className="shrink-0 font-semibold text-link hover:underline">{uploadWords[lang].edit}</Link>}
      </p>
      {canGive && <PersonSearch key={query} action={base} query={query} />}
      <div className={cn("flex flex-wrap items-baseline justify-between gap-x-4 px-1 text-sm", query || people.length ? "my-3" : "mb-3 *:sr-only")}>
        <p role="status" className="text-muted">{query ? (people.length ? t.titleAdmin.found(totalRows) : t.admin.noUser(query)) : t.titleAdmin.people(totalRows)}</p>
        {query && <Link href={base} className="font-semibold text-link hover:underline">{t.titleAdmin.everyone}</Link>}
      </div>
      {people.length > 0 ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
          {people.map((person) => {
            const name = displayName(person, t);
            return (
              <li key={person.id} className="panel flex items-center gap-3.5 p-4">
                <Avatar src={person.headerUrl} name={name} className="size-11" />
                <div className="min-w-0 flex-1 leading-snug">
                  <p className="flex min-w-0"><AuthorLink user={person} name={name} className="font-semibold" /></p>
                  <p className="truncate text-sm text-muted">{[`@${person.username}`, person.owned && person.gainTime && t.titleAdmin.got(timeAgo(person.gainTime, lang, now)), person.wearing && t.titleAdmin.wearing].filter(Boolean).join(" · ")}</p>
                </div>
                {canGive && <GiveButton userId={person.id} titleId={title.id} name={name} owned={person.owned} />}
              </li>
            );
          })}
        </ul>
      ) : !query && <Empty pet="waiting" icon={UsersRound} tone={3}>{canGive ? t.titleAdmin.nobodyYet : t.titleAdmin.nobody}</Empty>}
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}
