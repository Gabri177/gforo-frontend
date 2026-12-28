"use client";

import { Copy, Download, RotateCw, Send } from "lucide-react";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDone } from "@/components/use-done";
import { useDictionary, useLang } from "@/lib/i18n/client";
import type { CardContent } from "@/lib/share-card";
import { drawCard, LOOKS, type Look } from "@/lib/share-card-draw";
import { boardColor, cn } from "@/lib/utils";
import { CardWaiting, type CardThread } from "./share-card";

export type CardMakerProps = CardThread & { content: CardContent };

type Drawn = { blob: Blob; url: string };
const REMEMBERED = "gf-card-look";
const lastLook = (): Look => {
  try { return LOOKS.find((look) => look === localStorage.getItem(REMEMBERED)) ?? "light"; } catch { return "light"; }
};

const canCopy = () => window.isSecureContext && typeof ClipboardItem === "function" && !!navigator.clipboard?.write;
const asFile = ({ blob }: Drawn) => new File([blob], "gforo.png", { type: "image/png" });
/** 手机上用系统的分享，直接发给朋友或者存进相册。电脑上的系统分享没什么用，不放。 */
const canSend = (drawn: Drawn) => matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [asFile(drawn)] });

/** 一条内容的图片。 */
export default function CardMaker({ content, title, board }: CardMakerProps) {
  const t = useDictionary();
  const lang = useLang();
  const draw = useCallback((look: Look) => drawCard({ content, title, board, lang, words: { scan: t.card.scan, more: t.card.more, from: t.card.from } }, look), [content, title, board, lang, t]);
  return <PictureMaker draw={draw} alt={t.card.alt(content.name)} file={/\d+/.exec(content.path)?.[0] ?? "card"} line={board?.id ?? 3} />;
}

type PictureProps = { /** 要一直是同一个函数，变了会重画 */ draw: (look: Look) => Promise<Blob>; alt: string; /** 存下来的文件名 */ file: string; /** 彩色那一种用网站的第几种颜色 */ line: number };

/** 选样子、看效果、存下来或者发出去。画什么由 draw 决定。 */
export function PictureMaker({ draw, alt, file, line }: PictureProps) {
  const t = useDictionary();
  const [look, setLook] = useState<Look>(lastLook);
  const [drawn, setDrawn] = useState<Partial<Record<Look, Drawn>>>({});
  const [failed, setFailed] = useState(false);
  const [saved, flashSaved] = useDone();
  const [copied, flashCopied] = useDone();
  // 换样子时，新的画好之前先留着旧的，不闪
  const [shown, setShown] = useState<Look | null>(null);
  const missing = !drawn[look] && !failed;

  useEffect(() => {
    if (!missing) return;
    let gone = false;
    draw(look).then(
      (blob) => {
        if (gone) return;
        setDrawn((all) => ({ ...all, [look]: { blob, url: URL.createObjectURL(blob) } }));
        setShown(look);
      },
      () => { if (!gone) setFailed(true); },
    );
    return () => { gone = true; };
  }, [missing, look, draw]);

  useEffect(() => () => { setDrawn((all) => { Object.values(all).forEach(({ url }) => URL.revokeObjectURL(url)); return all; }); }, []);

  const pick = (next: Look) => {
    setLook(next);
    setFailed(false);
    if (drawn[next]) setShown(next);
    try { localStorage.setItem(REMEMBERED, next); } catch { /* 记不住也没关系 */ }
  };

  const ready = drawn[look];
  const preview = shown && drawn[shown];
  const save = () => {
    if (!ready) return;
    const link = document.createElement("a");
    link.href = ready.url;
    link.download = `gforo-${file}.png`;
    link.click();
    flashSaved();
  };
  const copy = async () => {
    if (!ready) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": ready.blob })]);
      flashCopied();
    } catch { toast.error(t.card.copyFailed); }
  };
  const send = async () => {
    if (!ready) return;
    try {
      await navigator.share({ files: [asFile(ready)] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) save();
    }
  };
  const sendable = !!ready && canSend(ready);
  const swatches: Record<Look, CSSProperties> = {
    light: { background: "linear-gradient(200deg, #f4f4f1 55%, #ffd02b 56%)" }, dark: { background: "linear-gradient(200deg, #3b3d37 55%, #b3941f 56%)" }, color: { background: boardColor(line) },
  };

  return (
    <div className="space-y-4">
      {failed && !ready ? (
        <div className="grid h-48 place-content-center justify-items-center gap-3 rounded-pond bg-raised text-center text-muted">
          <p role="alert">{t.card.failed}</p><Button size="sm" onClick={() => setFailed(false)}><RotateCw className="size-4" aria-hidden />{t.card.again}</Button>
        </div>
      ) : preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={preview.url} src={preview.url} alt={alt} className="card-preview mx-auto block max-h-[min(52dvh,34rem)] w-auto max-w-full rounded-[14px] shadow-lift" />
      ) : <CardWaiting />}
      <fieldset className="flex items-center justify-center gap-1">
        <legend className="sr-only">{t.card.look}</legend>
        {LOOKS.map((choice, index) => (
          <label key={choice} className="wash flex cursor-pointer items-center gap-2 rounded-drop px-3 py-1.5 text-sm font-semibold text-muted has-checked:text-ink has-focus-visible:outline-2">
            <input type="radio" name="card-look" className="sr-only" checked={look === choice} onChange={() => pick(choice)} />
            <span aria-hidden data-shape={index} style={swatches[choice]} className={cn("pebble size-7", choice === "light" && "brightness-95")} />{t.card.looks[choice]}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap justify-center gap-2">
        {sendable && <Button variant="signal" onClick={() => void send()}><Send className="size-4.5" aria-hidden />{t.card.send}</Button>}
        <Button variant={sendable ? "outline" : "signal"} disabled={!ready} done={saved} onClick={save}>{!saved && <Download className="size-4.5" aria-hidden />}<span role="status">{saved ? t.card.saved : t.card.save}</span></Button>
        {!sendable && canCopy() && <Button disabled={!ready} done={copied} onClick={() => void copy()}>{!copied && <Copy className="size-4.5" aria-hidden />}<span role="status">{copied ? t.card.copied : t.card.copy}</span></Button>}
      </div>
    </div>
  );
}
