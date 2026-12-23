"use client";

import { useEffect, useEffectEvent } from "react";

const NAME = "gforo-notices";
const FIRST_RETRY_MS = 2_000;
const LAST_RETRY_MS = 60_000;
/** 一下子来好几条时，只查一次 */
const GATHER_MS = 200;
/** 发给所有人的通知，大家错开来查 */
const SPREAD_MS = 8_000;

/**
 * 有新通知或新私信时，服务器马上说一声，changed 去查未读数。
 * 同一个浏览器开着好几页时，只有一页连着，再由它告诉别的页：浏览器对一个网站能开的连接很少。
 * 切走时断开，让给看得见的那页；回来时未读数本来就会重新查。
 */
export function useLiveNotices(on: boolean, changed: () => void) {
  const check = useEffectEvent(changed);

  useEffect(() => {
    if (!on) return;
    const channel = new BroadcastChannel(NAME);
    let checking: ReturnType<typeof setTimeout> | undefined;
    const soon = (everyone: boolean) => {
      clearTimeout(checking);
      checking = setTimeout(() => check(), everyone ? Math.random() * SPREAD_MS : GATHER_MS);
    };
    channel.onmessage = ({ data }) => soon(data === "all");

    /** 连着，直到 signal 中止 */
    const listen = (signal: AbortSignal) => new Promise<void>((done) => {
      if (signal.aborted) return done();
      let source: EventSource;
      let retry: ReturnType<typeof setTimeout> | undefined;
      let wait = FIRST_RETRY_MS;
      const open = (again: boolean) => {
        source = new EventSource("/unread/live");
        source.onopen = () => {
          wait = FIRST_RETRY_MS;
          // 断开的时候可能错过了
          if (again) soon(false);
        };
        source.addEventListener("changed", ({ data }: MessageEvent<string>) => {
          const who = JSON.parse(data) as "me" | "all";
          channel.postMessage(who);
          soon(who === "all");
        });
        source.onerror = () => {
          source.close();
          retry = setTimeout(open, wait * (0.7 + Math.random() * 0.6), true);
          wait = Math.min(wait * 2, LAST_RETRY_MS);
        };
      };
      open(false);
      signal.addEventListener("abort", () => { clearTimeout(retry); source.close(); done(); }, { once: true });
    });

    let turn: AbortController | null = null;
    const follow = () => {
      if (document.hidden) {
        turn?.abort();
        turn = null;
      } else if (!turn) {
        const { signal } = (turn = new AbortController());
        // 排队：轮到的那页连。不支持排队的浏览器，每页自己连
        if (navigator.locks) navigator.locks.request(NAME, { signal }, () => listen(signal)).catch(() => { /* 还没轮到就切走了 */ });
        else void listen(signal);
      }
    };
    // 网络断开时，旧连接可能一直没动静，也不报错，所以恢复后重新连，再查一次
    const restart = () => {
      turn?.abort();
      turn = null;
      follow();
      soon(false);
    };
    follow();
    document.addEventListener("visibilitychange", follow);
    window.addEventListener("online", restart);
    return () => {
      window.removeEventListener("online", restart);
      document.removeEventListener("visibilitychange", follow);
      turn?.abort();
      clearTimeout(checking);
      channel.close();
    };
  }, [on]);
}
