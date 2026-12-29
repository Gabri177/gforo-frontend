import { Award, Ban, Blocks, Eraser, FileX2, FlagTriangleRight, Globe, History, IdCard, ImagePlay, KeyRound, LayoutGrid, Lock, LockOpen, LogOut, MailCheck, Megaphone, Mic, MicOff, Pin, Radio, RotateCcw, ShieldCheck, Shrink, Trash2, UserRoundX, VenetianMask, UsersRound, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrickIcon } from "@/components/brick/brick-icon";
import { ConnectIcon } from "@/components/connect/pictures";
import { ExactTime } from "@/components/chat/chat-time";
import { SortTabs } from "@/components/post/feed";
import { Pagination } from "@/components/post/pagination";
import { AuthorLink } from "@/components/ui/author-link";
import { Await } from "@/components/ui/await";
import { Empty } from "@/components/ui/empty";
import { Mark, type Icon } from "@/components/ui/mark";
import { PageTitle } from "@/components/ui/page-title";
import { LOG_KINDS, roleName } from "@/lib/admin";
import { getLog } from "@/lib/api/admin";
import { PAGE_SIZE } from "@/lib/api/queries";
import { displayName, isFeatured, isPinned, type AdminAction, type LogEntry } from "@/lib/api/types";
import type { Dictionary, Lang } from "@/lib/i18n/dictionaries";
import { siteWords } from "@/lib/i18n/features/site";
import { uploadWords } from "@/lib/i18n/features/uploads";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { SIZE_KEYS, writeMb, type Compression } from "@/lib/uploads";
import { SITE_TIMES, type SiteSettings } from "@/lib/site-address";
import { pageNumber, toPlainText } from "@/lib/utils";
import { allowed } from "../guard";
import { PersonFilter } from "./person-filter";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.log, robots: { index: false } };
}

export default async function LogPage({ searchParams }: PageProps<"/[lang]/admin/log">) {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={History} tone={6} intro={t.log.intro}>{t.admin.log}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Log searchParams={searchParams} /></Await>
    </>
  );
}

const KIND_ICONS = { CONTENT: Eraser, PEOPLE: UsersRound, SITE: Blocks };

