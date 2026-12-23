import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/backend";
import { findTopics } from "@/lib/api/queries";

/** 写 # 时可以选的话题。还没打字时，列出热门的。 */
export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 30);
  try {
    return Response.json(await findTopics(query));
  } catch (error) {
    if (error instanceof ApiError) return Response.json([]);
    throw error;
  }
}
