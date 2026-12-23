import type { BadgeArt } from "./badges";

/** 称号显示在名字旁边。有两种：等级，经验到了自动得到；奖励，由管理员发。 */
export type OwnTitle = { id: number; name: string; description: string | null; conditionType: string; conditionValue: number | null; /** 有了它，单个文件最大能传多少 MB */ fileMb: number | null } & BadgeArt;
export type ManagedTitle = OwnTitle & { /** 1 是自带的，不能删 */ buildin: number; holders: number };
export type TitlePerson = { id: number; username: string; nickname: string | null; headerUrl: string | null; owned: boolean; wearing: boolean; gainTime: string | null };

/** 和后端一致。 */
export const TITLE_LIMITS = { name: 20, description: 100, exp: 1_000_000, iconUrl: 200, /** 和后端 gforo.files.max-file-mb 一致 */ fileMb: 1024 };
export const isLevel = ({ conditionType }: Pick<OwnTitle, "conditionType">) => conditionType === "exp";
/** 选了不戴称号。 */
export const WEAR_NOTHING = 0;
