import { ApiError } from "@/lib/api/backend";
import { getConnections } from "@/lib/api/connect";
import { getSession } from "@/lib/api/queries";
import type { Arrival } from "@/lib/connect";

/** 最近点过“连上”的那一条。“连接”页开着的时候，隔几秒来看一眼。 */
export async function GET() {
  return Response.json(await latest(), { headers: { "Cache-Control": "no-store" } });
}

async function latest(): Promise<Arrival | null> {
  if (!(await getSession())) return null;
  try {
    const live = (await getConnections()).filter(({ endTime }) => !endTime);
    const newest = live.sort((a, b) => Date.parse(b.approveTime) - Date.parse(a.approveTime))[0];
    return newest ? { id: newest.id, cli: newest.cli, name: newest.name, approveTime: newest.approveTime } : null;
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}
