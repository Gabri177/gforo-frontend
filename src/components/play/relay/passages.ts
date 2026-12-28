import type { Passage } from "@/lib/play-views";

/** 票从一段挪到另一段，不用等服务器就先改好。 */
export const moveVote = (list: Passage[], from: number | null, to: number | null) =>
  from === to ? list : list.map((passage) => (passage.id === from ? { ...passage, votes: Math.max(0, passage.votes - 1) } : passage.id === to ? { ...passage, votes: passage.votes + 1 } : passage));

/** 投完票，顺序会变，但不能在手底下跳走：见过的留在原来的位置，新来的接在后面。 */
export function keepOrder(list: Passage[], ids: number[]): Passage[] {
  const place = new Map(ids.map((id, index) => [id, index]));
  return [...list].sort((a, b) => (place.get(a.id) ?? ids.length) - (place.get(b.id) ?? ids.length));
}
