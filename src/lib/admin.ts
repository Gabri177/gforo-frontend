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

/** 禁言多久，小时。 */
export const MUTE_HOURS = [1, 24, 72, 168, 720] as const;
export const MUTE_REASON_MAX = 200;
export const LOG_KINDS = ["CONTENT", "PEOPLE", "SITE"] as const;

/** 后台的菜单按这几组排。新加一页时写上属于哪一组。 */
export const ADMIN_GROUPS = ["daily", "people", "content", "settings"] as const;
export const ADMIN_SECTIONS = [
  { key: "overview", group: "daily", href: "/admin", permission: "statistics:weekly-activity" },
  { key: "reports", group: "daily", href: "/admin/reports", permission: "report:info:any" },
  { key: "replies", group: "daily", href: "/admin/replies", permission: ["comment:info:any", "comment:info:board"] },
  { key: "deleted", group: "daily", href: "/admin/deleted", permission: ["post:delete:any", "post:delete:board", "comment:delete:any", "comment:delete:board"] },
  { key: "log", group: "daily", href: "/admin/log", permission: "log:info:any" },
  { key: "users", group: "people", href: "/admin/users", permission: "user:info:any" },
  { key: "roles", group: "people", href: "/admin/roles", permission: "permission:role-detail:any" },
  { key: "titles", group: "people", href: "/admin/titles", permission: "title:list:any" },
  { key: "bricks", group: "people", href: "/admin/bricks", permission: "brick:grant:any" },
  { key: "boards", group: "content", href: "/admin/boards", permission: "board:detail:any" },
  { key: "announcements", group: "content", href: "/admin/announcements", permission: "carousel:update:any" },
  { key: "community", group: "content", href: "/admin/community", permission: "community:manage:any" },
  { key: "broadcast", group: "content", href: "/admin/broadcast", permission: "sys-notification:publish:any" },
  { key: "site", group: "settings", href: "/admin/settings/site", permission: "system:site:any" },
  { key: "uploads", group: "settings", href: "/admin/uploads", permission: "system:upload:any" },
  { key: "mail", group: "settings", href: "/admin/settings/mail", permission: "system:mail:any" },
  { key: "google", group: "settings", href: "/admin/settings/google", permission: "system:login:any" },
  { key: "connect", group: "settings", href: "/admin/settings/connect", permission: "system:connect:any" },
  { key: "ai", group: "settings", href: "/admin/settings/ai", permission: "system:ai:any" },
] as const;
