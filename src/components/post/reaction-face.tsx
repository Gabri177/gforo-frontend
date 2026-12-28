import type { ReactNode } from "react";
import type { ReactionKind } from "@/lib/reactions";
import { cn } from "@/lib/utils";

const ink = "#26221c";
const line = { stroke: ink, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
const eye = (x: number, y = 17, r = 1.9) => <ellipse cx={x} cy={y} rx={r} ry={r * 1.15} fill={ink} />;
const blush = (color: string, y = 22) => <><ellipse cx="9.500" cy={y} rx="2.600" ry="1.700" fill={color} /><ellipse cx="30.500" cy={y} rx="2.600" ry="1.700" fill={color} /></>;

/** 身子都是一滴软软的颜色，每个的形状都不一样。part 是会动的那一块，见 globals.css 的 .reaction-face。 */
const FACES: Record<ReactionKind, { body: string; color: string; shade: string; inside: ReactNode }> = {
  LAUGH: {
    body: "M20.400 3.600c8.700-.6 16.300 6 16.600 15.200.3 9.700-6.600 17.300-16.300 17.600C10.600 36.700 3.300 30 3 20.300 2.700 11 10.700 4.300 20.400 3.600Z", color: "#ffc83a", shade: "#f2a61e",
    inside: <>{blush("#ff9a5c")}<path d="M10.200 16.800c1.200-2 3.600-2 4.800 0M25 16.800c1.200-2 3.600-2 4.800 0" {...line} /><path data-part="mouth" d="M12.200 22.200c4.800.9 10.800.9 15.600 0-.4 5.300-3.400 8.400-7.800 8.400s-7.400-3.100-7.800-8.400Z" fill={ink} /><path data-part="mouth" d="M15.400 28.300c2.800-2 6.400-2 9.200 0-1.200 1.500-2.800 2.300-4.600 2.300s-3.400-.8-4.600-2.300Z" fill="#ff7a6b" /></>,
  },
  WOW: {
    body: "M19.300 2.900c9.300-.5 15.500 7.100 16.200 16.400.7 10.300-5.700 17.400-15 17.700C10.900 37.300 4.700 30.300 4.400 20.800 4.100 11.400 10.600 3.400 19.300 2.900Z", color: "#8ed0f2", shade: "#5fb2de",
    inside: <>{eye(13.600, 16, 2.400)}{eye(26.400, 16, 2.400)}<path d="M10.600 10.200c1.200-1.200 2.800-1.600 4.300-1.300M25.100 8.900c1.500-.3 3.100.1 4.300 1.300" {...line} /><ellipse data-part="mouth" cx="20" cy="26.500" rx="3.900" ry="4.700" fill={ink} /></>,
  },
  TOUCHED: {
    body: "M20.200 3.800c9 .1 16.700 6.200 16.700 15.700 0 9.900-7.400 16.900-17.200 16.700C10 36 3.200 29.300 3.200 19.900c0-9.300 7.900-16.200 17-16.100Z", color: "#ffb3b0", shade: "#f08d8c",
    inside: <>{blush("#ff8079", 24)}<path d="M9.800 17.400c1.500 1.700 4 1.700 5.500 0M24.700 17.400c1.500 1.700 4 1.700 5.500 0" {...line} /><path d="M15.800 26.200c2.600 2.300 5.800 2.300 8.400 0" {...line} /><path data-part="tear" d="M29.500 20.500c1.700 2.400 2.500 3.800 2.500 5a2.500 2.500 0 0 1-5 0c0-1.200.8-2.600 2.500-5Z" fill="#5fb2de" /></>,
  },
  CHEER: {
    body: "M21 3.200c8.900.3 15.600 7.600 15.500 16.600-.1 9.600-7.700 16.700-16.900 16.500C10.300 36.100 3.700 29.200 3.700 20 3.700 10.400 11.500 2.900 21 3.200Z", color: "#ff9d5c", shade: "#e87a35",
    inside: <>{blush("#ff6f4e")}<path d="m9.700 13.200 5.300 2.300M30.300 13.200 25 15.500" {...line} />{eye(13.300, 18.800)}{eye(26.700, 18.800)}<path d="M14.700 25c3.300 3.300 7.300 3.300 10.600 0" {...line} /><path data-part="fist" d="M28.500 27.700c2.200-1.500 5.200-1.100 6.700.9 1.500 2.100 1.100 5.200-1 6.800-2.200 1.600-5.300 1.200-6.900-.9-1.500-2.100-1.100-5.200 1.200-6.800Z" fill="#ffd2a8" stroke={ink} strokeWidth="1.600" /></>,
  },
  LEARNED: {
    body: "M19.700 6.200c9-.5 16.500 5.700 16.900 14.700.4 8.900-6.700 15.300-16.300 15.500C10.800 36.600 3.700 30.900 3.500 22 3.300 13.200 10.600 6.700 19.700 6.200Z", color: "#a8d86e", shade: "#82b948",
    inside: <>{eye(13.600, 20.500)}{eye(26.400, 20.500)}<path d="M15.200 27.200c2.900 2.500 6.700 2.500 9.600 0" {...line} /><g data-part="bulb"><path d="M20 .600c3.300 0 5.600 2.300 5.600 5.300 0 2-1 3.200-2 4.300-.5.500-.7 1.100-.7 1.800h-5.800c0-.7-.2-1.300-.7-1.800-1-1.100-2-2.300-2-4.300 0-3 2.300-5.300 5.600-5.300Z" fill="#ffd54a" stroke={ink} strokeWidth="1.500" /><path d="M17.700 13.900h4.600" stroke={ink} strokeWidth="1.900" strokeLinecap="round" /></g></>,
  },
  PUZZLED: {
    body: "M18.800 3.700c9.500-.8 17 5 17.700 14.300.7 10-5.900 17.900-15.700 18.400C11 36.900 4 31 3.500 21.300 3 11.700 9.500 4.500 18.800 3.700Z", color: "#c9b6ee", shade: "#a48dd6",
    inside: <>{eye(13.200, 18.500)}{eye(26.200, 17)}<path d="M9.700 13.600c1.600-1.300 3.700-1.500 5.400-.6M23 9.700c2-.9 4.300-.7 6 .7" {...line} /><path d="M14.500 27.500c2.500-1.800 4.300 1.100 6.300 0s3-1.900 4.900-.9" {...line} /><path data-part="mark" d="M31.200 4.700c.6-2.200 4.900-2.400 5.200.6.200 2.200-2.500 2.200-2.500 4.300M33.900 12.700v.1" {...line} stroke="#7d62b8" /></>,
  },
};

/** 自己画的六个表情。lively 时动一下，每个动的地方不一样。 */
export function ReactionFace({ kind, lively = false, className }: { kind: ReactionKind; lively?: boolean; className?: string }) {
  const { body, color, shade, inside } = FACES[kind];
  return (
    <svg viewBox="0 0 40 40" aria-hidden data-kind={kind} data-lively={lively || undefined} className={cn("reaction-face size-6 shrink-0 overflow-visible", className)}>
      <path d={body} fill={shade} transform="translate(0 1.600)" /><path d={body} fill={color} />{inside}
    </svg>
  );
}
