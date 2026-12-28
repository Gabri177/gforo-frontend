import { Ban, ChartColumn, Eraser, FileX2, Flag, FlagTriangleRight, Heart, IdCard, KeyRound, LayoutGrid, Megaphone, MessagesSquare, PenLine, Pencil, Pin, Palette, Radio, Reply, ShieldCheck, Star, Trash2, UserRoundPen, UsersRound, Award, History, Lock, MicOff } from "lucide-react";
import { BrickIcon } from "@/components/brick/brick-icon";
import type { Icon } from "@/components/ui/mark";
import type { Ability } from "@/lib/abilities";

export const ABILITY_ICONS: Record<Ability, Icon> = {
  post: PenLine, reply: Reply, edit: Pencil, remove: Trash2, like: Heart, chat: MessagesSquare, report: Flag, profile: UserRoundPen,
  featureHere: Pin, lockHere: Lock, removeHere: Eraser,
  featureAny: Star, lockAny: Lock, removeAny: Eraser, reports: FlagTriangleRight, files: FileX2, canvas: Palette, mute: MicOff, people: Ban, accounts: KeyRound, assign: UsersRound, roles: IdCard,
  boards: LayoutGrid, bricks: BrickIcon, titles: Award, announcements: Megaphone, broadcast: Radio, community: ShieldCheck, statistics: ChartColumn, log: History,
};

/** 权力越大颜色越醒目：管全站的红，管板块的紫，普通的绿。 */
export const rankTone = (level: number) => (level <= 1 ? 8 : level === 2 ? 2 : 5);
