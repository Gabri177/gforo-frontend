import type { Dictionary } from "./i18n/dictionaries";

export const MEMBER_ROLE = "ROLE_USER";
export const ROLE_LIMITS = { name: 20, description: 100 };
/** 自带的身份在数据库里是代号，显示时换成看得懂的名字；自己建的就用建的时候写的。 */
export const roleName = (t: Dictionary, name: string) => (Object.hasOwn(t.admin.role, name) ? t.admin.role[name] : name);
export const roleNote = (t: Dictionary, { name, description }: { name: string; description: string | null }) => (Object.hasOwn(t.admin.roleHint, name) ? t.admin.roleHint[name] : description ?? "");
export const USER_STATUS = { closed: 0, normal: 1, disabled: 2 } as const;

/** 和后端、数据库里的长度一致。 */
export const REPORT_LIMITS = { reason: 300, note: 300 };
export const BROADCAST_LIMITS = { title: 50, content: 1000 };

export const ADMIN_SECTIONS = [
  { key: "overview", href: "/admin", permission: "statistics:weekly-activity" },
  { key: "reports", href: "/admin/reports", permission: "report:info:any" },
  { key: "users", href: "/admin/users", permission: "user:info:any" },
  { key: "roles", href: "/admin/roles", permission: "permission:role-detail:any" },
  { key: "replies", href: "/admin/replies", permission: ["comment:info:any", "comment:info:board"] },
  { key: "bricks", href: "/admin/bricks", permission: "brick:grant:any" },
  { key: "titles", href: "/admin/titles", permission: "title:list:any" },
  { key: "boards", href: "/admin/boards", permission: "board:detail:any" },
  { key: "announcements", href: "/admin/announcements", permission: "carousel:update:any" },
  { key: "community", href: "/admin/community", permission: "community:manage:any" },
  { key: "broadcast", href: "/admin/broadcast", permission: "sys-notification:publish:any" },
  { key: "mail", href: "/admin/settings/mail", permission: "system:mail:any" },
  { key: "google", href: "/admin/settings/google", permission: "system:login:any" },
] as const;
