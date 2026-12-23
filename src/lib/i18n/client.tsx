"use client";

import { createContext, use, type ReactNode } from "react";
import { DEFAULT_LANG, dictionaries, type Lang } from "./dictionaries";

const LangContext = createContext<Lang>(DEFAULT_LANG);

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext value={lang}>{children}</LangContext>;
}

export const useLang = () => use(LangContext);
export const useDictionary = () => dictionaries[use(LangContext)];
