import { clean as wash } from "../../text/safe.ts";

/**
 * 别人写的字一律不可信。控制符、方向开关这些由 text/safe.ts 拿掉；
 * 在格子里画还要多拿掉几样：有的终端里会自己占地方的、或者完全看不见的。真正写给终端的地方（screen.ts）还会再挡一次。
 */
const INVISIBLE = /[\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u3164\uffa0\ufff0-\ufffb\ue000-\uf8ff]|[\u{f0000}-\u{10ffff}]/gu;
/** 连字符只在表情中间有用，别处拿掉 */
const JOINER = /(?<![\p{Extended_Pictographic}\u{1f3fb}-\u{1f3ff}\ufe0f])\u200d|\u200d(?!\p{Extended_Pictographic})/gu;
/** 从终端里复制来的字常带着颜色这样的控制串：整串拿掉，不剩下 [31m。没写完整的只拿掉控制符，后面的字还在 */
const SEQUENCE = /(?:\x1b\[|\x9b)[0-?]{0,64}[ -/]{0,8}[@-~]|(?:\x1b[\]PX^_]|[\x90\x98\x9d-\x9f])[^\x07\x1b\x9c\n]{0,2000}(?:\x07|\x1b\\|\x9c)|\x1b[ -/]{0,4}[0-Zc-~]/g;
const ONLY_PLAIN = /^[\n\x20-\x7e\u00a1-\u00ac\u00ae-\u02ff\u2010-\u2027\u2030-\u205e\u3000-\u3029\u3030-\u9fff\uff01-\uff60]*$/;

/** 好几行的内容，换行留着 */
export function clean(text: string | null | undefined): string {
  if (!text) return "";
  return ONLY_PLAIN.test(text) ? text : wash(text.replace(SEQUENCE, "").normalize("NFC")).replace(INVISIBLE, "").replace(JOINER, "");
}

/** 只占一行的：名字、标题、提醒 */
export const cleanLine = (text: string | null | undefined) => clean(text).replace(/\s+/g, " ").trim();

/** 写进窗口标题和系统通知的。那里分号这样的也可能有别的意思，所以更严 */
export const cleanTitle = (text: string, most = 120) => Array.from(cleanLine(text).replace(/[;\\]/g, (char) => (char === ";" ? "；" : "/"))).slice(0, most).join("");
