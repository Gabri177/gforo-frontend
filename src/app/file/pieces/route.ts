import type { NextRequest } from "next/server";
import { relay } from "@/lib/api/relay";

/** 开始一块一块地传一个大文件。 */
export async function POST(request: NextRequest) {
  return relay("/file/pieces", { method: "POST", headers: { "Content-Type": "application/json" }, body: await request.text(), signal: request.signal });
}
