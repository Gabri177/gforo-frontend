import type { NextRequest } from "next/server";
import { relay } from "@/lib/api/relay";

/** 我现在能传多大的文件。选了大文件，先问一下再传。 */
export const GET = (request: NextRequest) => relay("/file/limits", { signal: request.signal });
