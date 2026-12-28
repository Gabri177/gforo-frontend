import { ApiError, callBackend } from "@/lib/api/backend";
import type { Score } from "@/lib/debate";

/** 辩论开着的页面隔一会儿来问现在几比几，水面跟着动。查不到就是 null，页面保留上次的。 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,15}$/.test(id)) return Response.json(null);
  try {
    return Response.json(await callBackend<Score>(`/play/debate/${id}`));
  } catch (error) {
    if (error instanceof ApiError) return Response.json(null);
    throw error;
  }
}
