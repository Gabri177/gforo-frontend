import { Gauge, ImagePlay, Shrink } from "lucide-react";
import type { Metadata } from "next";
import { SortTabs } from "@/components/post/feed";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getUploadSettings } from "@/lib/api/admin";
import { uploadWords } from "@/lib/i18n/features/uploads";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { allowed } from "../guard";
import { Compression } from "./compression";
import { LimitsForm } from "./limits-form";

type Props = PageProps<"/[lang]/admin/uploads">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: uploadWords[await getLang()].heading, robots: { index: false } };
}

export default async function UploadsPage({ searchParams }: Props) {
  const w = uploadWords[await getLang()];
  return (
    <>
      <PageTitle icon={ImagePlay} tone={3} intro={w.intro}>{w.heading}</PageTitle>
      <Await fallback={<div className="panel h-[36rem] loading" />}><Uploads searchParams={searchParams} /></Await>
    </>
  );
}

async function Uploads({ searchParams }: Pick<Props, "searchParams">) {
  const [{ tab, title }, t, lang, user] = await Promise.all([searchParams, getDictionary(), getLang(), allowed("system:upload:any", "/admin/uploads")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const w = uploadWords[lang];
  const settings = await getUploadSettings();
  const compress = tab === "compress";
  return (
    <>
      <div className="mb-3">
        <SortTabs items={[{ href: "/admin/uploads", label: w.tabs.limits, icon: Gauge, active: !compress }, { href: "/admin/uploads?tab=compress", label: w.tabs.compress, icon: Shrink, active: compress }]} />
      </div>
      {compress ? <Compression settings={settings} /> : <LimitsForm settings={settings} focus={Number([title].flat()[0]) || undefined} />}
    </>
  );
}
