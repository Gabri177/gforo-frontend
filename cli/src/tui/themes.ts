import type { Look } from "./engine/style.ts";

/** 主题里的颜色按用处取名。都是同一家的：底色很深（或很浅），只有一种亮色，提醒用另一种。 */
export type Palette = {
  /** 底色、选中的那行、浮在上面的（菜单、代码） */
  bg: number; selected: number; raised: number;
  /** 正文、次要的、只是装饰的 */
  ink: number; muted: number; faint: number;
  /** 最重要的那个，和它上面的字 */
  accent: number; onAccent: number;
  /** 有新的、好了、不行 */
  fresh: number; good: number; bad: number;
  link: number;
  /** 每个人固定一种颜色，光靠颜色分不出的时候还有名字 */
  people: readonly number[];
};
export type ThemeName = "phosphor" | "amber" | "ice" | "water" | "paper";
export type Theme = {
  name: ThemeName; dark: boolean; colors: Palette;
  /** 只有 16 种颜色时用终端自己的哪几种，底色也用终端自己的 */
  plain: { accent: number; fresh: number; good: number; bad: number; link: number; people: readonly number[] };
};

export const THEMES: readonly Theme[] = [
  {
    name: "phosphor", dark: true,
    colors: { bg: 0x06100b, selected: 0x10301d, raised: 0x0c2015, ink: 0xb9efc6, muted: 0x6fb585, faint: 0x2f6b45, accent: 0x4dff8f, onAccent: 0x04140a, fresh: 0xffd86b, good: 0x4dff8f, bad: 0xff9c82, link: 0x8fe9ff,
      people: [0x7dffb0, 0xd4f56a, 0x5be3c6, 0xa8f0a0, 0xe9e59a, 0x7fe0e8, 0x9bff6e, 0xc7f7d8] },
    plain: { accent: 92, fresh: 93, good: 92, bad: 91, link: 96, people: [32, 36, 33, 92, 96, 93] },
  },
  {
    name: "amber", dark: true,
    colors: { bg: 0x120b03, selected: 0x3a2407, raised: 0x231604, ink: 0xffd9a0, muted: 0xc4924e, faint: 0x74501f, accent: 0xffb000, onAccent: 0x1a0f00, fresh: 0x8fe3ff, good: 0xd9e86a, bad: 0xff9a7a, link: 0x9fd8ff,
      people: [0xffc65c, 0xffe28a, 0xf7a86b, 0xe8d06a, 0xffd0a8, 0xd8c08a, 0xffb98a, 0xf3e6b0] },
    plain: { accent: 93, fresh: 96, good: 92, bad: 91, link: 96, people: [33, 93, 31, 32, 91, 35] },
  },
  {
    name: "ice", dark: true,
    colors: { bg: 0x071018, selected: 0x12314a, raised: 0x0d2030, ink: 0xd3e9f7, muted: 0x82abc6, faint: 0x34607d, accent: 0x6fd3ff, onAccent: 0x04131d, fresh: 0xffd27a, good: 0x8ff0cf, bad: 0xffa3a3, link: 0xa9c6ff,
      people: [0x8fdcff, 0xb9c8ff, 0x7ff0e0, 0xd5b8ff, 0xa8e6ff, 0xc9e88f, 0xffc6d9, 0x9fd0e8] },
    plain: { accent: 96, fresh: 93, good: 92, bad: 91, link: 94, people: [36, 94, 32, 95, 96, 92] },
  },
  {
    // 和网站的深色一样：黑里带一点绿，信号黄
    name: "water", dark: true,
    colors: { bg: 0x0f100e, selected: 0x33352c, raised: 0x20221d, ink: 0xeeeee9, muted: 0xa0a399, faint: 0x55584e, accent: 0xffd02b, onAccent: 0x191a17, fresh: 0xffd02b, good: 0x69d293, bad: 0xff8d80, link: 0x8fb6ff,
      people: [0x52d1c1, 0xff9b6b, 0x8fb0ff, 0xff8fc4, 0x86d780, 0xc0a5ff, 0x6cc8f0, 0xff9d9d] },
    plain: { accent: 93, fresh: 93, good: 92, bad: 91, link: 94, people: [36, 33, 94, 95, 32, 96] },
  },
  {
    name: "paper", dark: false,
    colors: { bg: 0xf4f4f1, selected: 0xe2dfc6, raised: 0xe9e9e3, ink: 0x191a17, muted: 0x5c5e56, faint: 0xa9aba1, accent: 0x6a4600, onAccent: 0xffffff, fresh: 0x8c2a00, good: 0x166a3a, bad: 0xb3241d, link: 0x0f3f98,
      people: [0x07665b, 0x8f2a08, 0x1f3f98, 0x9c1a58, 0x235c20, 0x5a2eb0, 0x0a5f85, 0xa82626] },
    plain: { accent: 34, fresh: 31, good: 32, bad: 31, link: 34, people: [36, 31, 34, 35, 32, 30] },
  },
];
export const themeOf = (name: string | undefined, dark = true): Theme => THEMES.find((theme) => theme.name === name) ?? THEMES.find((theme) => theme.name === (dark ? "phosphor" : "paper")) ?? THEMES[0];

export type Role = "ink" | "muted" | "faint" | "accent" | "fresh" | "good" | "bad" | "link";
export type On = "bg" | "selected" | "raised" | "accent";
type Extra = Pick<Look, "bold" | "italic" | "underline" | "strike">;

/** 这个用处、放在哪种底上，该是什么样子。颜色少的终端靠粗、淡、反白来分。 */
export function lookIn(theme: Theme, role: Role, on: On = "bg", extra: Extra = {}): Look {
  const { colors, plain } = theme;
  const look: Look = { ...extra, fg: on === "accent" ? colors.onAccent : colors[role], bg: colors[on] };
  if (on === "accent" || on === "selected") look.reverse = true;
  else if (role === "faint" || role === "muted") look.faint = role === "faint";
  if (on !== "accent" && on !== "selected" && role !== "ink" && role !== "muted" && role !== "faint") look.ansi = plain[role];
  if (on === "accent") look.bold = true;
  return look;
}
export function personLook(theme: Theme, seed: number, on: On = "bg", extra: Extra = {}): Look {
  const { people } = theme.colors, plain = theme.plain.people, at = Math.abs(Math.trunc(seed));
  return { ...lookIn(theme, "ink", on, extra), fg: people[at % people.length], ...(on === "selected" ? {} : { ansi: plain[at % plain.length] }) };
}
