/** 称号的图案。自带的在 public/badges 里，管理员也可以上传自己的图。 */
export const EFFECTS = ["rise", "shine", "beat", "twinkle", "flicker", "flash", "swing", "bounce", "none"] as const;
export type Effect = (typeof EFFECTS)[number];

/** 每个图案配一种合适的动效：楼从地上盖起来，心会跳，火苗会晃。前面这一组是楼，给等级用。 */
const LEVELS = { sprout: "rise", bricks: "rise", cottage: "rise", townhouse: "rise", crane: "rise", tower: "rise", pagoda: "rise", tent: "rise", lighthouse: "flash", castle: "rise" } satisfies Record<string, Effect>;
const AWARDS = {
  star: "twinkle", heart: "beat", trophy: "shine", camera: "flash", flame: "flicker", bulb: "flash", pen: "swing", ladybug: "swing", chat: "bounce",
  sun: "twinkle", moon: "swing", gift: "bounce", shield: "shine", bolt: "flash", crown: "shine", book: "bounce", music: "swing", paw: "bounce",
  // 盖到第 100、666、1000 层
  roof: "rise", sixes: "shine", clouds: "twinkle",
  orb: "shine", comet: "flash", flag: "swing", summit: "rise",
} satisfies Record<string, Effect>;
const NATURAL: Record<string, Effect> = { ...LEVELS, ...AWARDS };

const urls = (names: object) => Object.keys(names).map((name) => `/badges/${name}.svg`);
export const LEVEL_BADGES = urls(LEVELS);
export const AWARD_BADGES = urls(AWARDS);
/** 没有图案，或者图打不开时用的。 */
export const spareBadge = (level: boolean) => (level ? "/badges/cottage.svg" : "/badges/star.svg");

export type BadgeArt = { iconUrl: string | null; effect: string | null };
export const badgeName = (url: string | null) => /^\/badges\/([a-z]+)\.svg$/.exec(url ?? "")?.[1] ?? null;
/** 按图案该配哪一种。上传的图不知道画的是什么，就闪一下光。 */
export const naturalEffect = (iconUrl: string | null): Effect => NATURAL[badgeName(iconUrl) ?? ""] ?? "shine";
export const effectOf = ({ iconUrl, effect }: BadgeArt): Effect => EFFECTS.find((known) => known === effect) ?? naturalEffect(iconUrl);
