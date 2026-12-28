import type { User } from "../core/index.ts";
import { aliasName } from "../../../src/lib/alias.ts";
import { bold, dim, show, type Shown } from "../text/style.ts";
import { lang, w } from "../text/words.ts";

/** 匿名的显示代号，和网站上同一个帖子里的一样 */
export const nameOf = (user: User | null): string => (!user ? w.system : user.anonymous ? aliasName(user.alias ?? -1, lang) : user.name || user.username || w.someone);
/** 名字后面带上用户名，找人、确认是谁的时候用 */
export const fullName = (user: User): Shown => show`${bold(nameOf(user))}${user.name && user.username ? show` ${dim(`@${user.username}`)}` : null}`;
