"use client";

import { Hash } from "lucide-react";
import { createContext, use, useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Avatar } from "@/components/ui/avatar";
import { displayName, type Author as FullAuthor, type Topic } from "@/lib/api/types";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { MENTIONABLE } from "@/lib/mentions";
import { isTopic, topicKey, TYPING_TOPIC } from "@/lib/topics";
import { compactNumber } from "@/lib/utils";

type Author = Pick<FullAuthor, "id" | "username" | "nickname" | "headerUrl">;
const PeopleContext = createContext<Author[]>([]);
/** 正在这个帖子里说话的人，打一个 @ 就先列出来。 */
export function PeopleProvider({ people, children }: { people: Author[]; children: ReactNode }) {
  return <PeopleContext value={people}>{children}</PeopleContext>;
}

const TYPING_NAME = /(?:^|[^A-Za-z0-9_@/.])@([\p{L}\p{N}_-]{0,20})$/u;
const MAX_SHOWN = 8;
/** 用拼音打字时，输入法会在还没选好的字母里加的空格和分隔号 */
const SPLITS = /[\s'’]/g;

type Kind = "@" | "#";
type Spot = { kind: Kind; /** @ 或 # 在第几个字 */ at: number; /** 写到第几个字 */ end: number; query: string; /** 拼音还没选好字 */ spelling: boolean };
type Option = { key: string; /** 选了以后放进正文的字，不带 @ 和 # */ insert: string; view: ReactNode };

/** 找过的名字，同一个词不用再问一遍 */
const people = new Map<string, Author[]>();

/** 边打边问服务器，停一小会儿才问。问过的词先用上次的结果。断网时返回上一次的，或者 null。 */
function useLookup<T>(address: "/people" | "/topics", query: string | undefined, found: Map<string, T[]>): { query: string; items: T[] } | null {
  const [results, setResults] = useState<{ query: string; items: T[] } | null>(null);
  useEffect(() => {
    if (query === undefined) return;
    const known = found.get(query);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (known) return setResults({ query, items: known });
      fetch(`${address}?${new URLSearchParams({ q: query })}`, { signal: controller.signal }).then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const items: T[] = await response.json();
        found.set(query, items);
        setResults({ query, items });
      }).catch(() => { /* 断网时只列出已经知道的 */ });
    }, known ? 0 : 160);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [address, query, found]);
  return results;
}

/** 可以 @ 的人：先是帖子里说过话的，再是搜到的。 */
function usePeople(typed: string | undefined): { options: Option[]; /** 没有叫这个名字的 */ nobody: boolean } {
  const near = use(PeopleContext);
  const query = typed?.toLowerCase();
  const results = useLookup("/people", query, people);
  if (query === undefined) return { options: [], nobody: false };
  const matches = (person: Author) => !query || [person.username, person.nickname ?? ""].some((name) => name.toLowerCase().includes(query));
  const shown = [...new Map([...near, ...(results?.items ?? [])].filter((person) => matches(person) && MENTIONABLE.test(person.username)).map((person) => [person.id, person])).values()].slice(0, MAX_SHOWN);
  return {
    options: shown.map((person) => ({ key: String(person.id), insert: person.username, view: <PersonView person={person} /> })),
    // 名字后面接着写了别的字，就不用再说“没找到”
    nobody: !!query && query.length <= 12 && !shown.length && results?.query === query && ![...near, ...[...people.values()].flat()].some(({ username }) => query.startsWith(username.toLowerCase())),
  };
}

