import type { Lang } from "../dictionaries";

/**
 * 一个功能自己的字放在自己的文件里，两种语言写在一起，少写一种就会报错。
 * 用的时候：服务端 words[lang]，浏览器里 words[useLang()]。大家都要用的字才放进 dictionaries.ts。
 */
export type Words<T> = Record<Lang, T>;
export const words = <T,>(zh: T, en: NoInfer<T>): Words<T> => ({ zh, en });
