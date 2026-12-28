import { STREAM_HEADERS } from "@/lib/api/backend";
import { canvasNow, watchCanvas } from "@/lib/api/canvas-live";
import { eventStream } from "@/lib/api/upstream";

/**
 * 画布上有人画了，推给正在看的浏览器（SSE）。canvas 和 version 是浏览器手里的那一张：
 * 一样新时 sync 只报个到，不一样时把整张送过去。painted 和 wiped 是之后的变化。
 */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const mine = `${query.get("canvas")}.${query.get("version")}`;
  let first = true;
  return eventStream(request, STREAM_HEADERS, (send, signal) => void watchCanvas({
    sync: () => {
      const now = canvasNow();
      if (now) send("sync", first && mine === `${now.id}.${now.version}` ? null : { id: now.id, season: now.season, version: now.version, painted: now.painted, pixels: now.pixels });
      first = false;
    },
    painted: (x, y, colour) => send("painted", [x, y, colour]),
    wiped: (rect) => send("wiped", rect),
  }, signal));
}
