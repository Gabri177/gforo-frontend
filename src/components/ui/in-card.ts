"use client";

import { createContext } from "react";

/** 就地打开的卡片里面是 true，见 here-card.tsx。这时链接用 replace：打开卡片时记的那一步历史由新的一页接替，返回时不用多按一次。 */
export const InCard = createContext(false);
