/** 用谷歌登录。电脑上开一个小窗口，原来的页面不动；手机上直接过去，再回到原来那一页。 */
export const GOOGLE_PATH = "/auth/google";
/** 小窗口办完后，用它告诉原来的页面。 */
export const GOOGLE_CHANNEL = "gf_google";
/** 从谷歌直接回到原来那一页时，带一句“登录成功”。显示完就删。 */
export const GREETING_COOKIE = "gf_hi";

/** in 登录好了；linked 连上了；closed 自己关掉或取消了。 */
export type GoogleNews = "in" | "linked" | "closed";
export const isGoogleNews = (value: unknown): value is GoogleNews => value === "in" || value === "linked" || value === "closed";

export type GoogleWay = "popup" | "page";
/** link：不登录，只给现在的账号连上谷歌。 */
export const googleHref = ({ way, next, link }: { way?: GoogleWay; next?: string; link?: boolean }) => {
  const query = new URLSearchParams({ ...(way === "popup" && { way }), ...(next && next !== "/" && { next }), ...(link && { link: "1" }) }).toString();
  return query ? `${GOOGLE_PATH}?${query}` : GOOGLE_PATH;
};
