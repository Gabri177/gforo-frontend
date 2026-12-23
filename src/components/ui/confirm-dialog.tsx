"use client";

import { AlertDialog } from "radix-ui";
import { useDictionary } from "@/lib/i18n/client";
import { Button } from "./button";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; body: string; action: string; /** “取消”按钮上的字 */ dismiss?: string; pending: boolean; /** 不是删除之类的操作时，用黄色按钮 */ tone?: "danger" | "signal"; onConfirm: () => void };

export function ConfirmDialog({ open, onOpenChange, title, body, action, dismiss, pending, tone = "danger", onConfirm }: Props) {
  const t = useDictionary();
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="veil fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <AlertDialog.Content className="panel sheet [--radix-popper-transform-origin:50%_50%] fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6 shadow-2xl">
          <AlertDialog.Title className="text-xl font-extrabold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-muted wrap-anywhere whitespace-pre-line">{body}</AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild><Button>{dismiss ?? t.editor.cancel}</Button></AlertDialog.Cancel>
            <Button variant={tone} pending={pending} onClick={onConfirm}>{action}</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
