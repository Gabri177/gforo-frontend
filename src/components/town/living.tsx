"use client";

import { useRef, type ComponentProps } from "react";
import { useAwake } from "./use-awake";
import { useHour } from "./use-hour";

/** 天色跟着时间变，看不见时停住不动。里面画什么由服务端定。 */
export function Living(props: ComponentProps<"div">) {
  const element = useRef<HTMLDivElement>(null);
  useHour();
  return <div ref={element} data-awake={useAwake(element) || undefined} {...props} />;
}
