"use client";

import { X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { createContext, createElement, use, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from "react";
import { toast } from "sonner";
import { useUnread } from "@/components/shell/unread";
import { keepOpenForToast } from "@/components/ui/modal";
import { useBackCloses } from "@/components/use-back-closes";
import { avatarUrl, randomAvatar } from "@/lib/avatars";
import { useGoing } from "@/lib/going";
import { GREETING_COOKIE } from "@/lib/google";
import { useDictionary } from "@/lib/i18n/client";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { keepDetail, rememberIntent } from "@/lib/intent";
import { latePart } from "@/lib/late-part";
import { calm, play } from "@/lib/motion";
import { growFrom, middle, type Source } from "@/lib/source";
import type { AuthCardProps } from "./auth-card";
import { PlaceContext, type AuthView, type Place } from "./place";

type AskKind = keyof Dictionary["ask"];

/** 没登录时打不开的页面。 */
const NEEDS_LOGIN: [RegExp, AskKind][] = [
  [/^\/new$/, "post"],
  [/^\/user\/\d+$/, "profile"],
  [/^\/(bricks|titles|files|favorites|messages(\/\d+)?|notifications|settings)$/, "page"],
];

type Ask = {
  kind: AskKind;
  /** 登录后要去的页面；没有就留在这一页 */
  href?: string;
  /** 登录后接着做的事，见 lib/intent.ts */
  intent?: string;
  /** 接着做时要用到的细节，见 lib/intent */
  detail?: string;
  /** 登录过期时没做成的那件事，登录后再来一次 */
  retry?: () => void;
};

const { load: loadCard, usePart: useCard } = latePart<AuthCardProps>(() => import("./auth-card"));

const GuestContext = createContext<(guest: boolean) => void>(() => {});
const GoogleContext = createContext<(google: boolean) => void>(() => {});
const LoginContext = createContext<((ask: Ask) => void) | null>(null);
/** 在原地打开登录。外框里的页面都有，单独的登录页里是 null。 */
export const useLogin = () => use(LoginContext);

/** 服务端发现没登录时放一个，告诉下面的 LoginHere。 */
export function GuestMark() {
  const setGuest = use(GuestContext);
  useEffect(() => {
    setGuest(true);
    const timer = setTimeout(loadCard, 1200);
    return () => { clearTimeout(timer); setGuest(false); };
  }, [setGuest]);
  return null;
}

/** 后台打开了谷歌登录时，服务端放一个。 */
export function GoogleMark() {
  const setGoogle = use(GoogleContext);
  useEffect(() => { setGoogle(true); return () => setGoogle(false); }, [setGoogle]);
  return null;
}

/** 点这个链接是不是要先登录。 */
function askBy(link: HTMLAnchorElement, guest: boolean): Ask | null {
  if (link.origin !== location.origin) return null;
  if (link.pathname === "/login") return { kind: (link.dataset.ask as AskKind | undefined) ?? "login", intent: link.dataset.intent, detail: link.dataset.detail };
  const kind = guest && NEEDS_LOGIN.find(([path]) => path.test(link.pathname))?.[1];
  return kind ? { kind, href: link.pathname + link.search } : null;
}

/**
 * 登录不换页：卡片从点的地方长出来，登录完还在原处，接着做刚才想做的事。
 * 在外面统一拦下链接，所以新加的入口不用各自处理；脚本没加载完时，链接照常去登录页。
 */
export function LoginHere({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { reload } = useUnread();
  const t = useDictionary();
  const guest = useRef(false);
  const [google, setGoogle] = useState(false);
  const setGuest = useCallback((value: boolean) => { guest.current = value; }, []);
  const from = useRef<Source>({ x: 0, y: 0, element: null });
  const card = useRef<HTMLDivElement>(null);
  const [ask, setAsk] = useState<Ask & { id: number }>({ kind: "login", id: 0 });
  const [open, setOpen] = useState(false);
  const [leaving, leave] = useTransition();
  useGoing(leaving);
  useBackCloses(open, () => setOpen(false));
  // 换到别的页面后，不留在屏幕上
  const [openedOn, setOpenedOn] = useState(path);
  if (openedOn !== path) { setOpenedOn(path); setOpen(false); }

  const show = useCallback((next: Ask, source: Source) => {
    from.current = source;
    setAsk((before) => ({ ...next, id: before.id + 1 }));
    setOpen(true);
  }, []);
  const login = useCallback((next: Ask) => {
    const element = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    show(next, { ...(element ? middle(element) : { x: innerWidth / 2, y: innerHeight / 2 }), element });
  }, [show]);

  const onClickCapture = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest("a");
    if (!link || (link.target && link.target !== "_self")) return;
    const next = askBy(link, guest.current);
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    // 用键盘打开的没有位置，从正中间出来
    show(next, { ...(event.detail > 0 ? { x: event.clientX, y: event.clientY } : middle(link)), element: link });
  };
  // 直接去谷歌又回来的，在原来那一页说一声成了
  const greet = useEffectEvent(() => {
    const news = document.cookie.split("; ").find((item) => item.startsWith(`${GREETING_COOKIE}=`))?.slice(GREETING_COOKIE.length + 1);
    if (!news) return;
    document.cookie = `${GREETING_COOKIE}=; path=/; max-age=0`;
    toast.success(news === "linked" ? t.google.linked : t.login.signedIn);
  });
  useEffect(() => {
    // 等显示提示的地方准备好
    const timer = setTimeout(greet, 0);
    return () => clearTimeout(timer);
  }, []);
  const keepIntent = ({ intent, detail }: Ask) => {
    if (intent && detail) keepDetail(intent, JSON.parse(detail));
    if (intent) rememberIntent(intent);
  };
  const away = () => {
    keepIntent(ask);
    return ask.href ?? location.pathname + location.search;
  };
  const entered = () => {
    // 提交登录时，这一页已经跟着换成登录后的样子，只差未读数和砖
    reload();
    const { href, retry } = ask;
    if (href) return leave(() => { router.replace(href); setOpen(false); });
    setOpen(false);
    keepIntent(ask);
    retry?.();
  };
  /** 已经填了东西，手一滑点到外面不能就没了：晃一下，要关就按叉。 */
  const onInteractOutside = (event: Event) => {
    keepOpenForToast(event);
    if (event.defaultPrevented || ![...(card.current?.querySelectorAll<HTMLInputElement>("form input[name]") ?? [])].some((input) => input.value)) return;
    event.preventDefault();
    play(card.current, [{ scale: "1" }, { scale: "1.02 0.97" }, { scale: "0.99 1.015" }, { scale: "1" }], { duration: 380, easing: "ease-out" });
  };
  return (
    <GuestContext value={setGuest}>
      <GoogleContext value={setGoogle}>
        <LoginContext value={login}>
          <div className="contents" onClickCapture={onClickCapture}>{children}</div>
        </LoginContext>
      </GoogleContext>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="veil fixed inset-0 z-50" />
          <Dialog.Content ref={card} aria-describedby={undefined} onInteractOutside={onInteractOutside}
            onOpenAutoFocus={(event) => { event.preventDefault(); card.current?.focus({ preventScroll: true }); }}
            onCloseAutoFocus={(event) => { event.preventDefault(); if (from.current.element?.isConnected) from.current.element.focus({ preventScroll: true }); }}
            className="spring-card login-card fixed z-50 isolate flex flex-col outline-none">
            <LoginCard key={ask.id} kind={ask.kind} from={from} leaving={leaving} google={google} onAway={away} onEntered={entered} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </GuestContext>
  );
}

const fieldsIn = (root: HTMLElement) => [...root.querySelectorAll<HTMLInputElement>("form input[name]")].filter((input) => input.offsetParent !== null);

type CardProps = { kind: AskKind; from: RefObject<Source>; leaving: boolean; google: boolean; onAway: () => string; onEntered: () => void };

function LoginCard({ kind, from, leaving, google, onAway, onEntered }: CardProps) {
  const t = useDictionary();
  const Card = useCard();
  const inside = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<AuthView>("login");
  const [avatar, setAvatar] = useState(randomAvatar);
  const [filled, setFilled] = useState(0);
  const { title, note } = t.ask[kind];

  useLayoutEffect(() => {
    const element = inside.current?.closest<HTMLElement>(".login-card");
    if (element) growFrom(element, from.current);
  }, [from]);
  // iPhone 弹出键盘时不会缩小页面，要自己让开
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = inside.current?.closest<HTMLElement>(".login-card");
    if (!viewport || !element) return;
    const typing = () => element.hasAttribute("data-keys");
    /**
     * 只剩半屏时，正在填的这一格往上挪，上一格和后面几格都露全：
     * iPhone 键盘上的“下一个”不会跳到被裁掉的格子。返回里面该滚到哪里。
     */
    const goal = () => {
      const [box, field] = [inside.current, document.activeElement];
      if (!box || !(field instanceof HTMLInputElement)) return null;
      const all = fieldsIn(box);
      const at = all.indexOf(field);
      if (at < 0) return null;
      const first = all[Math.max(0, at - 1)];
      return Math.max(0, (first.labels?.[0] ?? first).getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 20);
    };

    // 卡片跟着键盘一起升上来，高度、位置和里面滚到哪里一起变，中间不会跳
    let [lift, seen, frame] = [0, viewport.height, 0];
    const place = () => {
      element.style.setProperty("--seen", `${seen}px`);
      element.style.setProperty("--keys-up", `${lift}px`);
    };
    const glide = (nextLift: number, nextSeen: number) => {
      cancelAnimationFrame(frame);
      const box = inside.current;
      const [lift0, seen0, scroll0, scroll1] = [lift, seen, box?.scrollTop ?? 0, typing() ? goal() : null];
      const began = performance.now();
      const step = () => {
        const past = calm() ? 1 : Math.min(1, (performance.now() - began) / 320);
        const done = 1 - (1 - past) ** 4;
        [lift, seen] = [lift0 + (nextLift - lift0) * done, seen0 + (nextSeen - seen0) * done];
        place();
        if (box && scroll1 !== null) box.scrollTop = scroll0 + (scroll1 - scroll0) * done;
        if (past < 1) frame = requestAnimationFrame(step);
      };
      step();
    };

    // Safari 会把整页往上推，卡片底下就露出后面的字：卡片自己会让开，页面留在原处
    let was = scrollY;
    const here = location.pathname;
    const putBack = () => { if (location.pathname === here && scrollY !== was) scrollTo({ top: was, behavior: "instant" }); };
    let [toLift, toSeen] = [0, viewport.height];
    const fit = () => {
      const keys = innerHeight - viewport.height > 120;
      if (keys || typing()) putBack();
      const next = [Math.max(0, innerHeight - viewport.height - viewport.offsetTop), viewport.height];
      if (next[0] === toLift && next[1] === toSeen) return;
      [toLift, toSeen] = next;
      element.toggleAttribute("data-keys", keys);
      glide(toLift, toSeen);
    };
    place();

    // 自己让格子拿到光标，Safari 就不会去推页面
    const onPress = (event: globalThis.MouseEvent) => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement) || field === document.activeElement || matchMedia("(hover: hover)").matches) return;
      event.preventDefault();
      field.focus({ preventScroll: true });
    };
    const onFocus = () => {
      if (!typing()) { was = scrollY; return; }
      const [box, top] = [inside.current, goal()];
      if (!box || top === null) return;
      cancelAnimationFrame(frame);
      [lift, seen] = [toLift, toSeen];
      place();
      const before = box.scrollTop;
      box.scrollTop = top;
      const moved = box.scrollTop - before;
      // 位置要马上到，Safari 才知道后面还有格子；看上去还是滑过去的
      if (moved) requestAnimationFrame(() => play(box.firstElementChild, [{ transform: `translateY(${moved}px)` }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }));
    };
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    element.addEventListener("mousedown", onPress);
    element.addEventListener("focusin", onFocus);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
      element.removeEventListener("mousedown", onPress);
      element.removeEventListener("focusin", onFocus);
      if (typing()) putBack();
    };
  }, []);

  const place = useMemo<Place>(() => ({ title, note, avatar, setAvatar, leaving, go: setView, entered: onEntered, google, away: onAway }), [title, note, avatar, leaving, onEntered, google, onAway]);
  return (
    <>
      <Dialog.Title className="sr-only">{title}</Dialog.Title>
      <div aria-hidden className="shore-top absolute inset-0 -z-1 bg-surface md:hidden" />
      <div aria-hidden className="panel lifted absolute inset-0 -z-1 max-md:hidden" />
      <Buddy avatar={avatar} level={view === "register" ? 1 : filled} />
      <Dialog.Close aria-label={t.nav.close} className="pebble absolute top-3 right-3 z-1 grid size-10 place-items-center text-muted hover:bg-raised hover:text-ink md:top-4 md:right-4"><X className="size-5" strokeWidth={2.5} aria-hidden /></Dialog.Close>
      <div ref={inside} className="login-scroll min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin] max-md:pb-[env(safe-area-inset-bottom)] md:my-3 md:mr-1.5">
        <PlaceContext value={place}>
          {Card ? createElement(Card, { view, onFilled: setFilled }) : <p role="status" className="grid h-[29rem] place-items-center text-muted">{t.feed.loading}</p>}
        </PlaceContext>
      </div>
    </>
  );
}

const RIPPLE = [0, -7, 1, 7, -3];
/** 水面在几成高的地方。空和满的时候是平的，中间有起伏。 */
const surfaceAt = (level: number) => {
  const wave = level > 0 && level < 1 ? 1 : 0;
  const top = RIPPLE.map((dip, index) => `${index * 25}% ${Math.round(108 - level * 116 + dip * wave)}%`);
  return `polygon(${top.join(", ")}, 100% 110%, 0% 110%)`;
};

/** 浮在水面上的小动物。还没登录，所以是个空影子；每填好一格，水就涨一截，填完就变成它。 */
function Buddy({ avatar, level }: { avatar: number; level: number }) {
  const src = avatarUrl(avatar);
  return (
    <span aria-hidden className="buddy pebble absolute -top-9 left-5 size-20 overflow-hidden sm:left-8" style={{ "--water": surfaceAt(0.12 + level * 0.88) } as CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 本站自己的小图，不用再处理 */}
      <img src={src} alt="" className="size-full opacity-30 grayscale" />
      {/* eslint-disable-next-line @next/next/no-img-element -- 同上 */}
      <img src={src} alt="" className="absolute inset-0 size-full" />
    </span>
  );
}
