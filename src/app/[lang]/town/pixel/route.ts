import { ApiError } from "@/lib/api/backend";
import { getPixel } from "@/lib/api/town";
import { SIDE } from "@/lib/town/pixels";

/** 这一格是谁画的。 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const [x, y] = ["x", "y"].map((key) => Number(query.get(key) ?? NaN));
  if (![x, y].every((value) => Number.isInteger(value) && value >= 0 && value < SIDE)) return new Response(null, { status: 400 });
  try {
    return Response.json(await getPixel(x, y));
  } catch (error) {
    if (error instanceof ApiError) return new Response(null, { status: 503 });
    throw error;
  }
}
