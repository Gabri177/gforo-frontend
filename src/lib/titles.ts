import type { BadgeArt } from "./badges";
import type { UploadSize } from "./uploads";

/** 称号显示在名字旁边。有两种：等级，经验到了自动得到；奖励，由管理员发。 */
export type OwnTitle = { id: number; name: string; description: string | null; conditionType: string; conditionValue: number | null } & BadgeArt & /** 有了它能传多大。等级是这一级实际能传的，空着的已经跟上低一级了；别的称号空着就是不加 */ UploadSize;
export type ManagedTitle = OwnTitle & { /** 1 是自带的，不能删 */ buildin: number; holders: number };
export type TitlePerson = { id: number; username: string; nickname: string | null; headerUrl: string | null; owned: boolean; wearing: boolean; gainTime: string | null };

/** 还没得到的自动徽章，做到多少了。 */
export type Goal = { title: OwnTitle; now: number };

/** 和后端一致。 */
export const TITLE_LIMITS = { name: 20, description: 100, exp: 1_000_000, iconUrl: 200 };
export const isLevel = ({ conditionType }: Pick<OwnTitle, "conditionType">) => conditionType === "exp";
/** 选了不戴称号。 */
export const WEAR_NOTHING = 0;
