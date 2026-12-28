"use client";

import { useEffect, useRef } from "react";
import { calm } from "@/lib/motion";
import type { Hour } from "@/lib/town/hour";
import type { Weather } from "@/lib/town/types";

type Bit = { x: number; y: number; speed: number; size: number; phase: number };
type Draw = (pen: CanvasRenderingContext2D, bits: Bit[], width: number, height: number, time: number, step: number) => void;

const many = (count: number, width: number, height: number): Bit[] => Array.from({ length: count }, () => ({ x: Math.random() * width, y: Math.random() * height, speed: 0.6 + Math.random() * 0.8, size: Math.random(), phase: Math.random() * 7 }));

/** 雨：斜斜的一道一道，落到水面溅开一圈 */
const rain: Draw = (pen, bits, width, height, _time, step) => {
  const water = height - 44;
  pen.lineWidth = 1.3;
  pen.lineCap = "round";
  pen.beginPath();
  for (const bit of bits) {
    const long = 9 + bit.size * 10;
    pen.moveTo(bit.x, bit.y);
    pen.lineTo(bit.x - long * 0.24, bit.y + long);
    bit.y += bit.speed * 620 * step;
    bit.x -= bit.speed * 148 * step;
    const floor = water + bit.phase * 6;
    if (bit.y > floor) { bit.phase = Math.random() * 7; pen.moveTo(bit.x + 5, floor); pen.ellipse(bit.x, floor, 5, 1.6, 0, 0, Math.PI * 2); bit.y = -20 - Math.random() * 60; bit.x = Math.random() * width * 1.25; }
  }
  pen.stroke();
};

/** 微风：几片叶子打着转飘过去 */
const leaves: Draw = (pen, bits, width, height, time, step) => {
  for (const bit of bits) {
    const sway = Math.sin(time * 1.6 * bit.speed + bit.phase);
    pen.save();
    pen.translate(bit.x, bit.y + sway * 9);
    pen.rotate(sway * 1.1 + bit.phase);
    pen.beginPath();
    const r = 3 + bit.size * 3;
    pen.moveTo(-r, 0);
    pen.quadraticCurveTo(0, -r * 0.95, r, 0);
    pen.quadraticCurveTo(0, r * 0.95, -r, 0);
    pen.fill();
    pen.restore();
    bit.x += bit.speed * 46 * step;
    bit.y += bit.speed * 7 * step;
    if (bit.x > width + 20 || bit.y > height * 0.86) { bit.x = -20 - Math.random() * width * 0.4; bit.y = height * (0.1 + Math.random() * 0.5); }
  }
};

/** 晴天：一点一点的光往上浮 */
const motes: Draw = (pen, bits, width, height, time, step) => {
  for (const bit of bits) {
    pen.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(time * 0.8 * bit.speed + bit.phase));
    pen.beginPath();
    pen.ellipse(bit.x + Math.sin(time * 0.5 + bit.phase) * 12, bit.y, 1.4 + bit.size * 1.8, 1.7 + bit.size * 2, 0.4, 0, Math.PI * 2);
    pen.fill();
    bit.y -= bit.speed * 10 * step;
    if (bit.y < height * 0.12) { bit.y = height * 0.88; bit.x = Math.random() * width; }
  }
  pen.globalAlpha = 1;
};

/** 流星：一颗一颗划过去，拖着尾巴 */
const meteors: Draw = (pen, bits, width, height, _time, step) => {
  for (const bit of bits) {
    // phase 是还要等多久才出现
    if (bit.phase > 0) { bit.phase -= step; continue; }
    const long = 70 + bit.size * 90, [dx, dy] = [-0.86, 0.5];
    const tail = pen.createLinearGradient(bit.x, bit.y, bit.x - dx * long, bit.y - dy * long);
    tail.addColorStop(0, "rgb(255 246 205 / 0.95)");
    tail.addColorStop(1, "rgb(255 246 205 / 0)");
    pen.strokeStyle = tail;
    pen.lineWidth = 1.6 + bit.size * 1.4;
    pen.lineCap = "round";
    pen.beginPath();
    pen.moveTo(bit.x, bit.y);
    pen.lineTo(bit.x - dx * long, bit.y - dy * long);
    pen.stroke();
    bit.x += dx * 640 * bit.speed * step;
    bit.y += dy * 640 * bit.speed * step;
    if (bit.y > height * 0.62 || bit.x < -160) { bit.x = width * (0.25 + Math.random() * 0.95); bit.y = -30; bit.phase = Math.random() * 5; }
  }
};

const LOOKS: Partial<Record<Weather["sky"], { draw: Draw; count: (width: number) => number; colour: (dark: boolean) => string }>> = {
  RAIN: { draw: rain, count: (width) => Math.min(150, width / 7), colour: (dark) => (dark ? "rgb(170 200 235 / 0.42)" : "rgb(62 92 118 / 0.42)") },
  BREEZE: { draw: leaves, count: (width) => Math.min(12, 4 + width / 140), colour: (dark) => (dark ? "rgb(150 190 170 / 0.55)" : "rgb(108 156 96 / 0.75)") },
  SUNNY: { draw: motes, count: (width) => Math.min(34, width / 32), colour: (dark) => (dark ? "rgb(255 226 140 / 0.7)" : "rgb(255 255 255 / 0.95)") },
  METEOR: { draw: meteors, count: (width) => Math.min(9, 4 + width / 220), colour: () => "" },
};

/** 天上飘的东西，画在一张透明的画布上。看不见时停下；系统要求少动时只画一张不动的。 */
export function WeatherEffects({ sky, hour, awake }: { sky: Weather["sky"]; hour: Hour; awake: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const look = LOOKS[sky], pen = canvas.current?.getContext("2d");
    if (!look || !pen || !awake) return;
    const board = pen.canvas;
    let [width, height, frame, last] = [0, 0, 0, 0];
    let bits: Bit[] = [];
    const paint = (time: number) => {
      // 切走再回来时不要一下子跳很远
      const step = Math.min(0.05, last ? (time - last) / 1000 : 0.016);
      last = time;
      pen.clearRect(0, 0, width, height);
      pen.strokeStyle = pen.fillStyle = look.colour(hour === "night") || "#fff";
      look.draw(pen, bits, width, height, time / 1000, step);
      if (!calm()) frame = requestAnimationFrame(paint);
    };
    const fit = new ResizeObserver(([entry]) => {
      const sharp = Math.min(devicePixelRatio, 1.5);
      ({ width, height } = entry.contentRect);
      board.width = width * sharp;
      board.height = height * sharp;
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      bits = many(Math.round(look.count(width)), width, height * 0.85);
      if (sky === "METEOR") bits.forEach((bit, i) => { bit.x = width * (0.3 + Math.random() * 0.8); bit.y = Math.random() * height * 0.3; bit.phase = calm() ? 0 : i * 0.7; });
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    });
    fit.observe(board);
    return () => { fit.disconnect(); cancelAnimationFrame(frame); };
  }, [sky, hour, awake]);
  return <canvas ref={canvas} aria-hidden className="town-weather" />;
}
