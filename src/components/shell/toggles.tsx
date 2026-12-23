"use client";

import { Moon, Sun } from "lucide-react";
import { useDictionary, useLang } from "@/lib/i18n/client";
import type { Lang } from "@/lib/i18n/dictionaries";
import { calm } from "@/lib/motion";
import { iconButtonStyles } from "./styles";

/** 新的颜色从点的地方漫开。 */
export function toggleTheme(from?: Element | null) {
  const root = document.documentElement;
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  const apply = () => { root.dataset.theme = next; };
  const box = from?.getBoundingClientRect();
  if (box) {
    root.style.setProperty("--flood-x", `${box.left + box.width / 2}px`);
    root.style.setProperty("--flood-y", `${box.top + box.height / 2}px`);
  }
  if (typeof document.startViewTransition === "function" && !calm()) {
    // 这时整个屏幕是一张图，换页用的那些名字都先不算
    root.dataset.flood = "";
    const done = () => { delete root.dataset.flood; };
    document.startViewTransition(apply).finished.then(done, done);
  } else apply();
  try { localStorage.setItem("gf_theme", next); } catch { /* 隐私模式下不保存 */ }
}

export function toggleLang(lang: Lang) {
  document.cookie = `gf_lang=${lang === "zh" ? "en" : "zh"}; path=/; max-age=31536000; samesite=lax`;
  location.reload();
}

export function ThemeToggle() {
  const t = useDictionary();
  return (
    <button type="button" onClick={(event) => toggleTheme(event.currentTarget)} aria-label={t.nav.theme} title={t.nav.theme} className={iconButtonStyles}>
      <Sun className="size-5 not-dark:hidden" aria-hidden />
      <Moon className="size-5 dark:hidden" aria-hidden />
    </button>
  );
}

export function LangToggle() {
  const t = useDictionary();
  const lang = useLang();
  return (
    <button type="button" onClick={() => toggleLang(lang)} aria-label={t.nav.language} title={t.nav.language} className={iconButtonStyles}>
      <span aria-hidden className="text-[15px] font-semibold">{t.nav.languageShort}</span>
    </button>
  );
}
