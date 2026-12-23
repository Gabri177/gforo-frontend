"use client";

import { CloudOff, ScrollText, ShieldCheck, type LucideIcon } from "lucide-react";
import { createContext, createElement, use, useCallback, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { wantsNewTab } from "@/components/inbox/notice-link";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { Flow } from "@/components/ui/flow";
import { HereCard } from "@/components/ui/here-card";
import type { Notice } from "@/lib/community";
import { useDictionary } from "@/lib/i18n/client";
import { latePart } from "@/lib/late-part";
import { middle, type Source } from "@/lib/source";

export type NoticeTexts = Record<Notice, string>;

const TABS: [Notice, LucideIcon][] = [["rules", ScrollText], ["privacy", ShieldCheck]];
const body = latePart(() => import("./notice-text"));

/** 取过的先留着用，隔这么久再打开才重新取。 */
const FRESH_MS = 60_000;
const GIVE_UP_MS = 15_000;

/** 两份说明的文字。取不到时，手上有旧的就接着显示旧的。 */
function useTexts() {
  const [texts, setTexts] = useState<NoticeTexts | "failed" | null>(null);
  const asked = useRef(-Infinity);
  const ask = useCallback(async () => {
    void body.load();
    if (performance.now() - asked.current < FRESH_MS) return;
    asked.current = performance.now();
    const next: NoticeTexts | null = await fetch("/community", { cache: "no-store", signal: AbortSignal.timeout(GIVE_UP_MS) }).then((response) => (response.ok ? response.json() : null)).catch(() => null);
    if (!next) asked.current = -Infinity;
    setTexts((before) => next ?? (before === null ? "failed" : before));
  }, []);
  return { texts, ask, retry: () => { setTexts(null); void ask(); } };
}

const ReadContext = createContext<(name: Notice, from: Source) => void>(() => {});
/** 就地打开社区规则或隐私说明。普通的链接不用管，下面会统一拦下来。 */
export const useReadNotice = () => use(ReadContext);

const noticeOf = (target: EventTarget) => {
  const link = (target as Element).closest?.("a");
  return link && link.origin === location.origin ? { link, name: TABS.find(([name]) => link.pathname === `/${name}`)?.[0] } : null;
};

/**
 * 社区规则和隐私说明不换页：卡片从点的地方长出来，看完关掉，还停在原来的地方，填了一半的东西也在。
 * 在外面统一拦下链接，帖子里贴的也算；脚本没加载完、想在新标签页打开时，照常去整页。
 */
export function CommunityHere({ children }: { children: ReactNode }) {
  const t = useDictionary();
  const from = useRef<Source>({ x: 0, y: 0, element: null });
  const [name, setName] = useState<Notice>("rules");
  const [open, setOpen] = useState(false);
  const { texts, ask, retry } = useTexts();
  const close = useCallback(() => setOpen(false), []);

  const read = useCallback((next: Notice, source: Source) => {
    void ask();
    from.current = source;
    setName(next);
    setOpen(true);
  }, [ask]);
  const onClickCapture = (event: MouseEvent) => {
    const { link, name: next } = noticeOf(event.target) ?? {};
    if (!link || !next || wantsNewTab(event)) return;
    event.preventDefault();
    // 这份说明里提到了另一份：在同一张卡片里换过去
    if (open) return setName(next);
    // 用键盘打开的没有位置，从链接那里出来
    read(next, { ...(event.detail > 0 ? { x: event.clientX, y: event.clientY } : middle(link)), element: link });
  };
  return (
    <ReadContext value={read}>
      <div className="contents" onClickCapture={onClickCapture} onPointerDownCapture={(event) => { if (noticeOf(event.target)?.name) void ask(); }}>
        {children}
        <HereCard open={open} onClose={close} from={from} title={t.nav[name]} part={name} header={
          <Flow id="community" color="var(--raised)" className="flex min-w-0 gap-1">
            {TABS.map(([key, Icon]) => (
              <button key={key} type="button" aria-pressed={name === key} onClick={() => setName(key)}
                className="group flex h-10 items-center gap-2 rounded-drop px-3 font-semibold whitespace-nowrap text-muted transition-colors hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink sm:px-4">
                <Icon className="size-[18px] shrink-0 group-aria-pressed:text-award max-[23rem]:hidden" aria-hidden />{t.nav[key]}
              </button>
            ))}
          </Flow>
        }><Reading name={name} texts={texts} retry={retry} /></HereCard>
      </div>
    </ReadContext>
  );
}

function Reading({ name, texts, retry }: { name: Notice; texts: NoticeTexts | "failed" | null; retry: () => void }) {
  const t = useDictionary();
  const Text = body.usePart();
  if (texts === "failed") return <Empty bare pet="looking" icon={CloudOff} tone={7} action={<Button size="sm" onClick={retry}>{t.errors.retry}</Button>}>{t.nav.noticeOffline}</Empty>;
  return texts && Text ? createElement(Text, { key: name, text: texts[name] }) : <Waiting />;
}

function Waiting() {
  return (
    <div aria-hidden className="space-y-3 pt-1">
      {["w-4/5", "w-1/4", "w-3/5", "w-3/4", "w-2/3", "w-1/4", "w-4/5", "w-3/5", "w-2/3", "w-1/2"].map((width, index) => <span key={index} className={`loading block h-4 rounded-drop bg-raised ${width}`} />)}
    </div>
  );
}
