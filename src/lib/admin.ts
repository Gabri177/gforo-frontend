/** 和数据库里的四种身份一致，数字越靠后权限越大。站长只能在数据库里定，页面上改不了。 */
export const ROLE_IDS = { user: 1, moderator: 2, admin: 3 } as const;
export type RoleKey = keyof typeof ROLE_IDS;
export const ROLE_NAMES = { ROLE_USER: "user", ROLE_BOARD: "moderator", ROLE_ADMIN: "admin" } as const;
export const USER_STATUS = { closed: 0, normal: 1, disabled: 2 } as const;

/** 和后端、数据库里的长度一致。 */
export const REPORT_LIMITS = { reason: 300, note: 300 };
export const BROADCAST_LIMITS = { title: 50, content: 1000 };

export const ADMIN_SECTIONS = [
  { key: "overview", href: "/admin", permission: "statistics:weekly-activity" },
  { key: "reports", href: "/admin/reports", permission: "report:info:any" },
  { key: "users", href: "/admin/users", permission: "user:info:any" },
  { key: "bricks", href: "/admin/bricks", permission: "brick:grant:any" },
  { key: "titles", href: "/admin/titles", permission: "title:list:any" },
  { key: "boards", href: "/admin/boards", permission: "board:detail:any" },
  { key: "announcements", href: "/admin/announcements", permission: "carousel:update:any" },
  { key: "community", href: "/admin/community", permission: "community:manage:any" },
  { key: "broadcast", href: "/admin/broadcast", permission: "sys-notification:publish:any" },
  { key: "mail", href: "/admin/settings/mail", permission: "system:mail:any" },
] as const;
