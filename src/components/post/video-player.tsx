"use client";

import { Play } from "lucide-react";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { fileKeyOf, imageSize, pictureShape } from "@/lib/files";
import { useDictionary, useLang } from "@/lib/i18n/client";
import type { Lang } from "@/lib/i18n/dictionaries";
import { mediaWords } from "@/lib/i18n/features/media";
import { cn } from "@/lib/utils";
import { FileCard } from "./file-card";
import { refreshFileState, useFileState } from "./use-file-state";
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

/**
 * 站内传的视频。先显示封面，点一下就地播放；同时只放一个，离开这一页就停。
 * 刚传的会在后台压小：没开始放的，压好了自己换成小的那一份；已经在放的不换，一直放到完。
 */
export function VideoPlayer({ href, name, size, compact = false }: Props) {
  const t = useDictionary();
  const w = mediaWords[useLang()];
  const video = useRef<HTMLVideoElement>(null);
  const [box, near] = useNear<HTMLSpanElement>();
  const [playing, setPlaying] = useState(false);
  const [length, setLength] = useState(0);
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const [file] = href.split("#");
  const state = useFileState(fileKeyOf(file), near);
  /** 放起来以后就认准这一份 */
  const [held, setHeld] = useState<string | null>(null);
  const version = held ?? state?.version ?? "";
  /** 这个浏览器试过了：哪一份放得了，哪一份放不了 */
  const [tried, setTried] = useState<{ version: string; works: boolean } | null>(null);
  const works = tried?.version === version ? tried.works : undefined;
  /** 换一份以后从第几秒接着放 */
  const resume = useRef<number | null>(null);
  // Safari 换页时会丢掉视频的画面，只剩黑底。真正放起来之前，一直盖着第一个画面的图
  const [still, setStill] = useState(() => stills.get(file));
  const [started, setStarted] = useState(false);
  const poster = state?.poster ? `${file}?v=poster` : null;
  const cover = poster ?? still;
  /** 没有封面时加 #t，让各家浏览器都先画出一个画面。同一份只决定一次：封面后来才做好时地址不能变，一变就从头放了 */
  const [marked, setMarked] = useState<{ version: string; mark: string } | null>(null);
  if (state !== undefined && marked?.version !== version) setMarked({ version, mark: poster ? "" : "#t=0.1" });
  const keepStill = ({ currentTarget }: { currentTarget: HTMLVideoElement }) => { if (!started && !poster) setStill(takeStill(currentTarget, file)); };
  const known = measured ?? imageSize(href) ?? (state?.width && state.height ? { width: state.width, height: state.height } : { width: 1280, height: 720 });
  // 换到别的页面后，这一页只是藏起来了，不停下来会一直有声音
  useLayoutEffect(() => {
    const element = video.current;
    return () => element?.pause();
  }, []);

  if (works === false && !state?.pending) {
    if (compact) return null;
    return <span className="my-1 block space-y-1.5"><span className="block text-sm text-muted">{t.files.videoFailed}</span><FileCard href={href} name={state?.name ?? name} size={size} state={state} /></span>;
  }
  // 不是哪儿都能放的，先试一下，这个浏览器放得了才给播放按钮
  const unsure = !!state && !state.playable && works === undefined;
  const converting = works === false;
  const play = () => {
    setPlaying(true);
    // 点得太快，还没问到是哪一份：问到了再放
    if (state === undefined) return void (resume.current = 0);
    setHeld(version);
    void video.current?.play().catch(() => {});
  };
  // 放到一半断了：可能是原来那一份到时间删掉了。换成现在的，从刚才的地方接着放
  const recover = async (at: number) => {
    const now = await refreshFileState(fileKeyOf(file));
    if (!now || now.version === version) return setTried({ version, works: false });
    if (playing) resume.current = at;
    setHeld(playing ? now.version : null);
  };
  const tallest = compact ? 24 : 32;
  const source = state === undefined || converting ? undefined : `${file}${version ? `?v=${version}` : ""}${marked?.mark ?? ""}`;
  return (
    <span className={cn("block max-w-full", compact ? "mt-3" : "my-1 space-y-2")}>
      <span ref={box} data-shape={pictureShape(href)} style={{ aspectRatio: `${known.width} / ${known.height}`, width: `min(100%, ${(tallest * known.width) / known.height}rem)` }}
        className={cn("picture relative block bg-raised [--dip:min(10px,3.5%)]", compact && "z-10")}>
        <video ref={video} src={source} controls={playing} playsInline preload={poster && !unsure && !playing ? "none" : "metadata"} aria-label={name} /* 播放时往里收一点，四角的按钮才不会被弯边切掉 */
          className={cn("absolute object-cover transition-[inset,width,height,border-radius] duration-500 ease-(--flow) fullscreen:rounded-none fullscreen:object-contain", playing ? "inset-2.5 size-[calc(100%-1.25rem)] rounded-[14px]" : "inset-0 size-full bg-black/90")}
          onLoadedMetadata={({ currentTarget }) => {
            const { videoWidth: width, videoHeight: height, duration } = currentTarget;
            // 只认得声音、不认得画面的浏览器，不会报错，只是没有画面
            if (!width || !height) return setTried({ version, works: false });
            setMeasured({ width, height });
            setTried({ version, works: true });
            if (Number.isFinite(duration)) setLength(duration);
            if (resume.current === null) return;
            if (resume.current > 0) currentTarget.currentTime = resume.current;
            resume.current = null;
            void currentTarget.play().catch(() => {});
          }}
          onLoadedData={keepStill} onSeeked={keepStill} onPlaying={() => setStarted(true)}
          onPlay={(event) => { setPlaying(true); setHeld(version); document.querySelectorAll("video, audio").forEach((other) => { if (other !== event.currentTarget) (other as HTMLMediaElement).pause(); }); }}
          onError={({ currentTarget }) => void recover(currentTarget.currentTime)} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover && !started && <img src={cover} alt="" decoding="sync" className="pointer-events-none absolute inset-0 size-full object-cover" />}
        {converting && <Converting percent={state?.percent ?? 0} words={w} />}
        {!playing && !unsure && !converting && (
          <button type="button" onClick={play} aria-label={t.files.play(name)} className="group absolute inset-0 grid size-full cursor-pointer place-items-center">
            <PlayDrop className="size-16 transition-transform duration-300 group-hover:scale-110 group-active:scale-95" />
            {!!(state?.seconds || length) && <span className="absolute right-[9%] bottom-[11%] rounded-drop bg-black/65 px-2 text-[13px] leading-6 font-semibold text-white tabular-nums">{clock(state?.seconds || length)}</span>}
          </button>
        )}
      </span>
      {!compact && <FileCard href={href} name={state?.name ?? name} size={size} state={state} />}
    </span>
  );
}

/** 这个浏览器放不了原来的格式，等压好的那一份。水涨到哪儿，就是做到了哪儿。 */
function Converting({ percent, words: w }: { percent: number; words: (typeof mediaWords)[Lang] }) {
  return (
    <span className="absolute inset-0 grid place-items-center bg-black/45 p-4 text-center text-white">
      <span aria-hidden className="level" style={{ "--level": Math.max(0.05, percent / 100), "--water": "color-mix(in srgb, var(--signal) 42%, transparent)" } as CSSProperties} />
      <span role="status" className="relative max-w-64 rounded-stream bg-black/65 px-4 py-2.5 leading-snug">
        <span className="block font-semibold">{w.converting}{percent > 0 && <span aria-hidden className="ml-1.5 tabular-nums">{percent}%</span>}</span>
        <span className="mt-0.5 block text-[13px] text-white/80">{w.convertingHint}</span>
      </span>
    </span>
  );
}
