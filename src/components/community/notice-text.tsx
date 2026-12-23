import { Markdown } from "@/components/post/markdown";

/** 单独一个文件，用到才下载。 */
export default function NoticeText({ text }: { text: string }) {
  return <Markdown>{text}</Markdown>;
}
