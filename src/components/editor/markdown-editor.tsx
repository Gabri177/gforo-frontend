"use client";

import { ArrowLeft, AtSign, Bold, CaseSensitive, Code, Clapperboard, EyeOff, Hash, ImageIcon, Italic, Link2, List, MessageSquareQuote, Paperclip, Play, Quote, WifiOff, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type CSSProperties, type DragEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { BriefCard } from "@/components/post/brief-card";
import { FileBadge } from "@/components/post/file-card";
import { Markdown } from "@/components/post/markdown";
import { PostSearch } from "@/components/post/post-search";
import { knownTitle, loadBriefs, rememberBrief, useBriefs } from "@/components/post/use-briefs";
import { useFileState } from "@/components/post/use-file-state";
import { iconButtonStyles } from "@/components/shell/styles";
import { Flow } from "@/components/ui/flow";
import { RemoteImage } from "@/components/ui/remote-image";
import { attachmentsIn, fileKeyOf, fileMarkdown, hideAddresses, IMAGE_ACCEPT, labelFiles, mediaKind, restoreAddresses, VIDEO_ACCEPT, type FileLabels, type StoredFile } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import type { PostBrief } from "@/lib/post-brief";
import { quotedIds, quoteMarkdown, quotesIn, shortenLinks, type Quoted } from "@/lib/quotes";
import { coverLines } from "@/lib/spoilers";
import { cn } from "@/lib/utils";
import { useSuggest } from "./suggest";
import { useUploads } from "./use-uploads";

export type MarkdownEditorProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  maxLength: number;
  placeholder?: string;
  autoFocus?: boolean;
  invalid?: boolean;
  describedBy?: string;
  tall?: boolean;
  /** 楼里面的回复框：矮一点，排版的按钮先收起来 */
  compact?: boolean;
  /** 有文件正在上传时是 true，这时先别让人发出去 */
  onBusy?: (busy: boolean) => void;
  /** 放在右下角的按钮 */
  action?: ReactNode;
};

type Tool = { key: "bold" | "italic" | "quote" | "list" | "code" | "link" | "spoiler"; icon: typeof Bold; apply: (selected: string) => [string, string, string] };

// 每个工具返回 [前缀, 内容, 后缀]，插入后选中中间的内容。
const prefixLines = (mark: string) => (s: string): [string, string, string] => ["", (s || " ").split("\n").map((line) => mark + line.trimStart()).join("\n"), ""];
const TOOLS: Tool[] = [
  { key: "bold", icon: Bold, apply: (s) => ["**", s, "**"] },
  { key: "italic", icon: Italic, apply: (s) => ["*", s, "*"] },
  { key: "quote", icon: Quote, apply: prefixLines("> ") },
  { key: "list", icon: List, apply: prefixLines("- ") },
  { key: "code", icon: Code, apply: (s) => (s.includes("\n") ? ["```\n", s, "\n```"] : ["`", s, "`"]) },
  { key: "link", icon: Link2, apply: (s) => ["[", s, "](https://)"] },
  { key: "spoiler", icon: EyeOff, apply: coverLines },
];

/** 从别处复制来的图片网址，粘贴时直接变成图片。 */
const IMAGE_LINK = /^https?:\/\/\S+\.(?:png|jpe?g|gif|webp|avif|svg)(?:\?\S*)?$/i;

