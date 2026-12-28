/**
 * 别人写的字不能直接打到终端上：里面可以藏控制符，用来改掉屏幕上的内容、换标题、往剪贴板里塞东西，甚至替人敲键盘。
 * 显示之前都要过一遍这里。
 */
/** 控制符；把字的方向倒过来的（可以把 exe 装成 txt）；看不见的字（可以藏话给 agent 看）。换行和制表符留着，拼表情用的 U+200D 也留着。 */
const HARMFUL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb\u{e0000}-\u{e0fff}]/gu;
/** 叠在一个字上的附加符号，太多了会盖住上下几行 */
const STACKED = /(\p{M}{4})\p{M}+/gu;

/** 好几行的正文。 */
export const clean = (text: string): string => (text.isWellFormed() ? text : text.toWellFormed()).replace(/\r\n?|[\u2028\u2029\u0085]/g, "\n").replace(HARMFUL, "").replace(STACKED, "$1").replace(/\t/g, "  ");
/** 名字、标题这些只占一行。里面的换行也去掉，不然可以伪造出另一行。 */
export const oneLine = (text: string): string => clean(text).replace(/\s+/g, " ").trim();
