/** 自带的头像，图在 public/avatars 里，后端只存地址。 */
export const AVATAR_COUNT = 48;
export const avatarUrl = (number: number) => `/avatars/${number}.svg`;
export const randomAvatar = () => 1 + Math.floor(Math.random() * AVATAR_COUNT);

const OWN = /^\/avatars\/([1-9]\d?)\.svg(?:#anon)?$/;
/** 匿名板块里借用的头像，显示时罩上一层夜色，免得当成真的用这个头像的人 */
export const isBorrowed = (url: string | null | undefined) => url?.endsWith("#anon") ?? false;
/** 旧前端给的默认头像。同一个地址总是换成同一张新的，不用改数据库。 */
const OLD = /^https:\/\/api\.dicebear\.com\/.*[?&]seed=([^&]*)/;

/** 这个地址是第几号头像，不是自带的就是 null。 */
export function avatarNumber(url: string): number | null {
  const number = Number(OWN.exec(url)?.[1]);
  if (number) return number <= AVATAR_COUNT ? number : null;
  const seed = OLD.exec(url)?.[1];
  if (seed === undefined) return null;
  const old = /^avatar(\d+)$/.exec(seed)?.[1] ?? [...seed].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 9973, 7);
  return (Number(old) % AVATAR_COUNT) + 1;
}
