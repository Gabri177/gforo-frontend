"use client";

import { useEffect } from "react";
import { rememberPost } from "@/lib/reading";

/** 记下看过这个帖子，在别处引用时先列出来。 */
export function SeenPost({ id }: { id: number }) {
  useEffect(() => rememberPost(id), [id]);
  return null;
}
