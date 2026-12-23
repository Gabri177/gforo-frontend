"use client";

import { useEffect } from "react";
import { calm } from "@/lib/motion";
import { rememberTap } from "@/lib/patience";

const CURRENT = "[aria-current]:not([aria-current='false'])";
type Morph = "hero" | "emblem" | "face";

/** 点的东西里，哪一块会长成下一页的哪一块。下一页里对应的那块有同名的 class。 */
function growing(link: HTMLAnchorElement, path: string): [Morph, Element | null | undefined] | null {
  if (/^\/post\/\d+$/.test(path)) return ["hero", link.closest("li.panel")];
  if (/^\/board\/\d+$/.test(path)) return ["emblem", link.closest("li")?.querySelector("[data-emblem]") ?? link];
  if (!/^\/user\/\d+$/.test(path)) return null;
  // 名字旁边最近的那个头像
  for (let node = link.parentElement; node; node = node.parentElement) {
    const face = node.querySelector("[data-face]");
    if (face) return ["face", face];
    if (node.matches("li, article, .floor, .panel")) break;
  }
  return null;
}

/** 正在放的换页动画。旧一点的浏览器没有 activeViewTransition，用 React 自己记的那个。 */
const running = () => {
  const page = document as Document & Partial<Record<"activeViewTransition" | "__reactViewTransition", ViewTransition | null>>;
  return page.activeViewTransition ?? page.__reactViewTransition;
};

const marked = new Map<Morph, HTMLElement>();

/** 点链接离开每一页时，看到了哪里。 */
const places = new Map<string, number>();
const here = () => location.pathname + location.search;

/** 标好了返回名字。上一次标在这一页上的先去掉，藏在后台的那些页留着，返回时还要用。 */
function mark(link: HTMLAnchorElement, path: string) {
  for (const [name, element] of marked) {
    if (!element.offsetParent && element.isConnected) continue;
    element.style.removeProperty("view-transition-name");
    marked.delete(name);
  }
  const [name, element] = growing(link, path) ?? [];
  if (!name) return "";
  // 这一页自己就有同名的一块，直接从那块变过去
  if ([...document.querySelectorAll<HTMLElement>(`.${name}`)].some((other) => other.offsetParent)) return name;
  if (!(element instanceof HTMLElement)) return "";
  const { top, bottom } = element.getBoundingClientRect();
  if (bottom < 0 || top > innerHeight) return "";
  marked.get(name)?.style.removeProperty("view-transition-name");
  element.style.setProperty("view-transition-name", name);
  marked.set(name, element);
  return name;
}

/** 一排里往后选就往后流，往前选就往前流；别的都从下面浮上来。 */
function direction(link: HTMLAnchorElement) {
  const current = link.closest(".flow, nav")?.querySelector(CURRENT);
  if (!current || current === link) return "rise";
  return current.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING ? "next" : "prev";
}

/** 换页前记下从哪里来、往哪边流。只负责记，换页的动画见 globals.css 里的 ::view-transition。 */
export function PageCurrent() {
  useEffect(() => {
    const root = document.documentElement;
    const onClick = (event: MouseEvent) => {
      rememberTap();
      const target = event.target as Element;
      // 上一次换页的动画还没停就又点了：马上收尾，不然下一页要等它放完
      running()?.skipTransition();
      // 这时点到的可能是整页，找出下面真正的那个
      if (target === root && event.isTrusted) return document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("a, button")?.click();
      root.dataset.go = "rise";
      root.dataset.morph = "";
      const link = target.closest?.<HTMLAnchorElement>("a[href]");
      if (!link || link.origin !== location.origin || event.metaKey || event.ctrlKey || event.shiftKey) return;
      places.set(here(), scrollY);
      root.dataset.go = direction(link);
      // 还是这一页，只是换了排序或页码：原来的几块留着不动
      root.dataset.morph = link.pathname === location.pathname ? "" : mark(link, link.pathname);
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("submit", rememberTap, true);
    return () => { window.removeEventListener("click", onClick, true); window.removeEventListener("submit", rememberTap, true); };
  }, []);
  return null;
}

const PATIENCE_MS = 400;

/** 返回上一页时，把打开的动画倒过来放。React 不管返回，所以自己来。 */
export function flowBack(back: () => void) {
  if (typeof document.startViewTransition !== "function" || document.hidden || calm()) return back();
  const leaving = [...document.querySelectorAll<HTMLElement>("#main")].find((main) => main.offsetParent);
  const { pathname } = location;
  const root = document.documentElement;
  root.dataset.go = "back";
  root.dataset.morph = [...marked.keys()].filter((name) => leaving?.querySelector(`.${name}`)).join(" ");
  const transition = document.startViewTransition(() => new Promise<void>((resolve) => {
    const until = performance.now() + PATIENCE_MS;
    back();
    // 画面停着的时候 requestAnimationFrame 不会响
    const look = () => {
      const left = !leaving?.offsetParent || !leaving.isConnected;
      const sameplace = left ? false : location.pathname === pathname && performance.now() > until - PATIENCE_MS + 120;
      if (left || sameplace || performance.now() > until) {
        // Safari 要晚一点才滚回原来的位置，不先滚好，会闪一下这一页的开头
        const place = places.get(here());
        if (left && place && !scrollY) scrollTo(0, place);
        resolve();
      }
      else setTimeout(look, 8);
    };
    setTimeout(look, 8);
  }));
  const done = () => { if (root.dataset.go === "back") root.dataset.go = "rise"; };
  transition.finished.then(done, done);
  transition.ready.catch(() => {});
}
