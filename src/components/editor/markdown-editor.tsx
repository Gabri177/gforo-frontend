"use client";

import { AtSign, Bold, Code, Clapperboard, ImageIcon, Italic, Link2, List, Paperclip, Play, Quote, WifiOff, X } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type CSSProperties, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import { FileBadge } from "@/components/post/file-card";
import { Markdown } from "@/components/post/markdown";
import { Flow } from "@/components/ui/flow";
import { RemoteImage } from "@/components/ui/remote-image";
import { attachmentsIn, fileMarkdown, hideAddresses, IMAGE_ACCEPT, labelFiles, mediaKind, restoreAddresses, VIDEO_ACCEPT, type Attachment, type FileLabels, type StoredFile } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { useMention } from "./mention";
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
  /** 有文件正在上传时是 true，这时先别让人发出去 */
  onBusy?: (busy: boolean) => void;
  /** 放在右下角的按钮 */
  action?: ReactNode;
};

type Tool = { key: "bold" | "italic" | "quote" | "list" | "code" | "link"; icon: typeof Bold; apply: (selected: string) => [string, string, string] };

// 每个工具返回 [前缀, 内容, 后缀]，插入后选中中间的内容。
const prefixLines = (mark: string) => (s: string): [string, string, string] => ["", (s || " ").split("\n").map((line) => mark + line.trimStart()).join("\n"), ""];
const TOOLS: Tool[] = [
  { key: "bold", icon: Bold, apply: (s) => ["**", s, "**"] },
  { key: "italic", icon: Italic, apply: (s) => ["*", s, "*"] },
  { key: "quote", icon: Quote, apply: prefixLines("> ") },
  { key: "list", icon: List, apply: prefixLines("- ") },
  { key: "code", icon: Code, apply: (s) => (s.includes("\n") ? ["```\n", s, "\n```"] : ["`", s, "`"]) },
  { key: "link", icon: Link2, apply: (s) => ["[", s, "](https://)"] },
];

/** 从别处复制来的图片网址，粘贴时直接变成图片。 */
const IMAGE_LINK = /^https?:\/\/\S+\.(?:png|jpe?g|gif|webp|avif|svg)(?:\?\S*)?$/i;

