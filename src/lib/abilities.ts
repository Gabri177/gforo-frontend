/**
 * 一种身份能做什么。后端有七十多个权限，这里合成看得懂的几件事，一个开关管几个权限。
 * 后端加了新权限，要在这里归到一件事里，不然页面上勾不到。
 */
export const ABILITIES = [
  { key: "post", group: "daily", codes: ["post:publish"] },
  { key: "reply", group: "daily", codes: ["comment:publish:topost", "comment:publish:tocomment"] },
  { key: "edit", group: "daily", codes: ["post:update:own", "comment:update:own"] },
  { key: "remove", group: "daily", codes: ["post:delete:own", "comment:delete:own"] },
  { key: "like", group: "daily", codes: ["like:post", "like:comment"] },
  { key: "chat", group: "daily", codes: ["chat:sessions:own", "chat:session-message:own", "chat:session-init:own", "chat:session-delete:own", "chat:session-search:own", "chat:user-search:own"] },
  { key: "report", group: "daily", codes: ["report:submit:own"] },
  { key: "profile", group: "daily", codes: ["user:update-info:own", "user:username-change:own", "user:password:change:own", "title:update:own"] },
  { key: "featureHere", group: "board", codes: ["post:change-type:board"] },
  { key: "lockHere", group: "board", codes: ["post:lock:board"] },
  { key: "removeHere", group: "board", codes: ["post:delete:board", "comment:delete:board", "comment:info:board"] },
  { key: "featureAny", group: "site", codes: ["post:change-type:any"] },
  { key: "lockAny", group: "site", codes: ["post:lock:any"] },
  { key: "removeAny", group: "site", codes: ["post:delete:any", "comment:delete:any", "comment:info:any"] },
  { key: "reports", group: "site", codes: ["report:info:any", "report:handle:any", "post:delete:any", "comment:delete:any"] },
  { key: "canvas", group: "site", codes: ["town:canvas:wipe:any"] },
  { key: "files", group: "site", codes: ["file:delete:any"] },
  { key: "mute", group: "site", codes: ["user:info:any", "user:mute:any"] },
  { key: "people", group: "site", codes: ["user:info:any", "user:disable:any", "user:activate:any", "user:logout:any"] },
  { key: "accounts", group: "site", codes: ["user:info:any", "user:password:change:any", "user:delete:any", "user:activate:any"] },
  { key: "assign", group: "site", codes: ["user:info:any", "permission:role-detail:any", "permission:update-user-role:any"] },
  { key: "roles", group: "site", codes: ["permission:role-detail:any", "permission:add-role-permission:any", "permission:update-role-permission:any", "permission:delete-role:any"] },
  { key: "boards", group: "site", codes: ["board:detail:any", "board:add:any", "board:update:any", "board:proposal:any"] },
  { key: "bricks", group: "site", codes: ["user:info:any", "brick:grant:any"] },
  { key: "titles", group: "site", codes: ["title:list:any", "title:add:any", "title:update:any", "title:delete:any", "title:grant:any", "title:user-info:any"] },
  { key: "announcements", group: "site", codes: ["carousel:add:any", "carousel:update:any", "carousel:delete:any"] },
  { key: "broadcast", group: "site", codes: ["sys-notification:info:any", "sys-notification:publish:any", "sys-notification:modify:any", "sys-notification:delete:any"] },
  { key: "community", group: "site", codes: ["community:manage:any"] },
  { key: "statistics", group: "site", codes: ["statistics:weekly-activity", "statistics:monthly-registration"] },
  { key: "log", group: "site", codes: ["log:info:any"] },
] as const satisfies readonly { key: string; group: "daily" | "board" | "site"; codes: readonly string[] }[];

export type Ability = (typeof ABILITIES)[number]["key"];
export type AbilityGroup = (typeof ABILITIES)[number]["group"];
export const ABILITY_GROUPS: AbilityGroup[] = ["daily", "board", "site"];

const codesOf = (keys: Iterable<Ability>) => {
  const wanted = new Set(keys);
  return new Set<string>(ABILITIES.flatMap(({ key, codes }) => (wanted.has(key) ? codes : [])));
};

/** 这些权限合起来能做哪几件事。一件事的权限要全都有才算。 */
export const abilitiesIn = (codes: Iterable<string>): Ability[] => {
  const has = new Set(codes);
  return ABILITIES.filter((ability) => ability.codes.every((code) => has.has(code))).map(({ key }) => key);
};

/** 勾完以后该有哪些权限。原来有、但凑不成一件事的，照样留着。 */
export function codesAfter(before: string[], chosen: Iterable<Ability>): string[] {
  const covered = codesOf(abilitiesIn(before));
  return [...new Set([...before.filter((code) => !covered.has(code)), ...codesOf(chosen)])];
}

/** 要选管哪些板块的身份：有只在自己板块里才能用的权限。 */
export const needsBoards = (codes: string[]) => codes.some((code) => code.endsWith(":board"));
