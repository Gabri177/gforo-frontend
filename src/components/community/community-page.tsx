import { ScrollText, ShieldCheck } from "lucide-react";
import { Markdown } from "@/components/post/markdown";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getNoticeText } from "@/lib/api/community";
import type { Notice } from "@/lib/community";
import { getDictionary, getLang } from "@/lib/i18n/server";

/** 社区规则和隐私说明的整页，给直接打开网址的人和搜索引擎。在网站里点，是就地弹出来的，见 community-here。 */
export async function CommunityPage({ name }: { name: Notice }) {
  const t = await getDictionary();
  return (
    <Columns>
      <PageTitle icon={name === "rules" ? ScrollText : ShieldCheck} tone={name === "rules" ? 5 : 7}>{t.nav[name]}</PageTitle>
      <Await fallback={<div className="panel loading h-96" />}><Text name={name} /></Await>
    </Columns>
  );
}

async function Text({ name }: { name: Notice }) {
  return <div className="panel p-5 sm:p-7"><Markdown>{await getNoticeText(name, await getLang())}</Markdown></div>;
}
