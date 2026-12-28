import type { Metadata } from "next";
import { AskCard, EnterPage, Gone, Problem } from "@/components/connect/approve";
import { Await } from "@/components/ui/await";
import { getAsk } from "@/lib/api/connect";
import { getCurrentUser, requestTime } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import { connectWords } from "@/lib/i18n/features/connect";
import { getDictionary, getLang } from "@/lib/i18n/server";

type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: connectWords[await getLang()].ask.title, robots: { index: false } };
}

/** 有人想连上来，本人在这里点头。终端和 agent 打开的都是这一页；谁都不能把它嵌进自己的网页里，见 next.config.ts。 */
export default function OkPage({ searchParams }: { searchParams: Search }) {
  return (
    <main id="main" className="mx-auto w-full max-w-xl">
      <Await fallback={<div className="panel h-[34rem] loading" />}><Ask searchParams={searchParams} /></Await>
    </main>
  );
}

async function Ask({ searchParams }: { searchParams: Search }) {
  const { ask, code, problem } = await searchParams;
  if (typeof problem === "string") return <Problem kind={["client", "address", "request", "busy"].includes(problem) ? problem : "request"} />;
  const id = typeof ask === "string" ? ask : typeof code === "string" ? code : null;
  if (!id) return <EnterPage />;
  const [t, user, found, now] = await Promise.all([getDictionary(), getCurrentUser(), getAsk(id), requestTime()]);
  if (!found) return <Gone key={id} typed={typeof code === "string"} />;
  return <AskCard key={id} id={id} ask={found} me={user && { name: displayName(user, t), avatar: user.headerUrl ?? null }} now={now} />;
}
