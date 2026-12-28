import { MicOff, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { PostForm } from "@/components/post/post-form";
import { Await } from "@/components/ui/await";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getBoards, getCurrentUser, requestTime, toLogin } from "@/lib/api/queries";
import { isClosed, parseVisited, VISITED_COOKIE } from "@/lib/boards";
import { muteDetail } from "@/lib/i18n/dictionaries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { isTopic } from "@/lib/topics";

const QUICK_BOARDS = 6;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).editor.newHeading, robots: { index: false } };
}

export default async function NewPostPage({ searchParams }: PageProps<"/[lang]/new">) {
  const t = await getDictionary();
  return (
    <main id="main" className="mx-auto w-full max-w-3xl">
      <PageTitle icon={PencilLine}>{t.editor.newHeading}</PageTitle>
      <Await fallback={<div className="panel h-[34rem] loading" />}>
        <NewPost searchParams={searchParams} />
      </Await>
    </main>
  );
}

async function NewPost({ searchParams }: Pick<PageProps<"/[lang]/new">, "searchParams">) {
  const [{ board, topic: wanted, capsule }, user, t] = await Promise.all([searchParams, getCurrentUser(), getDictionary()]);
  const boardId = Number(board);
  // 从话题页点进来的，正文开头先写好
  const name = [wanted].flat()[0]?.trim() ?? "";
  const topic = isTopic(name) ? name : undefined;
  const query = new URLSearchParams({ ...(boardId && { board: String(boardId) }), ...(topic && { topic }), ...(capsule && { capsule: "1" }) }).toString();
  if (!user) return toLogin(query ? `/new?${query}` : "/new");
  if (!can(user, "post:publish")) return <p className="panel p-6">{t.editor.noPublish}</p>;
  if (user.mute) return <Empty pet="asleep" icon={MicOff} tone={8} title={t.notifications.muted}><span className="whitespace-pre-line">{muteDetail(t, user.mute, await requestTime())}</span></Empty>;
  const [all, lang, store] = await Promise.all([getBoards(), getLang(), cookies()]);
  // 从哪个板块点进来的、最近去过的、最热闹的，依次直接列出来，多数人点一下就行
  const now = await requestTime();
  const boards = all.filter((item) => !isClosed(item, now)).map(({ id, name, anonymous }) => ({ id, name, anonymous: anonymous === true }));
  const likely = [boardId, ...parseVisited(store.get(VISITED_COOKIE)?.value)].flatMap((id) => boards.find((item) => item.id === id) ?? []);
  const quick = [...new Set([...likely, ...boards])].slice(0, QUICK_BOARDS);
  // 其余的按名字排（中文按拼音），好找
  const others = boards.filter((item) => !quick.includes(item)).sort((a, b) => a.name.localeCompare(b.name, lang));
  return <PostForm userId={user.id} quick={quick} others={others} topic={topic} capsule={!!capsule} defaultBoardId={boards.some((item) => item.id === boardId) ? boardId : undefined} />;
}