async function Log({ searchParams }: Pick<PageProps<"/[lang]/admin/log">, "searchParams">) {
  const [query, t, lang, user] = await Promise.all([searchParams, getDictionary(), getLang(), allowed("log:info:any", "/admin/log")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const kind = LOG_KINDS.find((name) => name.toLowerCase() === query.kind);
  const wanted = [query.who].flat()[0] ?? "";
  const person = /^[1-9]\d{0,15}$/.test(wanted) ? Number(wanted) : undefined;
  const page = pageNumber(query.page);
  const { logs, totalRows, people } = await getLog(page, kind, person);
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number, only: string | undefined = kind) => {
    const next = new URLSearchParams({ ...(only && { kind: only.toLowerCase() }), ...(person && { who: String(person) }), ...(n > 1 && { page: String(n) }) });
    return next.size ? `/admin/log?${next}` : "/admin/log";
  };
  if (page > last) redirect(href(last));
  const canOpenBin = can(user, ["post:delete:any", "comment:delete:any"]);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <SortTabs items={[{ href: href(1, ""), label: t.log.all, icon: History, active: !kind }, ...LOG_KINDS.map((name) => ({ href: href(1, name), label: t.log.kind[name], icon: KIND_ICONS[name], active: name === kind }))]} />
        {(people.length > 1 || person) && <PersonFilter value={person ? String(person) : ""} kind={kind?.toLowerCase()} people={people.map((one) => ({ id: one.id, name: displayName(one, t) }))} />}
      </div>
      {logs.length
        ? <ul className="ripple-list panel px-4 py-1.5 sm:px-6">{logs.map((entry) => <Row key={entry.id} entry={entry} canOpenBin={canOpenBin} t={t} lang={lang} />)}</ul>
        : <Empty pet="reading" icon={History} tone={6}>{kind || person ? t.log.noMatch : t.log.none}</Empty>}
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

/** 颜色也分得清轻重：删和停用是红的，恢复是绿的，别的看属于哪一类。 */
const LOOKS: Record<AdminAction, [Icon, tone: number]> = {
  CANVAS_WIPE: [Eraser, 8], POST_DELETE: [Trash2, 8], POST_RESTORE: [RotateCcw, 5], POST_TYPE: [Pin, 1], POST_LOCK: [Lock, 2], POST_UNLOCK: [LockOpen, 5], COMMENT_DELETE: [Trash2, 8], COMMENT_RESTORE: [RotateCcw, 5], PASSAGE_DELETE: [Trash2, 8], FILE_DELETE: [FileX2, 8], REPORT_HANDLE: [FlagTriangleRight, 1],
  USER_MUTE: [MicOff, 8], USER_UNMUTE: [Mic, 5], USER_DISABLE: [Ban, 8], USER_ACTIVATE: [RotateCcw, 5], USER_CLOSE: [UserRoundX, 8], USER_PASSWORD: [KeyRound, 4], USER_LOGOUT: [LogOut, 4], USER_ROLE: [IdCard, 3], BRICK_GRANT: [BrickIcon, 1], TITLE_GRANT: [Award, 3], TITLE_REVOKE: [Award, 4],
  ROLE_ADD: [IdCard, 6], ROLE_UPDATE: [IdCard, 6], ROLE_DELETE: [IdCard, 8], BOARD_ADD: [LayoutGrid, 6], BOARD_UPDATE: [LayoutGrid, 6], BOARD_CATEGORY: [LayoutGrid, 6], PROPOSAL_REJECT: [BrickIcon, 4], PROPOSAL_GOAL: [BrickIcon, 6],
  ANNOUNCEMENT_ADD: [Megaphone, 6], ANNOUNCEMENT_UPDATE: [Megaphone, 6], ANNOUNCEMENT_DELETE: [Megaphone, 8], ANNOUNCEMENT_ORDER: [Megaphone, 6], TITLE_ADD: [Award, 6], TITLE_UPDATE: [Award, 6], TITLE_DELETE: [Award, 8],
  BROADCAST_SEND: [Radio, 6], BROADCAST_UPDATE: [Radio, 6], BROADCAST_DELETE: [Radio, 8], COMMUNITY_SAVE: [ShieldCheck, 6], MAIL_SAVE: [MailCheck, 6], GOOGLE_SAVE: [KeyRound, 6], UPLOAD_SAVE: [ImagePlay, 6], COMPRESS_SAVE: [Shrink, 6], MEDIA_RETRY: [RotateCcw, 6], MEDIA_OLDER_START: [Shrink, 6], MEDIA_OLDER_STOP: [Shrink, 4], CONNECT_SAVE: [ConnectIcon, 6], SITE_SAVE: [Globe, 6], AI_SAVE: [Sparkles, 6], AUTHOR_REVEAL: [VenetianMask, 4],
};

type Detail = { postId?: number; hours?: number; reason?: string; note?: string; approved?: boolean; amount?: number; people?: number; painters?: string; title?: string; hidden?: boolean; before?: unknown; after?: unknown; /** 每一级能传多大，改了哪几样。没有 name 的是还没有等级的人 */ sizes?: { name?: string; before: (number | null)[]; after: (number | null)[] }[] };

function parse(detail: string | null): Detail {
  try {
    return (JSON.parse(detail ?? "{}") ?? {}) as Detail;
  } catch {
    return {}; // 太长被截断的，前面那一句照样能看
  }
}

/** 做了什么。有几种要看细节才说得准。 */
function sentence({ action }: LogEntry, { before, after, approved, amount = 0, people }: Detail, t: Dictionary): string {
  if (action === "REPORT_HANDLE" && approved === false) return t.log.fine;
  if (action === "BRICK_GRANT") return people === undefined ? t.log.bricks(amount) : t.log.bricksAll(people, amount);
  if (action === "POST_TYPE" && typeof before === "number" && typeof after === "number") {
    const pin = isPinned(before) !== isPinned(after);
    const feature = isFeatured(before) !== isFeatured(after);
    if (pin && !feature) return isPinned(after) ? t.log.pin : t.log.unpin;
    if (feature && !pin) return isFeatured(after) ? t.log.feature : t.log.unfeature;
  }
  return t.log.action[action];
}

/** 对谁、对什么做的，点得开的给地址。 */
function target({ action, targetType, targetId, targetName }: LogEntry, { postId, approved, hidden }: Detail, t: Dictionary): { name: string; href?: string } | null {
  const gone = action === "POST_DELETE" || action === "COMMENT_DELETE" || (action === "REPORT_HANDLE" && approved === true);
  switch (targetType) {
    case "USER": return { name: targetName ?? t.thread.deletedUser, href: `/user/${targetId}` };
    case "POST": return targetName === null ? null : { name: targetName, href: gone ? undefined : `/post/${targetId}` };
    case "COMMENT": return targetName === null ? null : { name: toPlainText(targetName) || `[${t.editor.picture}]`, href: gone || !postId ? undefined : `/post/${postId}?reply=${targetId}` };
    case "BOARD": return targetName === null ? null : { name: targetName, href: hidden ? undefined : `/board/${targetId}` };
    case "MESSAGE": return { name: t.log.message };
    default: return targetName === null ? null : { name: action.startsWith("ROLE_") ? roleName(t, targetName) : targetName };
  }
}

/** 网站设置改了哪几样，一样一行 */
function siteChanges(before: SiteSettings, after: SiteSettings, w: (typeof siteWords)["zh"]): string[] {
  const address = before.address !== after.address && `${w.addressHeading}: ${before.address ?? w.none} → ${after.address ?? w.none}`;
  return [address, ...SITE_TIMES.map((key) => before[key] !== after[key] && `${w.time[key]}: ${before[key]} → ${after[key]} ${w.unit[key]}`)].filter((line) => line !== false);
}

/** 自动压缩设成了什么 */
function compression(value: unknown, w: (typeof uploadWords)["zh"]): string {
  const { enabled, quality, maxSide } = value as Compression;
  return enabled ? `${w.quality[quality]}, ${maxSide} px` : w.off;
}

const SIZES_SHOWN = 3;

/** 能传多大，从多少改成多少，一个称号一行。改了很多的先列几个。 */
function Sizes({ sizes, lang }: { sizes: NonNullable<Detail["sizes"]>; lang: Lang }) {
  const w = uploadWords[lang];
  const mb = (value: number | null) => (value === null ? w.log.none : writeMb(value));
  const list = (rows: typeof sizes) => (
    <ul className="space-y-0.5">
      {rows.map(({ name, before, after }, index) => (
        <li key={index} className="wrap-anywhere tabular-nums"><span className="mr-2 font-medium text-ink">{name ?? w.log.start}</span>{SIZE_KEYS.flatMap((key, at) => (before[at] === after[at] ? [] : [w.log.from(w.cols[key], mb(before[at]), mb(after[at]))])).join(" · ")}</li>
      ))}
    </ul>
  );
  return (
    <div className="mt-1 text-[15px] text-muted">
      {list(sizes.slice(0, SIZES_SHOWN))}
      {sizes.length > SIZES_SHOWN && <details className="mt-0.5"><summary className="w-fit cursor-pointer text-[13px] font-semibold text-link hover:underline">{w.log.more(sizes.length - SIZES_SHOWN)}</summary><div className="mt-0.5">{list(sizes.slice(SIZES_SHOWN))}</div></details>}
    </div>
  );
}

function details({ action }: LogEntry, { painters, hours, reason, note, title, hidden, before, after }: Detail, t: Dictionary, lang: Lang): string[] {
  const roles = (names: unknown) => (Array.isArray(names) ? names.map((name) => roleName(t, String(name))).join(" + ") : "");
  return [
    hours !== undefined && (t.admin.muteHours[hours] ?? t.errors.seconds(hours * 3600)),
    title,
    painters && t.log.painters(painters),
    action === "USER_ROLE" && `${roles(before)} → ${roles(after)}`,
    action === "PROPOSAL_GOAL" && `${before} → ${after}`,
    action === "COMPRESS_SAVE" && !!before && !!after && `${compression(before, uploadWords[lang])} → ${compression(after, uploadWords[lang])}`,
    ...(action === "SITE_SAVE" && before && after ? siteChanges(before as SiteSettings, after as SiteSettings, siteWords[lang]) : []),
    hidden && t.log.hidden,
    reason && t.log.reason(reason),
    note && t.log.note(note),
  ].filter((line): line is string => typeof line === "string" && line !== "");
}

function Row({ entry, canOpenBin, t, lang }: { entry: LogEntry; canOpenBin: boolean; t: Dictionary; lang: Lang }) {
  const [icon, tone] = LOOKS[entry.action];
  const detail = parse(entry.detail);
  const about = target(entry, detail, t);
  const lines = details(entry, detail, t, lang);
  const inBin = canOpenBin && (entry.action === "POST_DELETE" || entry.action === "COMMENT_DELETE");
  const name = about && (about.href ? <Link href={about.href} className="font-medium text-link hover:underline">{about.name}</Link> : <span className="font-medium">{about.name}</span>);
  // 对方的名字写在句子里，帖子和回复另起一行
  const [before, after] = sentence(entry, detail, t).split("@");
  return (
    <li className="flex items-start gap-3.5 py-3">
      <Mark icon={icon} tone={tone} className="size-10" />
      <div className="min-w-0 flex-1 leading-snug">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 wrap-anywhere"><AuthorLink user={entry.actor} name={displayName(entry.actor, t)} className="mr-1.5 inline-flex align-bottom font-semibold" />{before}{after !== undefined && name}{after}</p>
          <ExactTime iso={entry.createTime} className="shrink-0 text-[13px] text-muted tabular-nums" />
        </div>
        {after === undefined && about && <p className="mt-0.5 flex flex-wrap items-baseline gap-x-3"><span className="line-clamp-2 min-w-0 wrap-anywhere">{name}</span>{inBin && <Link href={`/admin/deleted${entry.action === "COMMENT_DELETE" ? "?tab=replies" : ""}`} className="text-[13px] font-semibold text-link hover:underline">{t.log.toBin}</Link>}</p>}
        {lines.length > 0 && <p className="mt-0.5 text-[15px] text-muted wrap-anywhere">{lines.join(" · ")}</p>}
        {Array.isArray(detail.sizes) && detail.sizes.length > 0 && <Sizes sizes={detail.sizes} lang={lang} />}
      </div>
    </li>
  );
}
