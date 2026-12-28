import { ApiError, CODE } from "@/lib/api/backend";
import { getCanvas, getPicture } from "@/lib/api/town";
import { toPng } from "@/lib/town/png";
import { unpack } from "@/lib/town/pixels";

/** 画完的一张，存成图片，放大到能拿去当壁纸。过去的月份不会再变，可以一直留着；这个月的还在画，过一会儿就要重新取。 */
export async function GET(_: Request, { params }: RouteContext<"/[lang]/town/picture/[season]">) {
  const { season } = await params;
  if (!/^\d{4}-\d{2}$/.test(season)) return new Response(null, { status: 404 });
  try {
    const [picture, now] = await Promise.all([getPicture(season), getCanvas()]);
    const cache = season === now.season ? "public, max-age=60" : "public, max-age=31536000, immutable";
    return new Response(toPng(unpack(picture.pixels)), { headers: { "Content-Type": "image/png", "Cache-Control": cache } });
  } catch (error) {
    if (error instanceof ApiError) return new Response(null, { status: error.code === CODE.unreachable ? 503 : 404 });
    throw error;
  }
}
