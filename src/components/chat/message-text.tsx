import { Fragment } from "react";

const LINK = /(https?:\/\/[^\s<>"'，。！？；：、（）《》【】“”]+)/i;

/** 私信是纯文字，只把网址变成链接。句末的标点不算进网址。 */
export function MessageText({ children }: { children: string }) {
  return children.split(LINK).map((part, index) => {
    if (index % 2 === 0) return <Fragment key={index}>{part}</Fragment>;
    const url = part.replace(/[.,!?;:)\]]+$/, "");
    return <Fragment key={index}><a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-link underline underline-offset-3">{url}</a>{part.slice(url.length)}</Fragment>;
  });
}
