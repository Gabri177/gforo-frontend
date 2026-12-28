"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import type { App, Connection, System, Way } from "@/lib/connect";
import { glow } from "@/lib/motion";
import { ConnectionList } from "./list";
import { useArrival } from "./use-arrival";
import { Ways } from "./ways";

type Props = { connections: Connection[]; now: number; way: Way; app: App; shown: number | null; site: string; system: System | null; me: string | null; program: ReactNode };

/** 这几个程序认得出来，重新连时直接带到它那几步 */
const KNOWN: [RegExp, App][] = [[/claude\s*code/i, "claudeCode"], [/claude/i, "claude"], [/cursor/i, "cursor"], [/visual studio code|vs\s?code/i, "vscode"], [/codex/i, "codex"]];
const lastApproval = (connections: Connection[]) => Math.max(0, ...connections.filter(({ endTime }) => !endTime).map(({ approveTime }) => Date.parse(approveTime)));

/** “连接”页：上面是已经连上的，下面是三条路。开着的时候自己留意，连上了马上变。 */
export function ConnectHome({ connections, now, way: firstWay, app: firstApp, shown, site, system, me, program }: Props) {
  const router = useRouter();
  const [given, setGiven] = useState(connections);
  const [all, setAll] = useState(connections);
  if (given !== connections) { setGiven(connections); setAll(connections); }
  const [way, setWay] = useState(firstWay);
  const [app, setApp] = useState(firstApp);
  const [since, setSince] = useState(() => lastApproval(connections));
  const [guest, setGuest] = useState(!me);
  // 在这一页登录了：以前连上的不算刚连上的
  if (guest && me) { setGuest(false); setSince(lastApproval(connections)); }
  const arrived = useArrival(since, !!me && way !== "program");
  const showNew = useEffectEvent(() => router.refresh());
  useEffect(() => { if (arrived) showNew(); }, [arrived]);

  const keep = (key: string, value: string) => {
    const url = new URL(location.href);
    url.searchParams.set(key, value);
    if (key === "way") url.searchParams.delete("app");
    history.replaceState(history.state, "", url);
  };
  const go = (next: Way) => { setWay(next); keep("way", next); };
  const pickApp = (next: App) => { setApp(next); keep("app", next); };
  const change = (next: Connection, why: "renewed" | "changed" | "ended") => {
    setAll((current) => current.map((one) => (one.id === next.id ? next : one)));
    // 自己在这里续上的，不要当成刚连上来的
    if (why === "renewed") setSince((time) => Math.max(time, Date.parse(next.approveTime)));
  };
  const again = (connection: Connection) => {
    go(connection.cli ? "terminal" : "agent");
    if (!connection.cli) pickApp(KNOWN.find(([name]) => name.test(connection.name))?.[1] ?? "other");
    requestAnimationFrame(() => {
      const steps = document.querySelector("#steps");
      steps?.scrollIntoView({ block: "start", behavior: "smooth" });
      glow(steps);
    });
  };
  const point = useEffectEvent(() => {
    if (shown === null) return;
    const card = document.querySelector(`#connection-${shown}`);
    card?.scrollIntoView({ block: "center" });
    glow(card, 2200);
  });
  useEffect(() => point(), []);
  return (
    <>
      <ConnectionList key={shown ?? ""} all={all} now={now} shown={shown} onChange={change} onAgain={again} />
      <Ways way={way} onWay={go} app={app} onApp={pickApp} site={site} system={system} me={me} arrived={arrived} onAgain={() => arrived && setSince(Date.parse(arrived.approveTime))} program={program} />
    </>
  );
}
