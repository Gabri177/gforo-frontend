import type { NextRequest } from "next/server";
import { installer } from "@/lib/api/cli";

/** Windows：irm 网站/install.ps1 | iex */
export const GET = (request: NextRequest) => installer(request.headers, "install.ps1");
