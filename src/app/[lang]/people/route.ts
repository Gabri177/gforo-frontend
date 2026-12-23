import type { NextRequest } from "next/server";
import { ApiError, callBackend } from "@/lib/api/backend";
import { searchPeople } from "@/lib/api/chat";
import { getCurrentUser, getSession } from "@/lib/api/queries";
import type { People } from "@/lib/api/types";

/** 写 @ 时可以选的人。还没打字时，列出自己关注的人。 */
export async function GET(request: NextRequest) {
  const me = await getCurrentUser();
  if (!me) return Response.json([]);
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 20);
  try {
    const people = query ? await searchPeople(query) : (await callBackend<People>(`/follow/${me.id}/following?currentPage=1&pageSize=12`, { session: await getSession() })).users;
    return Response.json(people.filter(({ id }) => id !== me.id).map(({ id, username, nickname, headerUrl }) => ({ id, username, nickname, headerUrl })));
  } catch (error) {
    if (error instanceof ApiError) return Response.json([]);
    throw error;
  }
}
