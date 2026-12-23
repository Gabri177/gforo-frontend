import { useSyncExternalStore } from "react";

const never = () => () => {};

/** 这一块在浏览器里接手之后才是 true。只有浏览器知道的东西等它为 true 再显示，否则和服务器给的页面对不上。 */
export const useInBrowser = () => useSyncExternalStore(never, () => true, () => false);
