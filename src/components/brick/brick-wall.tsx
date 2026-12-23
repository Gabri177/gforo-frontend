const ROWS = 4;
const PER_ROW = 14;
const [WIDTH, HEIGHT, GAP] = [22, 9, 2];
const STEP = WIDTH + GAP;

/** 从最下面一排往上砌，双数排错开半块。 */
const BRICKS = Array.from({ length: ROWS }, (_, row) => {
  const y = (ROWS - 1 - row) * (HEIGHT + GAP);
  const half = (WIDTH - GAP) / 2;
  if (row % 2 === 0) return Array.from({ length: PER_ROW }, (_, i) => ({ x: i * STEP, y, width: WIDTH }));
  return [{ x: 0, y, width: half }, ...Array.from({ length: PER_ROW - 1 }, (_, i) => ({ x: half + GAP + i * STEP, y, width: WIDTH })), { x: PER_ROW * STEP - GAP - half, y, width: half }];
}).flat();

/** 一面正在砌的墙，砌了多少就是凑了多少。旁边一定要写着数字。 */
export function BrickWall({ ratio, color }: { ratio: number; color: string }) {
  // 有人添过就至少有一块，差一点点也不能看着像满了
  const laid = ratio >= 1 ? BRICKS.length : Math.min(BRICKS.length - 1, Math.max(ratio > 0 ? 1 : 0, Math.round(ratio * BRICKS.length)));
  return (
    <svg viewBox={`0 0 ${PER_ROW * STEP - GAP} ${ROWS * (HEIGHT + GAP) - GAP}`} aria-hidden className="block w-full">
      {BRICKS.map((brick, index) => (
        <rect key={index} {...brick} height={HEIGHT} rx={2} className="transition-[fill] duration-500" style={{ fill: index < laid ? `color-mix(in srgb, ${color} ${62 + ((index * 7) % 5) * 6}%, var(--surface))` : "var(--raised)", transitionDelay: `${(index % 12) * 25}ms` }} />
      ))}
    </svg>
  );
}
