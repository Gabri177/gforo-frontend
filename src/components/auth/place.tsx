"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, use, type ComponentProps, type MouseEvent } from "react";
import { toast } from "sonner";
import { useDictionary } from "@/lib/i18n/client";
import { forgetLikes } from "@/lib/likes";
import { withNext } from "@/lib/utils";

export type AuthView = "login" | "register" | "forgot-password";

/** 表单在哪里：在原地打开的卡片里时有值，在单独的登录页里是 null。 */
export type Place = {
  title: string; note: string;
  /** 水面上的小动物，注册时就是新头像 */
  avatar: number; setAvatar: (avatar: number) => void;
  /** 已经登录，正在去想去的那一页 */
  leaving: boolean;
  go: (view: AuthView) => void;
  entered: () => void;
  /** 能不能用谷歌登录 */
  google: boolean;
  /** 要离开这一页去谷歌：记下回来后接着做什么，返回该回到哪一页 */
  away: () => string;
};

export const PlaceContext = createContext<Place | null>(null);
export const usePlace = () => use(PlaceContext);

/** 登录、注册、找回密码之间的链接。在卡片里只换卡片里的内容，不换页。 */
export function AuthLink({ to, next, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { to: AuthView; next: string }) {
  const place = usePlace();
  const stay = (event: MouseEvent) => {
    if (!place || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    place.go(to);
  };
  return <Link href={withNext(`/${to}`, next)} prefetch={place ? false : undefined} onClick={stay} {...props} />;
}

/** 登录成功以后：在卡片里就收起卡片，在登录页就回到原来那一页。 */
export function useEntered(next: string) {
  const place = usePlace();
  const router = useRouter();
  const t = useDictionary();
  return () => {
    forgetLikes();
    toast.success(t.login.signedIn);
    if (place) place.entered();
    else router.replace(next);
  };
}