/** 可以选的话题：正在打的这个排最前，后面是名字里有这几个字的。拼音还没选好字时，那几个字母不算新话题，找不到就先留着热门的。 */
function useTopics(typed: string | undefined, spelling: boolean): Option[] {
  const t = useDictionary();
  const lang = useLang();
  const key = typed === undefined ? undefined : topicKey(typed);
  // 话题天天在变，每次打开输入框重新问
  const [found] = useState(() => new Map<string, Topic[]>());
  const results = useLookup("/topics", key, found);
  if (typed === undefined || key === undefined) return [];
  const known = (results?.items ?? []).filter(({ name }) => topicKey(name).includes(key));
  const same = known.find(({ name }) => topicKey(name) === key);
  const topics = (spelling && !known.length ? found.get("") ?? [] : [...(same ? [same] : []), ...known.filter((topic) => topic !== same)]).slice(0, MAX_SHOWN);
  return [
    ...(!same && !spelling && isTopic(typed) ? [{ key: "new", insert: typed, view: <TopicView name={typed} note={results?.query === key ? t.editor.topicNew : ""} /> }] : []),
    ...topics.map(({ name, posts, replies }) => ({ key: topicKey(name), insert: name, view: <TopicView name={name} note={compactNumber(posts + replies, lang)} /> })),
  ];
}

/** 在输入框里打 @ 列出可以选的人，打 # 列出可以选的话题。write 收到换好的整段文字，和光标该停的位置。 */
export function useSuggest(area: RefObject<HTMLTextAreaElement | null>, write: (text: string, caret: number) => void) {
  const t = useDictionary();
  const [spot, setSpot] = useState<Spot | null>(null);
  /** 选中了第几个。话题一开始不选，这样打完话题按回车就是换行；人一开始选第一个 */
  const [chosen, setChosen] = useState(0);
  /** 按 Esc 关掉的是第几个字上的那个，写到别处之前不再弹出来。按 Esc 时可能同时触发 onSelect，所以要马上生效 */
  const closed = useRef(-1);
  /** 输入法正在选字时，从第几个字开始的；没在选字是 -1 */
  const composeFrom = useRef(-1);
  const named = usePeople(spot?.kind === "@" ? spot.query : undefined);
  const topics = useTopics(spot?.kind === "#" ? spot.query : undefined, !!spot?.spelling);
  const options = spot?.kind === "#" ? topics : named.options;
  const active = Math.min(chosen, options.length - 1);
  const first = (kind: Kind) => (kind === "@" ? 0 : -1);

  const update = () => {
    const element = area.current;
    const from = composeFrom.current;
    // 选着一段文字时不列。Safari 在拼音选字时，会把那几个字母算成选中的，要除外
    if (!element || (from < 0 && element.selectionStart !== element.selectionEnd)) return setSpot(null);
    const end = element.selectionEnd;
    const before = element.value.slice(0, end);
    const plain = from < 0 ? before : before.slice(0, from) + before.slice(from).replace(SPLITS, "");
    const name = TYPING_NAME.exec(plain);
    const typed = name ?? TYPING_TOPIC.exec(plain);
    if (!typed) {
      closed.current = -1;
      return setSpot(null);
    }
    const kind: Kind = name ? "@" : "#";
    const at = plain.length - typed[1].length - 1;
    if (at === closed.current) return setSpot(null);
    if (at !== spot?.at || typed[1] !== spot.query) setChosen(first(kind));
    setSpot({ kind, at, end, query: typed[1], spelling: from >= 0 });
  };
  const pick = ({ insert }: Option) => {
    const element = area.current;
    if (!element || !spot) return;
    const { length } = element.value;
    const put = () => {
      const rest = element.value.slice(spot.end + element.value.length - length);
      const text = `${spot.kind}${insert}${rest.startsWith(" ") ? "" : " "}`;
      setSpot(null);
      write(element.value.slice(0, spot.at) + text + rest, spot.at + insert.length + 2);
    };
    if (composeFrom.current < 0) return put();
    // 拼音还没选好字就点了人：光标去别处停一下再回来，输入法才会收尾，不然它会把字母再写一遍。
    // 停的地方也是输入框，手机键盘就不会收起来
    composeFrom.current = -1;
    const stop = document.createElement("textarea");
    stop.className = "pointer-events-none fixed top-1/3 left-0 size-px text-base opacity-0";
    stop.tabIndex = -1;
    stop.ariaHidden = "true";
    element.after(stop);
    stop.focus({ preventScroll: true });
    setSpot(null);
    setTimeout(() => { element.focus({ preventScroll: true }); stop.remove(); put(); }, 60);
  };
  /** 按钮点的：在光标那里放一个 @ 或 #。 */
  const start = (kind: Kind) => {
    const element = area.current;
    if (!element) return;
    const { value, selectionStart: from, selectionEnd: to } = element;
    const lead = from && /[A-Za-z0-9_@&#＃/.=?\\]/.test(value[from - 1]) ? ` ${kind}` : kind;
    element.focus();
    write(value.slice(0, from) + lead + value.slice(to), from + lead.length);
    closed.current = -1;
    setChosen(first(kind));
    setSpot({ kind, at: from + lead.length - 1, end: from + lead.length, query: "", spelling: false });
  };
  /** 返回 true 表示这个键已经用掉了。 */
  const onKeyDown = (event: KeyboardEvent): boolean => {
    if (!spot || !options.length || event.nativeEvent.isComposing || event.metaKey || event.ctrlKey) return false;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) setChosen(active < 0 ? (step > 0 ? 0 : options.length - 1) : (active + step + options.length) % options.length);
    else if (event.key === "Tab" || (event.key === "Enter" && active >= 0)) pick(options[Math.max(active, 0)]);
    else if (event.key === "Escape") { closed.current = spot.at; setSpot(null); } else return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  };
  return {
    start, onKeyDown, update, close: () => setSpot(null),
    /** 输入法正在选字，这时不能动输入框里的字 */
    isComposing: () => composeFrom.current >= 0,
    composing: {
      onCompositionStart: () => { composeFrom.current = area.current?.selectionStart ?? -1; },
      onCompositionEnd: () => { composeFrom.current = -1; update(); },
    },
    list: !spot ? null
      : options.length ? <Suggestions label={spot.kind === "@" ? t.editor.mentionList : t.editor.topicList} options={options} active={active} onPick={pick} />
      : spot.kind === "@" && named.nobody ? <p role="status" className="px-4 pb-2.5 text-sm text-muted">{t.editor.mentionNone(spot.query)}</p> : null,
  };
}