export default function MarkdownEditor({ id, label, value, onChange, onSubmit, maxLength, placeholder, autoFocus, invalid, describedBy, tall, onBusy, action }: MarkdownEditorProps) {
  const t = useDictionary();
  const [preview, setPreview] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const pictures = useRef<HTMLInputElement>(null);
  const videos = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const [dropping, setDropping] = useState(false);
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
  const insertFile = (file: StoredFile) => {
    const element = area.current;
    if (!element) return;
    // 上传要一会儿，正文以输入框里现在的为准
    const { value: text, selectionStart, selectionEnd } = element;
    const lineEnd = text.indexOf("\n", selectionEnd);
    const at = lineEnd < 0 ? text.length : lineEnd;
    const lead = !at || text[at - 1] === "\n" ? "" : "\n";
    const markdown = fileMarkdown(file);
    const named = labelFiles(markdown, latest.current, t.files.picture);
    latest.current = named;
    setKnown(named);
    const added = `${lead}${named[markdown]}${text[at] === "\n" ? "" : "\n"}`;
    const moved = selectionStart === at ? [at + added.length, at + added.length] as [number, number] : [selectionStart, selectionEnd] as [number, number];
    replace(restoreAddresses(text.slice(0, at) + added + text.slice(at), named), moved);
  };
  const { uploads, add, cancel } = useUploads(insertFile, onBusy);
  const attached = attachmentsIn(value);
  const remove = ({ start, end }: Attachment) => {
    const next = value.slice(0, start) + value.slice(value[end] === "\n" && (!start || value[start - 1] === "\n") ? end + 1 : end);
    const caret = hideAddresses(value.slice(0, start), labels).length;
    replace(next, [caret, caret]);
  };
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const text = event.clipboardData.getData("text/plain");
    // 从 Word、表格里复制时，文字和截图会一起带过来，这时只要文字
    if (event.clipboardData.files.length && !text) {
      event.preventDefault();
      add(event.clipboardData.files);
    } else if (IMAGE_LINK.test(text.trim())) {
      event.preventDefault();
      const { selectionStart: start, selectionEnd: end } = event.currentTarget;
      const image = `![](${text.trim()})`;
      replace(restoreAddresses(shown.slice(0, start) + image + shown.slice(end), labels), [start + image.length, start + image.length]);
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

  const mention = useMention(area, (text, caret) => {
    write(text);
    requestAnimationFrame(() => area.current?.setSelectionRange(caret, caret));
  });
  const onKeyDown = (event: KeyboardEvent) => {
    if (mention.onKeyDown(event)) return;
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && onSubmit) {
      event.preventDefault();
      onSubmit();
    }
  };

  const tab = "h-8 rounded-drop px-3 text-sm font-semibold text-muted hover:bg-surface/60 hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink";
  const height = tall ? "min-h-80" : "min-h-32 max-h-[45dvh]";
  return (
    <div {...drag} data-invalid={invalid || over || undefined} className="pool">
      {dropping && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-pond bg-raised/90 text-lg font-bold">{t.files.drop}</div>}
      <div className="flex flex-wrap items-center gap-x-1 ripple-under px-2.5 pt-2 pb-1.5">
        <Flow id={`${id}-mode`} className="flex">
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)} className={tab}>{t.editor.write}</button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)} className={tab}>{t.editor.preview}</button>
        </Flow>
        <div className={cn("ml-auto flex", preview && "invisible")}>
          {TOOLS.map((tool) => (
            <button key={tool.key} type="button" title={t.editor[tool.key]} aria-label={t.editor[tool.key]} onClick={() => applyTool(tool)}
              className="grid size-9 place-items-center pebble text-muted hover:bg-surface hover:text-ink">
              <tool.icon className="size-4" aria-hidden />
            </button>
          ))}
        </div>
      </div>
      {preview && <div className={cn("overflow-y-auto p-4", height)}>{value.trim() ? <Markdown>{value}</Markdown> : <p className="text-muted">{t.editor.previewEmpty}</p>}</div>}
      <textarea ref={area} id={id} aria-label={label} value={shown} onChange={(event) => { write(event.target.value); mention.update(); }} onSelect={mention.update} onBlur={mention.close} {...mention.composing} onKeyDown={onKeyDown} onPaste={onPaste} placeholder={placeholder}
        // 只在用户点了“回复”或“编辑”之后才会出现，直接聚焦是预期行为
        autoFocus={autoFocus} aria-invalid={invalid || over || undefined} aria-describedby={describedBy}
        className={cn("field-sizing-content block w-full resize-y bg-transparent p-4 leading-relaxed outline-none placeholder:text-muted/80", height, preview && "hidden")} />
      {!preview && mention.list}
      {(attached.length > 0 || uploads.length > 0) && (
        <ul aria-label={t.files.attached} className="flex gap-2 overflow-x-auto px-3 pt-1 pb-3">
          {attached.map((item) => (
            <Tile key={item.key} label={t.files.remove(item.name || t.editor.picture)} onRemove={() => remove(item)}>
              {item.image
                ? <><RemoteImage src={item.href} className="size-full object-cover" fallback={null} /><span aria-hidden className="absolute bottom-1 left-1 rounded-drop bg-ink/75 px-1.5 text-[11px] leading-4.5 font-semibold text-bg">{labels[value.slice(item.start, item.end)]?.slice(1, -1)}</span></>
                : mediaKind(item.name) === "video" ? <VideoTile src={item.href.split("#")[0]} />
                : <NamedTile name={item.name} />}
            </Tile>
          ))}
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
      <div className="@container flex items-center gap-1 p-2.5 pt-0">
        <input ref={pictures} {...picker(IMAGE_ACCEPT)} /><input ref={videos} {...picker(VIDEO_ACCEPT)} /><input ref={files} {...picker()} />
        {([[t.editor.picture, ImageIcon, pictures], [t.editor.video, Clapperboard, videos], [t.editor.file, Paperclip, files]] as const).map(([label, Icon, input]) => (
          // 和发送按钮挤在一行、又很窄时，只留图标
          <button key={label} type="button" title={label} aria-label={label} onClick={() => input.current?.click()} className={attach}><Icon className="size-[18px]" aria-hidden /><span className={cn(action && "@max-md:hidden")}>{label}</span></button>
        ))}
        <button type="button" title={t.editor.mention} aria-label={t.editor.mention} disabled={preview} onMouseDown={(event) => event.preventDefault()} onClick={mention.start} className={cn(attach, "disabled:opacity-40")}><AtSign className="size-[18px]" aria-hidden /></button>
        <div className="ml-auto flex shrink-0 items-center gap-1"><p className={cn("px-2 text-xs text-muted tabular-nums", over && "font-bold text-danger", !over && value.length < maxLength * 0.6 && "max-sm:hidden")}>{value.length} / {maxLength}</p>{action}</div>
      </div>
    </div>
  );
}

const attach = "flex h-10 items-center gap-1.5 rounded-drop px-3 text-sm font-semibold text-muted transition-colors hover:bg-surface hover:text-ink";

/** 已经放进正文的，和正在传的，都是一个小方块，右上角可以去掉。 */
function Tile({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  return (
    <li className="relative size-20 shrink-0">
      <div className="relative size-full picture bg-surface">{children}</div>
      <button type="button" aria-label={label} title={label} onClick={onRemove} className="absolute top-0 right-0 grid size-8 place-items-center"><span className="grid size-5.5 place-items-center pebble bg-ink/75 text-bg"><X className="size-3.5" strokeWidth={3} aria-hidden /></span></button>
    </li>
  );
}

/** 视频的第一个画面，上面有个播放标记。 */
function VideoTile({ src }: { src: string }) {
  return (
    <>
      <video src={`${src}#t=0.1`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} className="size-full bg-black/80 object-cover" />
      <span aria-hidden className="absolute bottom-1 left-1 grid size-6 place-items-center pebble bg-ink/75 text-bg"><Play className="ml-px size-3 fill-current" strokeWidth={0} /></span>
    </>
  );
}

function NamedTile({ name }: { name: string }) {
  return <span className="flex size-full flex-col gap-1.5 p-1.5"><FileBadge name={name} className="size-9" /><span className="truncate text-[11px] leading-none text-muted" title={name}>{name}</span></span>;
}
