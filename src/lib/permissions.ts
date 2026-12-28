import type { CurrentUser } from "./api/types";

type User = CurrentUser | null;

/** 只决定界面上显示哪些按钮，真正的权限检查在后端。给几个时，有一个就行。 */
export const can = (user: User, permission: string | readonly string[]) => user !== null && [permission].flat().some((code) => user.permissions.includes(code));

function canModerate(user: User, action: "post:delete" | "comment:delete" | "post:change-type", boardId: number | null) {
  if (can(user, `${action}:any`)) return true;
  return can(user, `${action}:board`) && boardId !== null && (user?.boardIds.includes(boardId) ?? false);
}

export function ownership(user: User, kind: "post" | "comment", authorId: number | null, boardId: number | null) {
  const isOwn = user !== null && user.id === authorId;
  return {
    isOwn,
    canEdit: isOwn && can(user, `${kind}:update:own`),
    canDelete: isOwn ? can(user, `${kind}:delete:own`) : canModerate(user, `${kind}:delete`, boardId),
    /** 置顶和设为精华 */
    canFeature: kind === "post" && canModerate(user, "post:change-type", boardId),
    canReport: user !== null && !isOwn && can(user, "report:submit:own"),
  };
}
