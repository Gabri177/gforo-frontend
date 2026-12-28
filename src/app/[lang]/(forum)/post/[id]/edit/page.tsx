import { MicOff, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostForm } from "@/components/post/post-form";
import { Await } from "@/components/ui/await";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getCurrentUser, getThread, requestTime, toLogin } from "@/lib/api/queries";
import { ownerId } from "@/lib/api/types";
import { muteDetail } from "@/lib/i18n/dictionaries";
import { getDictionary } from "@/lib/i18n/server";
import { ownership } from "@/lib/permissions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).editor.editHeading, robots: { index: false } };
}

export default async function EditPostPage({ params }: PageProps<"/[lang]/post/[id]/edit">) {
  const t = await getDictionary();
  return (
    <main id="main" className="mx-auto w-full max-w-3xl">
      <PageTitle icon={PencilLine}>{t.editor.editHeading}</PageTitle>
      <Await fallback={<div className="panel h-[34rem] loading" />}>
        <EditPost params={params} />
      </Await>
    </main>
  );
}

async function EditPost({ params }: Pick<PageProps<"/[lang]/post/[id]/edit">, "params">) {
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) notFound();
  const [user, thread, t] = await Promise.all([getCurrentUser(), getThread(Number(id), 1, true), getDictionary()]);
  if (!thread) notFound();
  if (!user) return toLogin(`/post/${id}/edit`);
  const post = thread.originalPost;
  if (user.mute) return <Empty pet="asleep" icon={MicOff} tone={8} title={t.notifications.muted}><span className="whitespace-pre-line">{muteDetail(t, user.mute, await requestTime())}</span></Empty>;
  if (!ownership(user, "post", ownerId(post.author, user), post.boardId).canEdit) return <p className="panel p-6">{t.editor.notYours}</p>;
  return <PostForm userId={user.id} post={{ id: post.id, boardId: post.boardId, title: post.title ?? "", content: post.content }} />;
}
