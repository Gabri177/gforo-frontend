"use client";

import { createElement, useEffect } from "react";
import { useDictionary } from "@/lib/i18n/client";
import { latePart } from "@/lib/late-part";
import { cn } from "@/lib/utils";
import type { MarkdownEditorProps } from "./markdown-editor";

/** 编辑器和预览用的 Markdown 解析有点大，只在要写东西的页面下载。 */
const { load: loadEditor, usePart } = latePart<MarkdownEditorProps>(() => import("./markdown-editor"));
export { loadEditor };

export function LazyMarkdownEditor(props: MarkdownEditorProps) {
  const t = useDictionary();
  const Ready = usePart();
  if (Ready) return createElement(Ready, props);
  return <p role="status" className={cn("grid place-items-center rounded-pond bg-raised text-sm text-muted", props.compact ? "min-h-33" : "min-h-44")}>{t.editor.loading}</p>;
}

/** 很可能要写东西的页面，等空下来就先下载好编辑器，点开时不用等。 */
export function usePreloadEditor() {
  useEffect(() => {
    const timer = setTimeout(loadEditor, 1200);
    return () => clearTimeout(timer);
  }, []);
}
