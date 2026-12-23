/** 从哪里点开的：卡片从那里长出来，关掉后焦点也回到那里。 */
export type Source = { x: number; y: number; element: HTMLElement | null };

export const middle = (element: Element) => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

/** 让放在屏幕正中间的卡片从点的地方长出来。手机上从底下涨上来，只用到横的位置。 */
export function growFrom(card: HTMLElement, { x, y }: Source) {
  card.style.transformOrigin = `${x - (innerWidth - card.offsetWidth) / 2}px ${y - (innerHeight - card.offsetHeight) / 2}px`;
}
