import { FolderOpen } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Pagination } from "@/components/post/pagination";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getFileLimits, getMyFiles } from "@/lib/api/bricks";
import { getCurrentUser, PAGE_SIZE, requestTime } from "@/lib/api/queries";
import { formatSize } from "@/lib/files";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { pageNumber, timeAgo } from "@/lib/utils";
import { FileManager } from "./file-manager";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).files.heading, robots: { index: false } };
}

export default async function FilesPage({ searchParams }: PageProps<"/[lang]/files">) {
  const t = await getDictionary();
  return (
    <Columns>
      <PageTitle icon={FolderOpen} tone={1} intro={t.files.intro}>{t.files.heading}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Files searchParams={searchParams} /></Await>
    </Columns>
  );
}

async function Files({ searchParams }: Pick<PageProps<"/[lang]/files">, "searchParams">) {
  const [query, user, t, lang, now] = await Promise.all([searchParams, getCurrentUser(), getDictionary(), getLang(), requestTime()]);
  if (!user) redirect("/login?next=/files");
  const page = pageNumber(query.page);
  const [{ files, totalRows, used, quota }, { file: max, next }] = await Promise.all([getMyFiles(page), getFileLimits()]);
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number) => (n > 1 ? `/files?page=${n}` : "/files");
  if (page > last) redirect(href(last));
  return (
    <>
      <FileManager files={files.map((file) => ({ ...file, about: `${formatSize(file.size, lang)} · ${timeAgo(file.createTime, lang, now)}` }))} used={used} quota={quota} max={max} next={next} />
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}
