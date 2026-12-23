"use client";

import { useEffect } from "react";
import { rememberBoard } from "@/lib/boards";

/** 进过的板块记在浏览器里，首页和发帖时排在前面。 */
export function RememberBoard({ id }: { id: number }) {
  useEffect(() => rememberBoard(id), [id]);
  return null;
}
