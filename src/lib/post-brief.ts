import { displayName, knownId, type PostSummary } from "./api/types";
import { firstPicture } from "./files";
import { toPlainText } from "./utils";

/** 引用到的帖子。null 是已经看不到了；没有这一条是还不知道（没取到）。 */
export type Briefs = ReadonlyMap<number, PostBrief | null>;

/** 提到一个帖子时，小卡片上要显示的。 */
export type PostBrief = {
  id: number; title: string; excerpt: string;
  author: string; authorId: number | null; avatar: string | null;
  board: { id: number; name: string } | null;
  replies: number; likes: number;
  picture: string | null;
};

type Names = { boards: { id: number; name: string }[]; deletedUser: string };

export const toBrief = ({ discussPosts: post, user, commentCount, likeCount }: PostSummary, { boards, deletedUser }: Names): PostBrief => {
  const board = boards.find(({ id }) => id === post.boardId);
  return {
    id: post.id, title: post.title, excerpt: toPlainText(post.content, 120),
    author: displayName(user, deletedUser), authorId: knownId(user), avatar: user?.headerUrl ?? null,
    board: board ? { id: board.id, name: board.name } : null,
    replies: commentCount, likes: likeCount, picture: firstPicture(post.content),
  };
};

const POST_LINK = /^(?:https?:\/\/[^/\s]+)?(?:\/(?:zh|en))?\/post\/(\d{1,15})(?:[/?#]\S*)?$/i;
/** 贴进来的是帖子链接，或者就是帖子的数字时，取出是哪一个。 */
export const postIdIn = (text: string) => {
  const id = Number(POST_LINK.exec(text)?.[1] ?? (/^\d{1,15}$/.test(text) ? text : 0));
  return id > 0 ? id : null;
};
