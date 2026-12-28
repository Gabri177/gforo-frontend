/** 一张要显示在终端里的图。show 写出控制串，把图放在从 (x, y) 开始、最多这么大的一块里 */
export type Picture = { name: string; show: (x: number, y: number, width: number, height: number) => string; hide: string };

type Way = "iterm" | "kitty" | null;
/** 只有这几家终端能放图；中间隔着 tmux、screen 时位置会乱，不放 */
function wayOf(env: NodeJS.ProcessEnv): Way {
  const program = env.TERM_PROGRAM ?? "", term = env.TERM ?? "";
  if (env.TMUX || /^(screen|tmux)/.test(term)) return null;
  if (/kitty|ghostty/.test(term) || env.KITTY_WINDOW_ID || program === "ghostty") return "kitty";
  return program === "iTerm.app" || program === "WezTerm" ? "iterm" : null;
}
export const canPreview = (env: NodeJS.ProcessEnv): boolean => wayOf(env) !== null;

const PNG = [0x89, 0x50, 0x4e, 0x47];
/** 真的是图片才放：看开头的几个字节，不听对方说它是什么 */
function isPicture(bytes: Uint8Array): boolean {
  const starts = (...wanted: number[]) => wanted.every((byte, at) => bytes[at] === byte), text = (from: number, to: number) => Buffer.from(bytes.subarray(from, to)).toString("latin1");
  return starts(...PNG) || starts(0xff, 0xd8, 0xff) || text(0, 4) === "GIF8" || (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") || (text(4, 8) === "ftyp" && /^(avif|avis|heic|mif1)/.test(text(8, 12)));
}

/** 这个终端放不了这种图就返回 null */
export function preview(bytes: Uint8Array, name: string, env: NodeJS.ProcessEnv): Picture | null {
  const way = wayOf(env), at = (x: number, y: number) => `\x1b[${y + 1};${x + 1}H`;
  if (!way || !isPicture(bytes)) return null;
  const data = Buffer.from(bytes).toString("base64");
  if (way === "iterm") return { name, hide: "", show: (x, y, width, height) => `\x1b7${at(x, y)}\x1b]1337;File=inline=1;size=${bytes.length};width=${width};height=${height};preserveAspectRatio=1:${data}\x07\x1b8` };
  if (!PNG.every((byte, index) => bytes[index] === byte)) return null;
  // 图的大小写在 PNG 的开头。只给一个方向的格子数，另一个方向终端按比例算
  const head = Buffer.from(bytes.subarray(16, 24)), wide = head.length === 8 ? head.readUInt32BE(0) : 1, high = head.length === 8 ? head.readUInt32BE(4) : 1;
  return {
    name, hide: "\x1b_Ga=d,d=A\x1b\\",
    show: (x, y, width, height) => {
      const size = wide / Math.max(1, high) > width / (height * 2) ? `c=${width}` : `r=${height}`, parts = data.match(/.{1,4096}/g) ?? [];
      return `\x1b7${at(x, y)}${parts.map((part, index) => `\x1b_G${index ? "" : `a=T,f=100,q=2,C=1,${size},`}m=${index < parts.length - 1 ? 1 : 0};${part}\x1b\\`).join("")}\x1b8`;
    },
  };
}
