import { Ban, ChartColumn, Eraser, FileX2, Flag, FlagTriangleRight, Heart, IdCard, KeyRound, LayoutGrid, Megaphone, MessagesSquare, PenLine, Pencil, Pin, Radio, Reply, ShieldCheck, Star, Trash2, UserRoundPen, UsersRound, Award } from "lucide-react";
import { BrickIcon } from "@/components/brick/brick-icon";
import type { Icon } from "@/components/ui/mark";
import type { Ability } from "@/lib/abilities";

export const ABILITY_ICONS: Record<Ability, Icon> = {
  post: PenLine, reply: Reply, edit: Pencil, remove: Trash2, like: Heart, chat: MessagesSquare, report: Flag, profile: UserRoundPen,
  featureHere: Pin, removeHere: Eraser,
  featureAny: Star, removeAny: Eraser, reports: FlagTriangleRight, files: FileX2, people: Ban, accounts: KeyRound, assign: UsersRound, roles: IdCard,
  boards: LayoutGrid, bricks: BrickIcon, titles: Award, announcements: Megaphone, broadcast: Radio, community: ShieldCheck, statistics: ChartColumn,
};

/** 权力越大颜色越醒目：管全站的红，管板块的紫，普通的绿。 */
export const rankTone = (level: number) => (level <= 1 ? 8 : level === 2 ? 2 : 5);
