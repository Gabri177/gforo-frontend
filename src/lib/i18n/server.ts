import "server-only";
import { lang as rootLang } from "next/root-params";
import { DEFAULT_LANG, dictionaries, isLang, type Lang } from "./dictionaries";

export async function getLang(): Promise<Lang> {
  const value = await rootLang();
  return isLang(value) ? value : DEFAULT_LANG;
}

export async function getDictionary() {
  return dictionaries[await getLang()];
}
