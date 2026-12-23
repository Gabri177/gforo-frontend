"use client";

import { Play } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { imageSize, pictureShape } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { FileCard } from "./file-card";
import { useNear } from "./use-near";

const clock = (seconds: number) => {
  const whole = Math.round(seconds);
  const [h, m, s] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60];
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s).padStart(2, "0")}`;
};

/** 播放按钮：一滴会晃的水。 */
export function PlayDrop({ className }: { className?: string }) {
  return <span aria-hidden className={cn("play-drop grid place-items-center text-on-signal", className)}><Play className="relative ml-[8%] size-[42%] fill-current" strokeWidth={0} /></span>;
}

/** 每个视频的第一个画面，存成图。 */
const stills = new Map<string, string>();
const STILL_WIDTH = 960;

/** 把视频现在的画面存成图。还没有画面时是全黑或透明的，不能存。 */
function takeStill(video: HTMLVideoElement, key: string) {
  const { videoWidth, videoHeight } = video;
  if (stills.has(key) || !videoWidth || !videoHeight) return stills.get(key);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  const scale = Math.min(1, STILL_WIDTH / videoWidth);
  canvas.width = Math.round(videoWidth * scale);
  canvas.height = Math.round(videoHeight * scale);
  try {
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const probe = document.createElement("canvas");
    probe.width = probe.height = 8;
    const small = probe.getContext("2d");
    small?.drawImage(canvas, 0, 0, 8, 8);
    if (!small?.getImageData(0, 0, 8, 8).data.some((value, index) => index % 4 < 3 && value > 12)) return;
    stills.set(key, canvas.toDataURL("image/jpeg", 0.82));
  } catch { return; }
  return stills.get(key);
}

type Props = { href: string; name: string; size?: string; /** 在列表里：小一点，不带下载卡片 */ compact?: boolean };

/** 站内传的视频。先显示第一个画面，点一下就地播放；同时只放一个，离开这一页就停。 */
export function VideoPlayer({ href, name, size, compact = false }: Props) {
  const t = useDictionary();
  const video = useRef<HTMLVideoElement>(null);
  const [box, near] = useNear<HTMLSpanElement>();
  const [playing, setPlaying] = useState(false);
  const [length, setLength] = useState(0);
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [file] = href.split("#");
  // Safari 换页时会丢掉视频的画面，只剩黑底。真正放起来之前，一直盖着第一个画面的图
  const [still, setStill] = useState(() => stills.get(file));
  const [started, setStarted] = useState(false);
  const keepStill = ({ currentTarget }: { currentTarget: HTMLVideoElement }) => { if (!started) setStill(takeStill(currentTarget, file)); };
  const known = measured ?? imageSize(href) ?? { width: 1280, height: 720 };
  // 换到别的页面后，这一页只是藏起来了，不停下来会一直有声音
  useLayoutEffect(() => {
    const element = video.current;
    return () => element?.pause();
  }, []);

  if (failed) {
    if (compact) return null;
    return <span className="my-1 block space-y-1.5"><span className="block text-sm text-muted">{t.files.videoFailed}</span><FileCard href={href} name={name} size={size} /></span>;
  }
  const play = () => {
    setPlaying(true);
    void video.current?.play().catch(() => {});
  };
  const tallest = compact ? 24 : 32;
  return (
    <span className={cn("block max-w-full", compact ? "mt-3" : "my-1 space-y-2")}>
      <span ref={box} data-shape={pictureShape(href)} style={{ aspectRatio: `${known.width} / ${known.height}`, width: `min(100%, ${(tallest * known.width) / known.height}rem)` }}
        className={cn("picture relative block bg-raised [--dip:min(10px,3.5%)]", compact && "z-10")}>
        {/* #t：没有封面图时，让各家浏览器都先画出一个画面 */}
        <video ref={video} src={near ? `${file}#t=0.1` : undefined} controls={playing} playsInline preload="metadata" aria-label={name} /* 播放时往里收一点，四角的按钮才不会被弯边切掉 */
          className={cn("absolute object-cover transition-[inset,width,height,border-radius] duration-500 ease-(--flow) fullscreen:rounded-none fullscreen:object-contain", playing ? "inset-2.5 size-[calc(100%-1.25rem)] rounded-[14px]" : "inset-0 size-full bg-black/90")}
          onLoadedMetadata={({ currentTarget: { videoWidth: width, videoHeight: height, duration } }) => { if (width && height) setMeasured({ width, height }); if (Number.isFinite(duration)) setLength(duration); }}
          onLoadedData={keepStill} onSeeked={keepStill} onPlaying={() => setStarted(true)}
          onPlay={(event) => { setPlaying(true); document.querySelectorAll("video, audio").forEach((other) => { if (other !== event.currentTarget) (other as HTMLMediaElement).pause(); }); }}
          onError={() => setFailed(true)} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {still && !started && <img src={still} alt="" decoding="sync" className="pointer-events-none absolute inset-0 size-full object-cover" />}
        {!playing && (
          <button type="button" onClick={play} aria-label={t.files.play(name)} className="group absolute inset-0 grid size-full cursor-pointer place-items-center">
            <PlayDrop className="size-16 transition-transform duration-300 group-hover:scale-110 group-active:scale-95" />
            {length > 0 && <span className="absolute right-3 bottom-3 rounded-drop bg-black/65 px-2 text-[13px] leading-6 font-semibold text-white tabular-nums">{clock(length)}</span>}
          </button>
        )}
      </span>
      {!compact && <FileCard href={href} name={name} size={size} />}
    </span>
  );
}