export default function MarkdownEditor({ id, label, value, onChange, onSubmit, maxLength, placeholder, autoFocus, invalid, describedBy, tall, compact, onBusy, action }: MarkdownEditorProps) {
  const t = useDictionary();
  const [preview, setPreview] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const pictures = useRef<HTMLInputElement>(null);
  const videos = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const [dropping, setDropping] = useState(false);
  const [formatting, setFormatting] = useState(!compact);
  /** 正在选要引用的帖子，输入框先让开 */
  const [quoting, setQuoting] = useState(false);
  const over = value.length > maxLength;
  // 正文里存的是图片和文件的地址，输入框里只显示 [图片1] 这样的短字样
  const [known, setKnown] = useState<FileLabels>({});
  const labels = labelFiles(value, known, t.files.picture);
  if (labels !== known) setKnown(labels);
  const shown = hideAddresses(value, labels);
  const latest = useRef(labels);
  useEffect(() => { latest.current = labels; }, [labels]);
  const write = (text: string) => onChange(restoreAddresses(text, labels));

  /** 换掉正文，光标留在原来的字旁边。位置按输入框里显示的算。 */
  const replace = (next: string, caret: [number, number]) => {
    const element = area.current;
    const focused = document.activeElement === element;
    const top = element?.scrollTop ?? 0;
    onChange(next);
    requestAnimationFrame(() => {
      if (!element) return;
      element.setSelectionRange(...caret);
      element.scrollTop = top;
      if (focused) element.focus();
    });
  };
  /** 在输入框里的一段位置放进新的内容。上传、查标题都要一会儿，所以以输入框里现在的字为准。 */
  const put = (markdown: string, start: number, end: number, keep?: [number, number]) => {
    const element = area.current;
    if (!element) return;
    const named = labelFiles(markdown, latest.current, t.files.picture);
    latest.current = named;
    setKnown(named);
    const caret = start + hideAddresses(markdown, named).length;
    replace(restoreAddresses(element.value.slice(0, start) + markdown + element.value.slice(end), named), keep ?? [caret, caret]);
  };
  /** 单独放一行，不把正在写的那句话切开。 */
  const putLine = (markdown: string) => {
    const element = area.current;
    if (!element) return;
    const { value: text, selectionStart, selectionEnd } = element;
    const lineEnd = text.indexOf("\n", selectionEnd);
    const at = lineEnd < 0 ? text.length : lineEnd;
    put(`${!at || text[at - 1] === "\n" ? "" : "\n"}${markdown}${text[at] === "\n" ? "" : "\n"}`, at, at, selectionStart === at ? undefined : [selectionStart, selectionEnd]);
  };
  const insertFile = (file: StoredFile) => putLine(fileMarkdown(file));
  const { uploads, add, cancel } = useUploads(insertFile, onBusy);
  const attached = attachmentsIn(value);
  const quoted = quotesIn(value);
  const briefs = useBriefs(quotedIds([value], location.origin));
  /** 点了引用帖子的按钮，或者按了返回。同步切换，手机键盘才不会收起来。 */
  const showQuoting = (open: boolean) => {
    flushSync(() => { setQuoting(open); setPreview(false); });
    if (!open) area.current?.focus();
  };
  const quote = (post: PostBrief) => {
    rememberBrief(post);
    showQuoting(false);
    putLine(quoteMarkdown(post.id, post.title));
  };
  const remove = ({ start, end }: { start: number; end: number }) => {
    const next = value.slice(0, start) + value.slice(value[end] === "\n" && (!start || value[start - 1] === "\n") ? end + 1 : end);
    const caret = hideAddresses(value.slice(0, start), labels).length;
    replace(next, [caret, caret]);
  };
  /** 查到标题以后，把“帖子 123”换成标题。正在用输入法选字，或者已经改掉了，就不动。 */
  const nameQuote = ({ id, name, href }: Quoted) => {
    const element = area.current;
    const title = knownTitle(id);
    if (!element || !title || suggest.isComposing()) return;
    const old = `[${name}](${href})`;
    const fresh = quoteMarkdown(id, title, href);
    const swap = (text: string) => restoreAddresses(text, latest.current).replaceAll(old, () => fresh);
    const next = swap(element.value);
    if (!next.includes(fresh)) return;
    const named = labelFiles(next, latest.current, t.files.picture);
    const caret = (at: number) => hideAddresses(swap(element.value.slice(0, at)), named).length;
    const place: [number, number] = [caret(element.selectionStart), caret(element.selectionEnd)];
    latest.current = named;
    setKnown(named);
    replace(next, place);
  };
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const text = event.clipboardData.getData("text/plain");
    // 从 Word、表格里复制时，文字和截图会一起带过来，这时只要文字
    if (event.clipboardData.files.length && !text) {
      event.preventDefault();
      add(event.clipboardData.files);
    } else if (IMAGE_LINK.test(text.trim())) {
      event.preventDefault();
      put(`![](${text.trim()})`, event.currentTarget.selectionStart, event.currentTarget.selectionEnd);
    } else {
      // 贴了站内帖子的网址，直接变成引用
      const linked = shortenLinks(text, location.origin, (id) => knownTitle(id) ?? t.quote.unnamed(id));
      if (linked === text) return;
      event.preventDefault();
      put(linked, event.currentTarget.selectionStart, event.currentTarget.selectionEnd);
      const unnamed = quotesIn(linked).filter(({ id, name }) => name === t.quote.unnamed(id));
      if (unnamed.length) void loadBriefs(unnamed.map(({ id }) => id)).then(() => unnamed.forEach(nameQuote));
    }
  };
  const drag = {
    onDragOver: (event: DragEvent) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setDropping(true); } },
    onDragLeave: (event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false); },
    onDrop: (event: DragEvent) => { if (event.dataTransfer.files.length) { event.preventDefault(); add(event.dataTransfer.files); } setDropping(false); },
  };
  const picker = (accept?: string) => ({
    type: "file", multiple: true, hidden: true, accept, tabIndex: -1,
    onChange: (event: ChangeEvent<HTMLInputElement>) => { add([...(event.target.files ?? [])]); event.target.value = ""; },
  });

  // 编辑已有内容时光标放在末尾；autoFocus 默认停在开头。
  useEffect(() => {
    const element = area.current;
    if (autoFocus && element) element.setSelectionRange(element.value.length, element.value.length);
  }, [autoFocus]);

  const toolName = (key: Tool["key"]) => (key === "spoiler" ? t.spoiler.tool : t.editor[key]);
  const applyTool = (tool: Tool) => {
    const element = area.current;
    if (!element) return;
    const { selectionStart: start, selectionEnd: end } = element;
    const [before, middle, after] = tool.apply(shown.slice(start, end));
    write(shown.slice(0, start) + before + middle + after + shown.slice(end));
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(start + before.length, start + before.length + middle.length);
    });
  };

  const suggest = useSuggest(area, (text, caret) => {
    write(text);
    requestAnimationFrame(() => area.current?.setSelectionRange(caret, caret));
  });
  const onType = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const { value: typed, selectionStart } = event.target;
    const next = restoreAddresses(typed, labels);
    const named = labelFiles(next, labels, t.files.picture);
    // 自己打完一个引用的网址，它会缩成短字样，光标要跟着
    const at = hideAddresses(next, named) === typed ? -1 : hideAddresses(restoreAddresses(typed.slice(0, selectionStart), labels), named).length;
    if (at < 0) onChange(next);
    else replace(next, [at, at]);
    suggest.update();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (suggest.onKeyDown(event)) return;
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && onSubmit) {
      event.preventDefault();
      onSubmit();
    }
  };

  const tab = "h-8 rounded-drop px-3 text-sm font-semibold text-muted hover:bg-surface/60 hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink";
  const height = tall ? "min-h-80" : compact ? "min-h-22 max-h-[40dvh]" : "min-h-32 max-h-[45dvh]";
  const away = preview || quoting;
  // 窄的时候图片和视频并成一个按钮，和发送按钮才排得进一行
  const attachments: [string, LucideIcon, RefObject<HTMLInputElement | null>, string?][] = compact
    ? [[t.editor.media, ImageIcon, pictures]]
    : [[t.editor.media, ImageIcon, pictures, "@sm:hidden"], [t.editor.picture, ImageIcon, pictures, "@max-sm:hidden"], [t.editor.video, Clapperboard, videos, "@max-sm:hidden"], [t.editor.file, Paperclip, files]];
  // 和发送按钮挤在一行、又很窄时，只留图标
  const word = compact ? "sr-only" : action ? "@max-xl:sr-only" : "@max-sm:sr-only";
  return (
    <div {...drag} data-invalid={invalid || over || undefined} className="pool">
      {dropping && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-pond bg-raised/90 text-lg font-bold">{t.files.drop}</div>}
      {formatting && !quoting && (
        <div className="flex flex-wrap items-center gap-x-1 ripple-under px-2.5 pt-2 pb-1.5">
          <Flow id={`${id}-mode`} className="flex">
            <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)} className={tab}>{t.editor.write}</button>
            <button type="button" aria-pressed={preview} onClick={() => setPreview(true)} className={tab}>{t.editor.preview}</button>
          </Flow>
          <div className={cn("ml-auto flex", preview && "invisible")}>
            {TOOLS.map((tool) => (
              <button key={tool.key} type="button" title={toolName(tool.key)} aria-label={toolName(tool.key)} onClick={() => applyTool(tool)}
                className={cn("grid place-items-center pebble text-muted hover:bg-surface hover:text-ink", compact ? "size-8" : "size-9")}>
                <tool.icon className="size-4" aria-hidden />
              </button>
            ))}
          </div>
        </div>
      )}
      {quoting && (
        <div role="group" aria-label={t.quote.heading} className="relative p-2.5">
          <button type="button" aria-label={t.quote.back} title={t.quote.back} onClick={() => showQuoting(false)} className={cn(iconButtonStyles, "absolute top-3.5 left-2")}><ArrowLeft className="size-5" aria-hidden /></button>
          <PostSearch id={`${id}-quote`} always autoFocus onPick={quote} onEscape={() => showQuoting(false)} searchClassName="ml-10" listClassName={compact ? "h-56" : "h-60"} />
        </div>
      )}
      {preview && <div className={cn("overflow-y-auto p-4", height)}>{value.trim() ? <Markdown quotes={briefs} origin={location.origin} small={compact}>{value}</Markdown> : <p className="text-muted">{t.editor.previewEmpty}</p>}</div>}
      <textarea ref={area} id={id} aria-label={label} value={shown} onChange={onType} onSelect={suggest.update} onBlur={suggest.close} {...suggest.composing} onKeyDown={onKeyDown} onPaste={onPaste} placeholder={placeholder}
        // 只在用户点了“回复”或“编辑”之后才会出现，直接聚焦是预期行为
        autoFocus={autoFocus} aria-invalid={invalid || over || undefined} aria-describedby={describedBy}
        className={cn("field-sizing-content block w-full resize-y supports-[field-sizing:content]:resize-none bg-transparent leading-relaxed outline-none placeholder:text-muted/80", compact ? "px-4 py-3" : "p-4", height, away && "hidden")} />
      {!away && suggest.list}
      {!quoting && (attached.length > 0 || quoted.length > 0 || uploads.length > 0) && (
        <ul aria-label={t.files.attached} className="strip flex gap-2 overflow-x-auto pt-1 pb-3">
          {attached.map((item) => (
            <Tile key={item.key} label={t.files.remove(item.name || t.editor.picture)} onRemove={() => remove(item)}>
              {item.image
                ? <><RemoteImage src={item.href} className="size-full object-cover" fallback={null} /><span aria-hidden className="absolute bottom-1 left-1 rounded-drop bg-ink/75 px-1.5 text-[11px] leading-4.5 font-semibold text-bg">{labels[value.slice(item.start, item.end)]?.slice(1, -1)}</span></>
                : mediaKind(item.name) === "video" ? <StoredVideoTile src={item.href.split("#")[0]} />
                : <NamedTile name={item.name} />}
            </Tile>
          ))}
          {quoted.map((item) => <QuoteTile key={`q-${item.start}`} name={item.name} post={briefs.get(item.id)} onRemove={() => remove(item)} />)}
          {uploads.map((upload) => (
            <Tile key={`up-${upload.id}`} label={t.files.stop(upload.name)} onRemove={() => cancel(upload)}>
              {!upload.preview ? <NamedTile name={upload.name} /> : mediaKind(upload.name) === "video" ? <span className="opacity-45"><VideoTile src={upload.preview} /></span>
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={upload.preview} alt="" className="size-full object-cover opacity-45" />}
              {upload.waiting && <span role="status" title={t.files.waiting} className="absolute inset-0 z-1 grid place-items-center"><span className="grid size-9 place-items-center pebble bg-ink/80 text-bg"><WifiOff className="size-4.5" aria-hidden /></span><span className="sr-only">{t.files.waiting}</span></span>}
              {!upload.waiting && upload.ratio > 0 && upload.ratio < 1 && <span aria-hidden className="absolute inset-x-0 bottom-1.5 z-1 text-center text-xs font-bold tabular-nums [text-shadow:0_0_4px_var(--surface),0_0_4px_var(--surface)]">{Math.floor(upload.ratio * 100)}%</span>}
              <span role="progressbar" aria-label={upload.name} aria-valuenow={Math.round(upload.ratio * 100)} className="level" style={{ "--level": Math.max(0.08, upload.ratio), "--water": "color-mix(in srgb, var(--signal) 55%, transparent)" } as CSSProperties} />
            </Tile>
          ))}
        </ul>
      )}
      <input ref={pictures} {...picker(`${IMAGE_ACCEPT},${VIDEO_ACCEPT}`)} /><input ref={videos} {...picker(VIDEO_ACCEPT)} /><input ref={files} {...picker()} />
      {!quoting && (
        <div className="@container px-2.5 pb-3 sm:px-3">
          <div className="flex flex-wrap items-center gap-1 @max-2xs:gap-0.5">
            {attachments.map(([label, Icon, input, when]) => <button key={label} type="button" title={label} onClick={() => input.current?.click()} className={cn(attach, "@max-xs:px-2 @max-2xs:px-1.5", when)}><Icon className="size-[18px]" aria-hidden /><span className={word}>{label}</span></button>)}
            <button type="button" title={t.quote.add} onMouseDown={(event) => event.preventDefault()} onClick={() => showQuoting(true)} className={cn(attach, "@max-xs:px-2 @max-2xs:px-1.5")}><MessageSquareQuote className="size-[18px]" aria-hidden /><span className={word}>{t.quote.add}</span></button>
            <button type="button" title={t.editor.mention} aria-label={t.editor.mention} disabled={preview} onMouseDown={(event) => event.preventDefault()} onClick={() => suggest.start("@")} className={cn(attach, "disabled:opacity-40", "@max-xs:px-2 @max-2xs:px-1.5")}><AtSign className="size-[18px]" aria-hidden /></button>
            <button type="button" title={t.editor.topic} aria-label={t.editor.topic} disabled={preview} onMouseDown={(event) => event.preventDefault()} onClick={() => suggest.start("#")} className={cn(attach, "disabled:opacity-40", "@max-xs:px-2 @max-2xs:px-1.5")}><Hash className="size-[18px]" aria-hidden /></button>
            {compact && <button type="button" title={t.quote.format} aria-label={t.quote.format} aria-expanded={formatting} onMouseDown={(event) => event.preventDefault()} onClick={() => { setFormatting(!formatting); setPreview(false); }} className={cn(attach, formatting && "bg-surface text-ink", "@max-xs:px-2 @max-2xs:px-1.5")}><CaseSensitive className="size-5.5" aria-hidden /></button>}
            <div className="ml-auto flex shrink-0 items-center gap-1"><p className={cn("px-2 text-xs text-muted tabular-nums", over && "font-bold text-danger", !over && value.length < maxLength * 0.6 && (compact ? "hidden" : "max-sm:hidden"))}>{value.length} / {maxLength}</p>{action}</div>
          </div>
        </div>
      )}
    </div>
  );
}

