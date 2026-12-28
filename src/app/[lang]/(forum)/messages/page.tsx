import { MessagesSquare } from "lucide-react";
import type { Metadata } from "next";
import { ChatFrame } from "@/components/chat/frame";
import { Await } from "@/components/ui/await";
import { Empty } from "@/components/ui/empty";
import { getDictionary } from "@/lib/i18n/server";
import { SEARCH_MAX } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.messages, robots: { index: false } };
}

export default function MessagesPage(props: PageProps<"/[lang]/messages">) {
  return <Await fallback={<div className="panel h-96 loading" />}><Messages {...props} /></Await>;
}

async function Messages({ searchParams }: PageProps<"/[lang]/messages">) {
  const [query, t] = await Promise.all([searchParams, getDictionary()]);
  return (
    <ChatFrame all={query.all === "1"} keyword={[query.q].flat()[0]?.trim().slice(0, SEARCH_MAX) ?? ""}>
      <Empty pet="waiting" icon={MessagesSquare} tone={4} className="h-full justify-center">{t.chat.pick}</Empty>
    </ChatFrame>
  );
}
