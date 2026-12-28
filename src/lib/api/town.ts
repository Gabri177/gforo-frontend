import "server-only";
import type { CanvasNow, PixelMark, Town } from "../town/types";
import { ApiError, callBackend } from "./backend";
import { getSession, shared } from "./queries";
import type { PostSummary } from "./types";
import { getVisitor } from "./visitor";

/** 后端自己也是几分钟才算一次。首页的小条和小镇页用的是同一份。 */
export const getTown = (): Promise<Town> => shared("/town", { revalidate: 60 });
/** 打开以后会马上连上推送对一遍，所以这里旧几秒没关系。 */
export const getCanvas = (): Promise<CanvasNow> => shared("/town/canvas", { revalidate: 10 });
export const getMemories = (): Promise<PostSummary[]> => shared("/town/memories", { revalidate: 60 });
export const getPicture = (season: string): Promise<CanvasNow> => callBackend(`/town/canvas/of/${encodeURIComponent(season)}`);

/** 我还要等几秒才能画。没登录、问不到时当作现在就能画，真的画时后端会再看一次。 */
export async function getMyWait(): Promise<number> {
  const session = await getSession();
  if (!session) return 0;
  return callBackend<number>("/town/canvas/wait", { session }).catch((error) => {
    if (error instanceof ApiError) return 0;
    throw error;
  });
}

export const getPixel = async (x: number, y: number): Promise<PixelMark | null> => callBackend(`/town/canvas/pixel/${x}/${y}`, { visitor: await getVisitor() });
