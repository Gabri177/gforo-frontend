/** 昵称的长度是后端定的，其余和数据库一致。 */
export const PROFILE_LIMITS = { nickname: 10, headerUrl: 200, bio: 200 };
/** 登录用的名字和密码，后端都要求 6 到 20 个字符。 */
export const NAME_LENGTH = [6, 20] as const;
