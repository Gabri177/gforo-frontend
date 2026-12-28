"use client";

import { PawPrint } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useBackCloses } from "@/components/use-back-closes";
import { AVATAR_COUNT, avatarNumber, avatarUrl } from "@/lib/avatars";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const NUMBERS = Array.from({ length: AVATAR_COUNT }, (_, index) => index + 1);

/** 选头像。注册时先随机给一个，不想选也可以直接往下填；children 放在按钮旁边。 */
export function AvatarPicker({ src, onChange, children, bare = false }: { src: string; onChange: (number: number) => void; children?: ReactNode; /** 头像已经在别处显示，这里只留按钮 */ bare?: boolean }) {
  const t = useDictionary();
  const [open, setOpen] = useState(false);
  const [first] = useState(src);
  useBackCloses(open, () => setOpen(false));
  const value = avatarNumber(src);
  return (
    <div className="flex items-center gap-4">
      {!bare && <span key={src} className={cn("shrink-0", src !== first && "pop")}><Avatar src={src} name="?" className="size-18" /></span>}
      <div className={cn(bare && "flex flex-1 items-center justify-between gap-3")}>
        <p className={cn("text-sm font-semibold", !bare && "mb-1.5")}>{bare ? t.register.avatarAbove : t.register.avatar}</p>
        <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => setOpen(true)}>{t.register.changeAvatar}</Button>{children}</div>
      </div>
      <Modal open={open} onOpenChange={setOpen} title={t.register.changeAvatar} icon={PawPrint} tone={2}>
        <ul className="grid grid-cols-5 gap-1.5 sm:grid-cols-7">
          {NUMBERS.map((number) => (
            <li key={number}>
              <button type="button" aria-label={t.register.avatarNumber(number)} aria-pressed={number === value} data-shape={String(number).length % 4}
                onClick={() => { onChange(number); setOpen(false); }}
                className="pebble block w-full bg-transparent p-1 transition-[background-color,clip-path] duration-300 hover:bg-raised aria-pressed:bg-signal">
                <Avatar src={avatarUrl(number)} name={String(number)} className="aspect-square size-full" />
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
