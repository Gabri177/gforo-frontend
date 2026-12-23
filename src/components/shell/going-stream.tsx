"use client";

import { useFormStatus } from "react-dom";
import { useGoing, useLate } from "@/lib/going";

/** 点了链接、下一页还在路上时，顶部的边上有水流过去。 */
export function GoingStream() {
  return useLate() ? <span aria-hidden className="stream" /> : null;
}

/** 放在搜索框里：按了搜索、结果还没到时也算在路上。 */
export function FormGoing() {
  useGoing(useFormStatus().pending);
  return null;
}
