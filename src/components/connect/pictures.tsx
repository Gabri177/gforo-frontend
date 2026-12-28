import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ResultDrop } from "@/components/ui/liquid";
import type { Way } from "@/lib/connect";
import { cn } from "@/lib/utils";

/** 两滴水之间有一条水流着：“连接”的图标。 */
export function ConnectIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M6.900 13.100c2.300-.2 4.100 1.300 4.200 3.500.1 2.300-1.500 4-3.800 4.100-2.300.1-4.100-1.500-4.200-3.600-.1-2.200 1.500-3.900 3.800-4Z" />
      <path d="M16.800 3.300c2.300-.1 4.100 1.500 4.200 3.600.1 2.300-1.600 4-3.900 4.100-2.200.1-4-1.400-4.100-3.600-.1-2.200 1.500-4 3.800-4.100Z" />
      <path d="M10.200 14.100c.7-1.700 1.800-2.900 3.700-4" />
    </svg>
  );
}

/** 一扇黑色的小窗，里面一个提示符。 */
export function TerminalIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M5.800 4.300c4-.7 8.600-.6 12.700.1 1.700.3 2.700 1.400 2.900 3.100.3 3 .3 6-.1 8.900-.2 1.800-1.300 2.900-3.100 3.100-4.100.5-8.300.5-12.500-.1-1.700-.2-2.800-1.300-3-3-.4-3-.3-6.100.1-9.100.2-1.700 1.300-2.700 3-3Z" />
      <path d="M7.300 9.200c1.200.7 2.100 1.500 2.800 2.600-.7 1.100-1.600 1.900-2.800 2.700M13.100 14.700c1.200-.1 2.300-.1 3.500 0" />
    </svg>
  );
}

/** 会帮忙的小水滴，两只眼睛，头上一点光。 */
export function HelperIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M12.100 7.200c5-.3 8.500 2.300 8.700 6.500.2 4.300-3.200 6.900-8.600 7.100-5.300.1-8.800-2.400-9-6.600-.2-4.200 3.500-6.800 8.900-7Z" />
      <path d="M8.900 12.900c.1.700.1 1.300 0 1.900M15.200 12.700c.1.700.1 1.400 0 2M12 7c.1-1.200 0-2.300-.4-3.400" /><path d="M11.300 3.100h.1" strokeWidth={2.800} />
    </svg>
  );
}

/** 一对花括号中间一滴水。 */
export function ProgramIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M8.300 4.200c-2.300.1-3 1.100-2.900 3.300.1 2.200-.1 3.700-2.300 4.500 2.200.8 2.500 2.300 2.300 4.500-.1 2.200.6 3.200 2.900 3.300M15.700 4.200c2.300.1 3 1.100 2.900 3.300-.1 2.200.1 3.700 2.300 4.500-2.200.8-2.500 2.300-2.300 4.500.1 2.200-.6 3.200-2.900 3.300" />
      <path d="M12.100 8.900c1.500 1.600 2.300 2.800 2.200 4-.1 1.200-1 2-2.300 2s-2.200-.8-2.300-2c0-1.200.8-2.500 2.400-4Z" />
    </svg>
  );
}

export const WAY_ICONS = { terminal: [TerminalIcon, 7], agent: [HelperIcon, 3], program: [ProgramIcon, 5] } as const satisfies Record<Way, unknown>;

/** 每一条路配的小画面，演给人看接下来会看到什么。动画在 globals.css 的“连接”那一段，播一遍就停。 */
function Scene({ label, dark, className, children }: { label: string; dark?: boolean; className?: string; children: ReactNode }) {
  return <div role="img" aria-label={label} className={cn("connect-scene rounded-pond", dark && "is-dark", className)}>{children}</div>;
}

/** 第几秒出来 */
const at = (time: string) => ({ "--at": time }) as CSSProperties;

/** 一只手点在按钮上 */
const Hand = () => <svg viewBox="0 0 24 24" className="connect-hand" aria-hidden><path d="M9.300 11.700 8.100 5.600c-.3-1.500 1.900-2 2.300-.5l1.300 5 5.100 1.300c1.400.4 2.200 1.500 2 3l-.5 3.300c-.3 2-1.600 3.100-3.600 3.200l-2.300.1c-1.300 0-2.300-.5-3-1.600l-3.300-4.500c-.9-1.300.8-2.700 2-1.600Z" fill="var(--surface)" stroke="var(--ink)" strokeWidth={1.7} strokeLinejoin="round" /></svg>;

export function TerminalScene({ label, line, installed, press, yes, hello }: { label: string; line: string; installed: string; press: string; yes: string; hello: string }) {
  return (
    <Scene label={label} dark>
      <p className="connect-line" style={at("0.3s")}><b>$</b> <span className="connect-typed">{line}</span></p>
      <p className="connect-line" style={at("1.9s")}><i className="connect-dot" />{installed}</p>
      <p className="connect-line" style={at("2.6s")}><i className="connect-dot is-wait" />{press}</p>
      <p className="connect-line is-hello" style={at("4.9s")}><i className="connect-dot is-ok" />{hello}</p>
      <p className="connect-line" style={at("5.4s")}><b>›</b> <i className="connect-cursor" /></p>
      <span className="connect-page"><span className="connect-code">BCDF-GHJK</span><span className="connect-yes rounded-drop">{yes}</span><Hand /></span>
    </Scene>
  );
}

export function AgentScene({ label, ask, answer }: { label: string; ask: string; answer: string }) {
  return (
    <Scene label={label}>
      <p className="connect-say is-mine bubble">{ask}</p>
      <div className="connect-reply">
        <HelperIcon className="connect-helper" />
        <div className="connect-say bubble theirs"><span className="connect-think" aria-hidden><i /><i /><i /></span><p>{answer}</p><span className="connect-posts" aria-hidden><i /><i /><i /></span></div>
      </div>
    </Scene>
  );
}

export function ProgramScene({ label }: { label: string }) {
  return (
    <Scene label={label} dark className="is-code">
      <p className="connect-line" style={at("0.2s")}><b>GET</b> /feed</p>
      <p className="connect-line" style={at("0.9s")}>{"{"}</p>
      {["title", "author", "replies"].map((word, index) => <p key={word} className="connect-line" style={at(`${1.1 + index * 0.25}s`)}>{"  "}<i>{word}</i><s style={{ width: `${[7.5, 4.5, 2][index]}rem` }} /></p>)}
      <p className="connect-line" style={at("1.9s")}>{"}"}</p>
    </Scene>
  );
}

export type BridgeState = "waiting" | "linking" | "linked" | "denied";
/** 左边是想连上来的，右边是你，中间一条水：等的时候断着，点了“连上”就流过去。 */
export function Bridge({ cli, avatar, name, state }: { cli: boolean; avatar?: string | null; name?: string; state: BridgeState }) {
  const Icon = cli ? TerminalIcon : HelperIcon;
  return (
    <span aria-hidden className="bridge" data-state={state}>
      <span className="bridge-water"><span /><span /><span /></span>
      <span className="bridge-end"><Icon className="size-8" /></span>
      <span className="bridge-end is-you">{name ? <Avatar src={avatar ?? null} name={name} className="size-14" /> : <span className="pebble block size-14 bg-surface/60" />}</span>
      <span className="bridge-drops"><i /><i /><i /></span>
      {state === "linked" && <ResultDrop className="bridge-mark size-8" />}
    </span>
  );
}
