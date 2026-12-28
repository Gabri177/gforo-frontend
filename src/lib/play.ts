import type { ComponentType } from "react";
import type { Icon } from "@/components/ui/mark";
import type { Author, PlayKind } from "./api/types";
import type { Dictionary, Lang } from "./i18n/dictionaries";

/** 发帖时选的玩法和填的东西。会跟着草稿一起存成 JSON，所以里面只能有字、数字这些。 */
export type PlayDraft = { kind: PlayKind; setting: unknown };

/** 发帖页上的一种玩法。写在 components/play/<玩法>/form.tsx，登记在 components/play/forms.ts。 */
export type PlayForm<S = never> = {
  icon: Icon;
  /** 八种颜色里的哪一种，和帖子里、卡片上的一致 */
  tone: number;
  label: (lang: Lang) => string;
  /** 一句话说明白是干什么的 */
  hint: (lang: Lang) => string;
  /** 能不能用在匿名板块里，和后端 PostPlay.anonymous 一致 */
  anonymous: boolean;
  start: () => S;
  /** 哪里没填好。填好了是 null。草稿里读出来的旧东西也走这里，所以要经得起乱七八糟的内容 */
  check: (setting: S, lang: Lang) => string | null;
  /** 交给后端的样子，不写就原样交 */
  send?: (setting: S) => unknown;
  Editor: ComponentType<{ value: S; onChange: (setting: S) => void; error?: string }>;
};

/** 帖子页上，玩法的每一块都拿得到这些。 */
export type PlayContext<V> = {
  postId: number; view: V;
  /** 没登录是 null */
  userId: number | null;
  /** 正在看的人是不是楼主 */
  isAuthor: boolean;
  /** 没登录时点按钮要去的地方，用法见 PollBox。登录了是 null */
  loginHref: string | null;
  /** 帖子锁了、板块封存了或者自己被禁言了 */
  closed: boolean;
  t: Dictionary; lang: Lang; now: number;
};
export type PlayFloor = { id: number; number: number; author: Author | null; isPostAuthor: boolean; /** 是不是我写的 */ mine: boolean; /** 楼中楼里的回复，number 是它在哪一层 */ nested?: boolean };

/** 帖子页、卡片和通知里的一种玩法。写在 components/play/<玩法>/parts.tsx，登记在 components/play/parts.ts。 */
export type PlayParts<V = never, C = never> = {
  /** 主楼正文下面的那一块 */
  Box?: ComponentType<PlayContext<V>>;
  /** 列表卡片上的小标签 */
  Tag?: ComponentType<{ card: C; t: Dictionary; lang: Lang; now: number }>;
  /** 每层楼名字旁边的小记号，比如站在哪一边 */
  FloorMark?: ComponentType<PlayContext<V> & { floor: PlayFloor }>;
  /** 每层楼下面一排按钮里多出来的，比如采纳 */
  FloorAction?: ComponentType<PlayContext<V> & { floor: PlayFloor }>;
  /** 底部回复框上面的一行，比如“你站在正方” */
  DockHint?: ComponentType<PlayContext<V>>;
  /** 楼主自己删帖前要多说的一句，比如押着的砖会给谁 */
  deleteNote?: (view: V, lang: Lang) => string | null;
  /** 通知里怎么说。title 是后端 PlayNotifier 写的代号，content 是一起存的 JSON。不是自己的就返回 null */
  notice?: (title: string, content: Record<string, unknown>, lang: Lang) => PlayNotice | null;
};
export type PlayNotice = { text: string; quote?: string; icon: Icon; tone?: number; /** 不去帖子，去别的地方时填，见 app/[lang]/notifications/open */ to?: string };
