import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Conversation } from "@/components/chat/conversation";
import { ChatFrame } from "@/components/chat/frame";
import { Await } from "@/components/ui/await";
import { getChats, getMessages } from "@/lib/api/chat";
import { getBlockedIds, getCurrentUser, getProfile } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import { getDictionary } from "@/lib/i18n/server";

type Props = PageProps<"/[lang]/messages/[id]">;

const validId = (id: string) => /^[1-9]\d{0,15}$/.test(id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const t = await getDictionary();
  const profile = validId(id) && (await getCurrentUser()) ? await getProfile(Number(id)) : null;
  return { title: profile ? displayName(profile, "") : t.nav.messages, robots: { index: false } };
}

export default function ConversationPage(props: Props) {
  return <Await fallback={<div className="panel h-96 loading" />}><ConversationView {...props} /></Await>;
}

/** 网址里是对方的用户编号，没聊过的人也能直接打开，发出第一句话时才真的建立聊天。 */
async function ConversationView({ params }: Props) {
  const { id } = await params;
  if (!validId(id)) notFound();
  const person = Number(id);
  const me = await getCurrentUser();
  if (!me) redirect(`/login?next=${encodeURIComponent(`/messages/${id}`)}`);
  if (me.id === person) redirect("/messages");

  const [t, chats, profile, blocked] = await Promise.all([getDictionary(), getChats(), getProfile(person), getBlockedIds()]);
  const chat = chats.find((item) => item.otherUserId === person)?.sessionId ?? null;
  if (!profile && chat === null) notFound();
  const initial = chat === null ? { chat, messages: [], more: false } : await getMessages(person, { chat });
  return (
    <ChatFrame person={person}>
      <Conversation key={person} me={me.id} person={{ id: person, name: displayName(profile, t.thread.deletedUser), avatar: profile?.headerUrl ?? null, gone: !profile }} blocked={blocked.has(person)} initial={initial} />
    </ChatFrame>
  );
}
