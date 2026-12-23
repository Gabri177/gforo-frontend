import { DEFAULT_LANG, isLang, type Lang } from "./dictionaries";

/** 自己选过的语言优先，没选过就看浏览器，都不认识才用默认的。 */
export function chooseLang(saved?: string, accept?: string | null): Lang {
  if (isLang(saved)) return saved;
  const preferred = (accept ?? "")
    .split(",")
    .map((part) => part.trim().slice(0, 2).toLowerCase())
    .find(isLang);
  return preferred ?? DEFAULT_LANG;
}
