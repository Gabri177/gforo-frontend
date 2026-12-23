/** 和数据库里的长度一致。 */
export const ANNOUNCEMENT_LIMITS = { title: 100, description: 500, imageUrl: 255, targetUrl: 255 };
/** 站内页面以 / 开头，别的网站写完整网址。 */
export const isTarget = (value: string) => /^\/(?!\/)/.test(value) || (/^https?:\/\//i.test(value) && URL.canParse(value));
