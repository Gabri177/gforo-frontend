import type { Verdict } from "@/lib/play-views";

const COLORS: Record<Verdict, string> = { RIGHT: "var(--danger)", WRONG: "var(--line-7)", UNSURE: "var(--muted)" };

/** 盖在预言上的章：歪着的，边上缺了几口，像真的印泥。 */
export function Seal({ verdict, text }: { verdict: Verdict; text: string }) {
  const size = /[a-z]/i.test(text) ? Math.min(19, 150 / text.length) : Math.min(25, 92 / text.length);
  return (
    <span role="img" aria-label={text} className="stamp block w-32 shrink-0 sm:w-36" style={{ color: COLORS[verdict] }}>
      <svg viewBox="0 0 132 84" fill="none" stroke="currentColor" aria-hidden className="block w-full">
        <path strokeWidth={4.6} d="M14 45C11 27 24 12 47 8.500C72 4.500 104 6 117 23C128 38 121 60 103 70C83 80 43 79 27 69C19 64 15.500 55 14 45Z" />
        <path strokeWidth={1.7} d="M21.500 44C19.500 30 30 19 50 15.600C73 12 99 13.500 109.500 27C118 39 112.500 55 98 63.200C81 72 46 71 32.500 62.800C26 59 22.500 52 21.500 44Z" />
        <text x="66" y="42" textAnchor="middle" dominantBaseline="central" fill="currentColor" stroke="none" className="font-display" fontWeight={800} fontSize={size} letterSpacing={size > 20 ? 1.5 : 0}>{text}</text>
      </svg>
    </span>
  );
}
