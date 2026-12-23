/** 点了以后，最多等这么久再露出占位。内容多半在这之前就到了，直接换过去，不闪。 */
const HOLD_MS = 450;
let tapped = -Infinity;
let wait: Promise<void> | null = null;

/** 每次点击或提交时调用，见 components/shell/page-current.tsx */
export function rememberTap() {
  tapped = performance.now();
  wait = null;
}

/** 还在等的话，返回一个到点就完成的 Promise；不用等了返回 null。刚打开网站时没有上一页可留，不等。 */
export function patience() {
  const left = tapped + HOLD_MS - (typeof window === "undefined" ? Infinity : performance.now());
  return left > 0 ? (wait ??= new Promise((resolve) => setTimeout(resolve, left))) : null;
}
