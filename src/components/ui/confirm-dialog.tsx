"use client";

import { Trash2 } from "lucide-react";
import { AlertDialog } from "radix-ui";
import { useDictionary } from "@/lib/i18n/client";
import { Button } from "./button";
import { Mark, type Icon } from "./mark";
import { focusCard } from "./modal";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; body: string; action: string; /** “取消”按钮上的字 */ dismiss?: string; pending: boolean; /** 不是删除之类的操作时，用黄色按钮 */ tone?: "danger" | "signal"; /** 不填就是删除 */ icon?: Icon; onConfirm: () => void };

export function ConfirmDialog({ open, onOpenChange, title, body, action, dismiss, pending, tone = "danger", icon = Trash2, onConfirm }: Props) {
  const t = useDictionary();
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="veil fixed inset-0 z-50" />
        <AlertDialog.Content onOpenAutoFocus={focusCard} className="panel sheet [--radix-popper-transform-origin:50%_50%] fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6 shadow-2xl outline-none">
          <AlertDialog.Title className="flex items-center gap-2.5 text-xl leading-snug font-extrabold"><Mark icon={icon} tone={tone === "danger" ? 8 : undefined} /><span className="min-w-0 wrap-anywhere">{title}</span></AlertDialog.Title>
          <AlertDialog.Description className="mt-3 text-muted wrap-anywhere whitespace-pre-line">{body}</AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild><Button>{dismiss ?? t.editor.cancel}</Button></AlertDialog.Cancel>
            <Button variant={tone} pending={pending} onClick={onConfirm}>{action}</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
