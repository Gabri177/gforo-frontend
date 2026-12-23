import { ScrollText, ShieldCheck } from "lucide-react";
import { Markdown } from "@/components/post/markdown";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { ApiError } from "@/lib/api/backend";
import { getCommunityPage } from "@/lib/api/queries";
import { BUILT_IN } from "@/lib/community";
import { getDictionary, getLang } from "@/lib/i18n/server";

/** 社区规则和隐私说明，两页长得一样。 */
export async function CommunityPage({ name }: { name: "rules" | "privacy" }) {
  const t = await getDictionary();
  return (
    <Columns>
      <PageTitle icon={name === "rules" ? ScrollText : ShieldCheck} tone={name === "rules" ? 5 : 7}>{t.nav[name]}</PageTitle>
      <Await fallback={<div className="panel loading h-96" />}><Text name={name} /></Await>
    </Columns>
  );
}

async function Text({ name }: { name: "rules" | "privacy" }) {
  const [lang, saved] = await Promise.all([getLang(), getCommunityPage(name).catch((error) => { if (error instanceof ApiError) return null; throw error; })]);
  return <div className="panel p-5 sm:p-7"><Markdown>{saved?.content.trim() || BUILT_IN[name][lang]}</Markdown></div>;
}
