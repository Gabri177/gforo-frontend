import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** 从下往上一排一排摞，每块歪一点，不是整整齐齐的。x、y 是左上角，r 是歪几度。 */
const BRICKS = [
  [16, 57, -1.5], [40, 58, 1], [28, 45, 2], [64, 57, -1], [53, 45, -2.5], [40, 33, 1.5], [3, 58, 3], [78, 46, 4], [65, 33, -3], [52, 21, 2],
] as const;
const [WIDTH, HEIGHT] = [23, 11.5];

/** 几块砖看着像多少：5 块是一小堆，100 块以上是满满一堆。 */
export const pileOf = (amount: number) => (amount >= 100 ? 10 : amount >= 50 ? 8 : amount >= 20 ? 6 : amount >= 10 ? 4 : 3);

/** 一块砖。四条边都有一点弯。 */
export const BRICK_PATH = "M1.8 .9C7 .2 15 .1 21 .8C22.3 1 22.9 1.7 22.9 2.8C23.1 5.1 23 7.4 22.8 9.6C22.7 10.6 22 11.1 21 11.2C15 11.7 8 11.7 1.8 11.2C.8 11.1 .2 10.5 .2 9.5C0 7.2 0 4.9 .2 2.7C.3 1.7 .8 1 1.8 .9Z";
export const brickColor = (index: number) => `color-mix(in srgb, var(--line-2) ${66 + ((index * 7) % 5) * 7}%, var(--signal))`;

/** 一堆砖，越多堆得越高。变多时，新的几块从上面落下来。旁边一定要写着数字。 */
export function Pile({ amount, className, ...props }: { amount: number } & Omit<ComponentProps<"svg">, "amount">) {
  return (
    <svg viewBox="0 14 104 58" aria-hidden className={cn("overflow-visible", className)} {...props}>
      <path d="M3 70.5C20 68 38 71.5 54 70s34-1.5 47 .5" fill="none" stroke="var(--field)" strokeWidth="2.4" strokeLinecap="round" />
      {BRICKS.slice(0, pileOf(amount)).map(([x, y, turn], index) => (
        <g key={index} className="bounty-drop" style={{ "--i": index } as CSSProperties}>
          <path d={BRICK_PATH} transform={`translate(${x} ${y}) rotate(${turn} ${WIDTH / 2} ${HEIGHT / 2})`} fill={brickColor(index)} stroke="var(--surface)" strokeWidth="1.1" />
        </g>
      ))}
    </svg>
  );
}
