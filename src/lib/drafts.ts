"use client";

import { useSyncExternalStore } from "react";

/**
 * 写了一半的内容自动存在这个浏览器里，关掉页面、断网、登录过期都不会丢。
 * 名字里带账号，换个人登录看不到；退出登录时全部清掉。
 */
const PREFIX = "gf_draft:";
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

const texts = new Map<string, string>();
const listeners = new Set<() => void>();
let works: boolean | undefined;

/** 浏览器不让存（隐私模式、存满了）时返回 false，这时离开页面前要提醒。 */
export function canSaveDrafts(): boolean {
  if (works === undefined) {
    try {
      localStorage.setItem(`${PREFIX}test`, "");
      localStorage.removeItem(`${PREFIX}test`);
      works = true;
      dropOld();
    } catch {
      works = false;
    }
  }
  return works;
}

const savedKeys = () => Object.keys(localStorage).filter((key) => key.startsWith(PREFIX));

function dropOld() {
  for (const key of savedKeys()) {
    try {
      if (Date.now() - JSON.parse(localStorage.getItem(key) ?? "").at < KEEP_MS) continue;
    } catch { /* 读不懂的也删掉 */ }
    localStorage.removeItem(key);
  }
}

export const draftKey = (userId: number, place: string) => `${PREFIX}${userId}:${place}`;

export function readDraft(key: string): string {
  let text = texts.get(key);
  if (text === undefined) {
    try {
      const saved: unknown = canSaveDrafts() ? JSON.parse(localStorage.getItem(key) ?? "null")?.text : null;
      text = typeof saved === "string" ? saved : "";
    } catch {
      text = "";
    }
    texts.set(key, text);
  }
  return text;
}

export function writeDraft(key: string, text: string) {
  texts.set(key, text);
  if (canSaveDrafts()) {
    try {
      if (text.trim()) localStorage.setItem(key, JSON.stringify({ text, at: Date.now() }));
      else localStorage.removeItem(key);
    } catch {
      works = false;
    }
  }
  listeners.forEach((listener) => listener());
}

/** 公用电脑上，退出登录后不留下任何内容。 */
export function clearDrafts() {
  texts.clear();
  if (canSaveDrafts()) savedKeys().forEach((key) => localStorage.removeItem(key));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** 一个会自动保存的输入框的内容。同一个帖子的每一页共用一份，翻页时草稿还在。 */
export function useDraft(key: string): [text: string, setText: (text: string) => void] {
  const text = useSyncExternalStore(subscribe, () => readDraft(key), () => "");
  return [text, (next) => writeDraft(key, next)];
}
