import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/api/queries";
import type { CurrentUser } from "@/lib/api/types";
import { can } from "@/lib/permissions";

/** 没登录就去登录，没有权限时返回 null。真正的检查在后端。 */
export async function allowed(permission: string | readonly string[], path: string): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${path}`);
  return can(user, permission) ? user : null;
}
