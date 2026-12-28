"use client";

import { useEffect, useEffectEvent, useState } from "react";

const FIRST_RETRY_MS = 2_000;
const LAST_RETRY_MS = 60_000;

type Options = {
  /** 每次连的时候现问，要带上现在看到哪里了 */
  address: () => string;
  /** 收到哪种消息做什么 */
  on: Record<string, (data: never) => void>;
  enabled?: boolean;
  /** 换了就重新连，比如换了板块 */
  part?: string | number | null;
};

/**
 * 服务器有变化就推过来，不用一直问。返回 true 表示断开了、正在重连。
 * 切到别的标签页时断开，回来时重连并补上错过的：浏览器对一个网站能开的连接很少，开着很多页时不能都占着。
 */
export function useLive({ address, on, enabled = true, part = null }: Options): boolean {
  const [lost, setLost] = useState(false);
  const where = useEffectEvent(address);
  const kinds = useEffectEvent(() => Object.keys(on));
  const receive = useEffectEvent((kind: string, data: unknown) => on[kind]?.(data as never));

  useEffect(() => {
    if (!enabled) return;
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let wait = FIRST_RETRY_MS;
    const close = () => { clearTimeout(timer); source?.close(); source = null; };
    const open = () => {
      if (source || document.hidden) return;
      source = new EventSource(where());
      for (const kind of kinds()) source.addEventListener(kind, (event) => {
        wait = FIRST_RETRY_MS;
        setLost(false);
        receive(kind, JSON.parse((event as MessageEvent<string>).data));
      });
      // 自己重连，不靠浏览器：要带上现在看到哪里了
      source.onerror = () => {
        close();
        setLost(true);
        timer = setTimeout(open, wait * (0.7 + Math.random() * 0.6));
        wait = Math.min(wait * 2, LAST_RETRY_MS);
      };
    };
    const reopen = () => { close(); open(); };
    const onVisible = () => (document.hidden ? close() : reopen());
    open();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", reopen);
    return () => {
      close();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", reopen);
    };
  }, [enabled, part]);

  return lost && enabled;
}