const attach = "flex h-10 items-center gap-1.5 rounded-drop px-2.5 text-sm font-semibold text-muted transition-colors hover:bg-surface hover:text-ink";

/** 已经放进正文的，和正在传的，都是一个小方块，右上角可以去掉。 */
function Tile({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  return (
    <li className="relative size-20 shrink-0">
      <div className="relative size-full picture bg-surface">{children}</div>
      <button type="button" aria-label={label} title={label} onClick={onRemove} className="absolute top-0 right-0 grid size-8 place-items-center"><span className="grid size-5.5 place-items-center pebble bg-ink/75 text-bg"><X className="size-3.5" strokeWidth={3} aria-hidden /></span></button>
    </li>
  );
}

/** 引用的帖子，宽一点，能看清是哪个。 */
function QuoteTile({ name, post, onRemove }: { name: string; post: PostBrief | null | undefined; onRemove: () => void }) {
  const t = useDictionary().quote;
  const label = t.remove(post?.title ?? name);
  return (
    <li className="pop relative flex h-20 w-72 max-w-[85%] shrink-0 items-center gap-2 rounded-stream bg-surface py-2 pr-9 pl-3.5">
      {post ? <BriefCard post={post} tight className="flex-1" />
        : post === null ? <span className="flex items-center gap-2 text-sm text-muted"><EyeOff className="size-4.5 shrink-0" aria-hidden />{t.gone}</span>
        : <span className="flex min-w-0 items-center gap-2 text-sm font-semibold"><MessageSquareQuote className="size-4.5 shrink-0 text-muted" aria-hidden /><span className="line-clamp-2 wrap-anywhere">{name}</span></span>}
      <button type="button" aria-label={label} title={label} onClick={onRemove} className="absolute top-0 right-0 grid size-9 place-items-center"><span className="grid size-5.5 place-items-center pebble bg-ink/75 text-bg"><X className="size-3.5" strokeWidth={3} aria-hidden /></span></button>
    </li>
  );
}

/** 视频的第一个画面，上面有个播放标记。 */
function VideoTile({ src, poster }: { src: string; poster?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {poster ? <img src={poster} alt="" className="size-full object-cover" /> : <video src={`${src}#t=0.1`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} className="size-full bg-black/80 object-cover" />}
      <span aria-hidden className="absolute bottom-1 left-1 grid size-6 place-items-center pebble bg-ink/75 text-bg"><Play className="ml-px size-3 fill-current" strokeWidth={0} /></span>
    </>
  );
}

/** 传好的视频。很快会有封面，浏览器自己放不了的格式也看得到画面。 */
function StoredVideoTile({ src }: { src: string }) {
  const state = useFileState(fileKeyOf(src));
  return <VideoTile src={src} poster={state?.poster ? `${src}?v=poster` : undefined} />;
}

function NamedTile({ name }: { name: string }) {
  return <span className="flex size-full flex-col gap-1.5 p-1.5"><FileBadge name={name} className="size-9" /><span className="truncate text-[11px] leading-none text-muted" title={name}>{name}</span></span>;
}
