export type VideoLink = { site: "bilibili" | "youtube"; player: string; color: string; tall?: boolean };

/** 认得出的视频网址，可以在帖子里直接放。认不出就是 null，按普通链接显示。 */
export function videoLink(address: string): VideoLink | null {
  if (!URL.canParse(address)) return null;
  const { hostname, pathname, searchParams } = new URL(address);
  const host = hostname.replace(/^(?:www|m)\./, "");
  if (host === "bilibili.com") {
    const id = /^\/video\/(BV[0-9A-Za-z]{10})\/?$/.exec(pathname)?.[1];
    const part = Number(searchParams.get("p")) || 1;
    return id ? { site: "bilibili", player: `https://player.bilibili.com/player.html?bvid=${id}&p=${Math.trunc(part)}&autoplay=1&danmaku=0`, color: "#fb7299" } : null;
  }
  const short = /^\/shorts\/([\w-]{11})\/?$/.exec(pathname)?.[1];
  const id = host === "youtu.be" ? pathname.slice(1) : host === "youtube.com" ? (pathname === "/watch" ? searchParams.get("v") : short) : null;
  return id && /^[\w-]{11}$/.test(id) ? { site: "youtube", player: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`, color: "#e62117", tall: short !== undefined } : null;
}
