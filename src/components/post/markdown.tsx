import Link from "next/link";
import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize from "rehype-sanitize";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { displayName, type Author } from "@/lib/api/types";
import type { Briefs, PostBrief } from "@/lib/post-brief";
import { quotedPost } from "@/lib/quotes";
import { isOwnFile, mediaKind } from "@/lib/files";
import { splitMentions } from "@/lib/mentions";
import { hideSpoilers, markSpoilers, SPOILER_END, SPOILER_START } from "@/lib/spoilers";
import { splitTopics, topicHref } from "@/lib/topics";
import { cn } from "@/lib/utils";
import { videoLink } from "@/lib/video-links";
import { FileCard } from "./file-card";
import { OutsideVideo } from "./outside-video";
import { PostImage } from "./post-image";
import { PostQuote } from "./post-quote";
import { Spoiler } from "./spoiler";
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

const BLOCKS = new Set(["p", "ul", "ol", "li", "blockquote", "table", "thead", "tbody", "tr", "th", "td", "h1", "h2", "h3", "h4", "h5", "h6", "pre", "hr", "div", "section"]);
const MARKS = new RegExp(`([${SPOILER_START}${SPOILER_END}])`);
const inAddress = (mark: string) => encodeURIComponent(mark);

/** 两个记号中间的包进 spoiler。加粗、列表只被盖住一半时，里外各包各的，不会漏出来。 */
function rehypeSpoilers() {
  return (tree: Node) => {
    let open = false;
    /** 光秃秃的网址会把后面的记号也吃进去，在这里切开 */
    const cutLink = (node: Node): Node[] => {
      const href = String(node.properties?.href ?? "");
      const text = textOf(node);
      const at = text.search(MARKS);
      if (node.tagName !== "a" || at < 0 || !href.includes(inAddress(text[at]))) return [node];
      return [{ ...node, properties: { ...node.properties, href: href.split(inAddress(text[at]))[0] }, children: [{ type: "text", value: text.slice(0, at) }] }, { type: "text", value: text.slice(at) }];
    };
    const cover = (children: Node[]): Node[] => {
      const done: Node[] = [];
      let hidden: Node[] = [];
      const flush = () => {
        if (hidden.every((node) => isBlank(node) || isBreak(node))) done.push(...hidden);
        else done.push({ type: "element", tagName: "spoiler", properties: {}, children: hidden });
        hidden = [];
      };
      for (const node of children.flatMap(cutLink)) {
        if (node.type === "text" && typeof node.value === "string") {
          for (const part of node.value.split(MARKS)) {
            if (part === SPOILER_START || part === SPOILER_END) { flush(); open = part === SPOILER_START; }
            else if (part) (open ? hidden : done).push({ type: "text", value: part });
          }
          continue;
        }
        // 缩进出来的代码块里不算剧透，写了什么就显示什么
        if (["code", "pre"].includes(node.tagName ?? "")) {
          const restore = (inner: Node) => { if (typeof inner.value === "string") inner.value = inner.value.split(MARKS).map((part) => (MARKS.test(part) ? "||" : part)).join(""); inner.children?.forEach(restore); };
          restore(node);
        } else if (node.children && (BLOCKS.has(node.tagName ?? "") || MARKS.test(textOf(node)))) {
          flush();
          node.children = cover(node.children);
          done.push(node);
          continue;
        }
        if (node.properties && typeof node.properties.alt === "string") node.properties.alt = node.properties.alt.split(MARKS).filter((part) => !MARKS.test(part)).join("");
        (open && node.tagName !== "pre" ? hidden : done).push(node);
      }
      flush();
      return done;
    };
    tree.children = cover(tree.children ?? []);
  };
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

/** 把 #话题 变成链接。代码和已有的链接里不动。 */
function rehypeTopics() {
  return (tree: Node) => {
    const seen = new Set<string>();
    const walk = (node: Node) => {
      if (["a", "code", "pre"].includes(node.tagName ?? "")) return;
      node.children = node.children?.flatMap((child) => {
        if (child.type !== "text" || typeof child.value !== "string") {
          walk(child);
          return child;
        }
        return splitTopics(child.value, seen).map((part): Node => typeof part === "string" ? { type: "text", value: part }
          : { type: "element", tagName: "a", properties: { href: topicHref(part.name), dataMention: true }, children: [{ type: "text", value: part.text }] });
      });
    };
    walk(tree);
  };
}

/** 楼里的回复短，开头空几格多半只是想缩进，不当成代码。 */
function remarkKeepIndent(this: { data: () => object }) {
  const settings = this.data() as { micromarkExtensions?: object[] };
  (settings.micromarkExtensions ??= []).push({ disable: { null: ["codeIndented"] } });
}

type Quote = { href: string; post?: PostBrief | null; card: boolean; small: boolean; hidden: boolean };
/** 一段正文里最多这么多个画成卡片，再多就只是一小块字，免得刷屏。 */
const MAX_CARDS = 5;
const isBlank = (node: Node) => node.type === "text" && !String(node.value ?? "").trim();
const isBreak = (node: Node) => node.tagName === "br";

/** 指向站内帖子的链接，单独占一行的变成卡片，夹在句子里、列表里的变成一小块字。 */
function rehypeQuotes({ quotes, blocked, small, origin }: Required<Pick<Props, "quotes" | "small">> & Pick<Props, "blocked" | "origin">) {
  let cards = 0;
  const quoteOf = (node: Node) => (node.tagName === "a" && !node.children?.some((child) => child.tagName === "img") ? quotedPost(String(node.properties?.href ?? ""), origin) : null);
  const walk = (node: Node) => {
    if (["code", "pre"].includes(node.tagName ?? "") || !node.children) return;
    // 按换行切成一行一行，看哪一行只有引用
    const lines: Node[][] = [[]];
    for (const child of node.children) {
      if (isBreak(child)) lines.push([]);
      else lines[lines.length - 1].push(child);
    }
    const alone = new Set<Node[]>();
    for (const line of lines) {
      const rest = line.filter((child) => !isBlank(child));
      const only = node.tagName === "p" && rest.length > 0 && rest.every(quoteOf);
      for (const child of line) {
        const found = quoteOf(child);
        if (!found) { walk(child); continue; }
        const post = quotes.get(found.id);
        const card = only && post !== undefined && ++cards <= MAX_CARDS;
        if (card) alone.add(line);
        child.properties = { ...child.properties, quote: { href: found.href, post, card, small, hidden: !!post?.authorId && !!blocked?.has(post.authorId) } satisfies Quote as unknown as string };
      }
    }
    // 卡片自己就占一行，前后的换行去掉，不然会空出一大块
    if (alone.size) node.children = lines.flatMap((line, index) => (index && !alone.has(line) && !alone.has(lines[index - 1]) ? [{ type: "element", tagName: "br", properties: {}, children: [] } as Node, ...line] : line));
  };
  return () => (tree: Node) => walk(tree);
}

/** 只写了 example.com 的链接，补上 https://，否则会被当成站内地址。 */
const fullLink = (href = "") => (/^(?:[\w-]+\.)+[a-z]{2,}(?:[/?#:]|$)/i.test(href) ? `https://${href}` : href);

/** 里面有图片、视频或者文件，要整块盖住。 */
const hasMedia = (node?: Node): boolean => {
  const href = node?.tagName === "a" ? fullLink(String(node.properties?.href ?? "")) : "";
  return node?.tagName === "img" || (!!href && (isOwnFile(href) || (textOf(node) === href && !!videoLink(href)))) || !!node?.children?.some(hasMedia);
};

const spoiler = ({ node, children }: { node?: Node; children?: ReactNode }) => <Spoiler media={hasMedia(node)}>{children}</Spoiler>;

const components = {
  spoiler,
  a: ({ node, href: written, children, ...props }) => {
    if (node?.properties.dataMention) return <Link href={written ?? ""} className="mention">{children}</Link>;
    const href = fullLink(written);
    const text = textOf(node as Node);
    const quote = node?.properties.quote as unknown as Quote | undefined;
    if (quote) return <PostQuote {...quote} text={text} bare={text === written} />;
    if (isOwnFile(href)) return mediaKind(text) === "video" ? <VideoPlayer href={href} name={text} size={props.title} /> : <FileCard href={href} name={text} size={props.title} />;
    // 只贴了一个视频网址，没有另外写字的，直接在这里放
    const video = text === written || text === href ? videoLink(href) : null;
    if (video) return <OutsideVideo video={video} href={href} />;
    const external = /^https?:\/\//i.test(href);
    return <a href={href || undefined} {...props} {...(external && { target: "_blank", rel: "nofollow ugc noopener noreferrer" })}>{children}</a>;
  },
  img: ({ node, src, alt, title }) => <PostImage src={typeof src === "string" ? src : undefined} alt={alt} title={title} linked={!!node?.properties.dataLinked} />,
  table: ({ node: _node, ...props }) => <div className="table-scroll"><table {...props} /></div>,
} as Components;

/** 直接调用而不是写成 JSX，这样解析时的错误能在这里接住。 */
function render(text: string, { mentions, quotes, blocked, small = false, origin }: Omit<Props, "children">) {
  if (DEEP_LINE.test(text)) return null;
  const marked = markSpoilers(text);
  try {
    return ReactMarkdown({
      children: marked, components,
      remarkPlugins: [remarkGfm, remarkHtmlAsText, remarkBreaks, ...(small ? [remarkKeepIndent] : [])],
      rehypePlugins: [rehypeSanitize, rehypeLimitDepth, ...(marked.includes(SPOILER_START) ? [rehypeSpoilers] : []), rehypeMarkLinkedImages, rehypeMentions(mentions ?? []), rehypeTopics, rehypeQuotes({ quotes: quotes ?? NO_QUOTES, blocked, small, origin }), rehypeHighlight],
    });
  } catch {
    return null;
  }
}

type Props = {
  children: string;
  mentions?: Author[] | null;
  /** 正文里引用到的帖子，见 lib/api/briefs.ts 的 getQuotes */
  quotes?: Briefs;
  /** 我拉黑了的人，引用他们的帖子时不显示内容 */
  blocked?: ReadonlySet<number>;
  /** 楼里面的回复：字小一点，间距紧一点 */
  small?: boolean;
  /** 网站自己的网址，用来认出写了完整网址的站内帖子 */
  origin?: string;
};
const NO_QUOTES: Briefs = new Map();

/** 用户内容里的 HTML 只会当成文字显示；先清洗再高亮。排不了版的内容按原文显示。 */
export function Markdown({ children, ...options }: Props) {
  return <div className={cn("prose-post", options.small && "is-small")}>{render(children, options) ?? <p className="whitespace-pre-wrap">{hideSpoilers(children)}</p>}</div>;
}
