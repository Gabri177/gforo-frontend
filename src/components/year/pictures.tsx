import type { ReactNode, SVGProps } from "react";
import { cn } from "@/lib/utils";

/** 年度报告每一张上的小画。白色和黄色画在深的底色上，出现时一笔一笔长出来，动的样子在 globals.css 的 year 里。 */
const Drawing = ({ children, className, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) => (
  <svg viewBox="0 0 160 120" aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round" className={cn("year-art h-auto w-36 sm:w-44", className)} {...props}>{children}</svg>
);
const at = (seconds: number) => ({ "--at": `${seconds}s` }) as React.CSSProperties;

/** 一本翻开的书，几块砖从里面垒起来 */
export const Bricks = () => (
  <Drawing>
    <path d="M12 96C34 86 60 86 80 97C100 86 126 86 148 96V106C126 97 100 97 80 108C60 97 34 97 12 106Z" fill="#fff" opacity=".92" />
    <path d="M80 97V108" stroke="#5c38b8" strokeWidth="2" />
    {([[52, 70, 0], [83, 71, 1], [38, 52, 2], [68, 51, 3], [99, 53, 4], [54, 33, 5], [85, 32, 6], [70, 14, 7]] as const).map(([x, y, n]) => (
      <path key={n} className="year-drop" style={at(0.25 + n * 0.09)} d={`M${x} ${y + 3}c0-2.400 1-3.400 3.400-3.400l20.500.3c2.600 0 3.600 1 3.500 3.400l-.2 8.600c0 2.300-1.200 3.300-3.500 3.300l-20.300-.2c-2.400 0-3.500-1.100-3.400-3.500z`} fill={n % 3 === 1 ? "#ffd02b" : n % 3 === 2 ? "#ffb59e" : "#fff"} />
    ))}
  </Drawing>
);

/** 一支笔，后面拖着写出来的水波 */
export const Pen = () => (
  <Drawing>
    <path className="year-line" pathLength="1" style={at(0.2)} d="M10 92C24 80 34 80 44 91S66 103 78 91S98 78 110 89" stroke="#ffd02b" strokeWidth="6" />
    <path className="year-line" pathLength="1" style={at(0.55)} d="M22 108C34 101 46 101 57 107S78 113 90 107" stroke="#fff" strokeWidth="4" opacity=".6" />
    <g className="year-pen" style={at(0.2)}>
      <path d="M112 88L117 66L141 18C144 12 151 14 154 17C158 20 159 25 156 30L131 77Z" fill="#fff" />
      <path d="M112 88L117 66C121 67 128 71 131 77Z" fill="#ffd02b" /><path d="M112 88L114.500 77C117 78 119 80 121 82.500Z" fill="#191a17" />
    </g>
  </Drawing>
);

/** 一朵火花往上冒的帖子 */
export const Party = () => (
  <Drawing>
    <path d="M34 60C32 44 44 38 62 40C82 42 104 34 121 42C134 48 134 70 126 81C116 94 96 88 80 90L62 106C60 100 61 94 60 90C44 91 36 78 34 60Z" fill="#fff" />
    <path d="M56 59C68 56 88 60 104 56M56 72C66 70 78 73 88 71" stroke="#a92462" strokeWidth="5" opacity=".35" />
    {([[30, 26, "#ffd02b", 0.3], [62, 14, "#fff", 0.42], [98, 16, "#ffd02b", 0.54], [134, 24, "#ffb59e", 0.66]] as const).map(([x, y, color, delay]) => (
      <path key={x} className="year-drop" style={at(delay)} d={`M${x} ${y + 12}C${x - 14} ${y + 3} ${x - 9} ${y - 9} ${x} ${y - 1}C${x + 9} ${y - 9} ${x + 14} ${y + 3} ${x} ${y + 12}Z`} fill={color} />
    ))}
  </Drawing>
);

/** 从水里长出来的一棵小苗 */
export const Sprout = () => (
  <Drawing>
    <path d="M14 98C34 88 54 104 80 96S128 90 146 99V112C124 106 104 114 80 110S34 104 14 112Z" fill="#fff" opacity=".9" />
    <path className="year-line" pathLength="1" style={at(0.2)} d="M80 98C78 82 82 66 79 46" stroke="#ffd02b" strokeWidth="6" />
    <path className="year-leaf" style={at(0.75)} d="M79 62C62 64 48 55 46 36C64 34 78 44 79 62Z" fill="#fff" />
    <path className="year-leaf right" style={at(0.95)} d="M80 48C82 30 95 19 115 21C114 40 100 51 80 48Z" fill="#d9f2c4" />
  </Drawing>
);

/** 挂在绸带上的一枚奖牌 */
export const Medal = () => (
  <Drawing>
    <path className="year-line" pathLength="1" style={at(0.2)} d="M36 8C44 30 56 42 74 56" stroke="#ffb59e" strokeWidth="15" strokeLinecap="butt" />
    <path className="year-line" pathLength="1" style={at(0.3)} d="M124 8C116 30 104 42 86 56" stroke="#fff" strokeWidth="15" strokeLinecap="butt" />
    <g className="year-drop" style={at(0.75)}>
      <path d="M80 46C96 45 111 57 112 77C113 96 99 111 81 112C62 113 48 99 48 80C48 60 62 47 80 46Z" fill="#ffd02b" />
      <path d="M80 60l6 11.500 12.800 2-9.200 9.100 2 12.900L80 89.600l-11.600 5.900 2-12.900-9.200-9.100 12.800-2z" fill="#fff" />
    </g>
  </Drawing>
);

/** 两团水慢慢靠近，中间连起来 */
export const Bridge = () => (
  <Drawing viewBox="0 0 160 60" className="w-32 sm:w-40">
    <path className="year-line" pathLength="1" style={at(0.35)} d="M6 34C26 18 44 18 62 31S100 46 118 32S146 20 154 27" stroke="#ffd02b" strokeWidth="6" />
    {[38, 80, 120].map((x, n) => <path key={x} className="year-drop" style={at(0.7 + n * 0.14)} d={`M${x} ${n === 1 ? 14 : 4}c4 5 7 8 6.500 12c-.5 4-4 6-7 5.800c-3.500-.2-6.200-3-6-6.300c.2-4 3.500-7 6.500-11.500z`} fill="#fff" />)}
  </Drawing>
);
