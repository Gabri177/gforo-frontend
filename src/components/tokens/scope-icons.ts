import { Bell, BookOpen, FileUp, Heart, MessagesSquare, PencilLine, type LucideIcon } from "lucide-react";
import type { Scope } from "@/lib/tokens";

/** 每一样能做的事的图标和颜色 */
export const SCOPE_ICONS: Record<Scope, [LucideIcon, number]> = { read: [BookOpen, 7], post: [PencilLine, 3], message: [MessagesSquare, 1], react: [Heart, 4], upload: [FileUp, 2], notify: [Bell, 5] };
