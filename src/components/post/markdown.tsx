import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize from "rehype-sanitize";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { displayName, type Author } from "@/lib/api/types";
import { isOwnFile, mediaKind } from "@/lib/files";
import { splitMentions } from "@/lib/mentions";
import { videoLink } from "@/lib/video-links";
import { FileCard } from "./file-card";
import { OutsideVideo } from "./outside-video";
import { PostImage } from "./post-image";
import { VideoPlayer } from "./video-player";

type Node = { type: string; tagName?: string; value?: unknown; properties?: Record<string, unknown>; children?: Node[] };

const textOf = (node?: Node): string => (typeof node?.value === "string" ? node.value : (node?.children ?? []).map(textOf).join(""));

/** 正常内容最多套十几层。上千层会让渲染崩掉，整个帖子都打不开。 */
const MAX_DEPTH = 100;
const DEEP_LINE = new RegExp(`^[ \\t]*(?:(?:>|[-*+]|\\d{1,9}[.)])[ \\t]*){${MAX_DEPTH}}`, "m");

function rehypeLimitDepth() {
  return (tree: Node) => {
    let level: Node[] = [tree];
    for (let depth = 0; level.length; depth++) {
      if (depth > MAX_DEPTH) throw new Error("Content is nested too deeply");
      level = level.flatMap((node) => node.children ?? []);
    }
  };
}

/** 把 HTML 片段当普通文字，否则 `#include <unistd.h>` 里的 <unistd.h> 会被清洗掉。 */
function remarkHtmlAsText() {
  const walk = (node: Node, parent?: Node) => {
    if (node.type === "html") {
      // 单独成段的 HTML 要包一层段落，文字才有正常的间距
      if (parent && ["root", "blockquote", "listItem"].includes(parent.type)) {
        node.children = [{ ...node, type: "text", children: undefined }];
        node.type = "paragraph";
      } else node.type = "text";
      return;
    }
    node.children?.forEach((child) => walk(child, node));
  };
  return (tree: Node) => walk(tree);
}

/** 给套在链接里的图片做个记号，点它时去那个链接，而不是看大图。 */
function rehypeMarkLinkedImages() {
  const walk = (node: Node, inLink: boolean) => {
    if (inLink && node.tagName === "img") node.properties = { ...node.properties, dataLinked: true };
    node.children?.forEach((child) => walk(child, inLink || node.tagName === "a"));
  };
  return (tree: Node) => walk(tree, false);
}

/** 把 @ 到的人变成链接。代码和已有的链接里不动。 */
function rehypeMentions(people: Author[]) {
  const walk = (node: Node) => {
    if (["a", "code", "pre"].includes(node.tagName ?? "")) return;
    node.children = node.children?.flatMap((child) => {
      if (child.type !== "text" || typeof child.value !== "string") {
        walk(child);
        return child;
      }
      return splitMentions(child.value, people).map((part): Node => typeof part === "string" ? { type: "text", value: part }
        : { type: "element", tagName: "a", properties: { href: `/user/${part.id}`, dataMention: true }, children: [{ type: "text", value: `@${displayName(part, part.username)}` }] });
    });
  };
  return () => (tree: Node) => walk(tree);
}

/** 只写了 example.com 的链接，补上 https://，否则会被当成站内地址。 */
const fullLink = (href = "") => (/^(?:[\w-]+\.)+[a-z]{2,}(?:[/?#:]|$)/i.test(href) ? `https://${href}` : href);

const components: Components = {
  a: ({ node, href: written, children, ...props }) => {
    if (node?.properties.dataMention) return <Link href={written ?? ""} className="mention">{children}</Link>;
    const href = fullLink(written);
    const text = textOf(node as Node);
    if (isOwnFile(href)) return mediaKind(text) === "video" ? <VideoPlayer href={href} name={text} size={props.title} /> : <FileCard href={href} name={text} size={props.title} />;
    // 只贴了一个视频网址，没有另外写字的，直接在这里放
    const video = text === written || text === href ? videoLink(href) : null;
    if (video) return <OutsideVideo video={video} href={href} />;
    const external = /^https?:\/\//i.test(href);
    return <a href={href || undefined} {...props} {...(external && { target: "_blank", rel: "nofollow ugc noopener noreferrer" })}>{children}</a>;
  },
  img: ({ node, src, alt, title }) => <PostImage src={typeof src === "string" ? src : undefined} alt={alt} title={title} linked={!!node?.properties.dataLinked} />,
  table: ({ node: _node, ...props }) => <div className="table-scroll"><table {...props} /></div>,
};

/** 直接调用而不是写成 JSX，这样解析时的错误能在这里接住。 */
function render(text: string, mentions: Author[]) {
  if (DEEP_LINE.test(text)) return null;
  try {
    return ReactMarkdown({
      children: text, components,
      remarkPlugins: [remarkGfm, remarkHtmlAsText, remarkBreaks],
      rehypePlugins: [rehypeSanitize, rehypeLimitDepth, rehypeMarkLinkedImages, rehypeMentions(mentions), rehypeHighlight],
    });
  } catch {
    return null;
  }
}

/** 用户内容里的 HTML 只会当成文字显示；先清洗再高亮。排不了版的内容按原文显示。 */
export function Markdown({ children, mentions }: { children: string; mentions?: Author[] | null }) {
  return <div className="prose-post">{render(children, mentions ?? []) ?? <p className="whitespace-pre-wrap">{children}</p>}</div>;
}