function Suggestions({ label, options, active, onPick }: { label: string; options: Option[]; active: number; onPick: (option: Option) => void }) {
  return (
    // 点的时候输入框不能失去光标，不然手机键盘会收起来。iPhone 的 Safari 只认 mousedown
    <ul role="listbox" aria-label={label} onMouseDown={(event) => event.preventDefault()} className="strip no-scrollbar flex gap-1.5 overflow-x-auto pt-0.5 pb-2.5">
      {options.map((option, index) => (
        <li key={option.key} role="option" aria-selected={index === active} ref={index === active ? (element) => element?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined} onClick={() => onPick(option)}
          className="pop flex h-10 max-w-52 shrink-0 cursor-pointer items-center gap-2 rounded-drop bg-surface pr-4 pl-1.5 text-sm font-semibold transition-colors hover:bg-signal/30 aria-selected:bg-signal/42" style={{ animationDelay: `${index * 25}ms` }}>
          {option.view}
        </li>
      ))}
    </ul>
  );
}

function PersonView({ person }: { person: Author }) {
  const name = displayName(person, person.username);
  return (
    <>
      <Avatar src={person.headerUrl} name={name} className="size-7 text-xs" />
      <span className="min-w-0 truncate">{name}</span>
      {name !== person.username && <span className="min-w-0 truncate font-normal text-muted">{person.username}</span>}
    </>
  );
}

function TopicView({ name, note }: { name: string; note: string }) {
  return (
    <>
      <Hash className="-mr-1 ml-1.5 size-4 shrink-0 text-[var(--line-6)]" strokeWidth={2.6} aria-hidden />
      <span className="min-w-0 truncate">{name}</span>
      {note && <span className="shrink-0 text-[13px] font-medium text-muted tabular-nums">{note}</span>}
    </>
  );
}
