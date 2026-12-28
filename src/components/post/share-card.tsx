"use client";

import { ImageDown } from "lucide-react";
import { createContext, createElement, use, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";
import { useDictionary } from "@/lib/i18n/client";
import { latePart } from "@/lib/late-part";
import type { CardContent } from "@/lib/share-card";
import type { CardMakerProps } from "./share-card-maker";

/** 画图和二维码的部分不小，点了“做成图片”才下载。 */
const { load: loadCardMaker, usePart } = latePart<CardMakerProps>(() => import("./share-card-maker"));
export { loadCardMaker };

export type CardThread = { title: string; board: { id: number; name: string } | null };
const ThreadContext = createContext<CardThread>({ title: "", board: null });

/** 这一页的帖子标题和板块，每一层做图片时都要写上。 */
export function CardThreadProvider({ title, board, children }: CardThread & { children: ReactNode }) {
  return <ThreadContext value={{ title, board }}>{children}</ThreadContext>;
}

type Props = { content: CardContent; open: boolean; onOpenChange: (open: boolean) => void };

/** 把一条内容做成一张图片，发到别处去。 */
export function ShareCardDialog({ content, open, onOpenChange }: Props) {
  const t = useDictionary();
  return <Modal open={open} onOpenChange={onOpenChange} title={t.card.title} icon={ImageDown} tone={6} className="max-w-md"><Ready content={content} /></Modal>;
}

function Ready({ content }: { content: CardContent }) {
  const thread = use(ThreadContext);
  const Maker = usePart();
  return Maker ? createElement(Maker, { content, ...thread }) : <CardWaiting />;
}

export function CardWaiting() {
  const t = useDictionary();
  return <div role="status" className="loading grid h-[min(52dvh,30rem)] place-items-center rounded-pond bg-raised text-sm text-muted">{t.card.drawing}</div>;
}
