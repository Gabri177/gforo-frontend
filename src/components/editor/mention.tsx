"use client";

import { createContext, use, useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Avatar } from "@/components/ui/avatar";
import { displayName, type Author as FullAuthor } from "@/lib/api/types";
import { useDictionary } from "@/lib/i18n/client";
import { MENTIONABLE } from "@/lib/mentions";

type Author = Pick<FullAuthor, "id" | "username" | "nickname" | "headerUrl">;
const PeopleContext = createContext<Author[]>([]);
/** 正在这个帖子里说话的人，打一个 @ 就先列出来。 */
export function PeopleProvider({ people, children }: { people: Author[]; children: ReactNode }) {
  return <PeopleContext value={people}>{children}</PeopleContext>;
}

const TYPING = /(?:^|[^A-Za-z0-9_@/.])@([\p{L}\p{N}_-]{0,20})$/u;
const MAX_SHOWN = 8;
/** 找过的名字，同一个词不用再问一遍 */
const found = new Map<string, Author[]>();

type Spot = { /** @ 在第几个字 */ at: number; /** 写到第几个字 */ end: number; query: string };
/** 用拼音打字时，输入法会在还没选好的字母里加的空格和分隔号 */
const SPLITS = /[\s'’]/g;

async function look(query: string, signal: AbortSignal): Promise<Author[]> {
  const response = await fetch(`/people?${new URLSearchParams({ q: query })}`, { signal });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

/** 在输入框里打 @ 时列出可以选的人。write 收到换好的整段文字，和光标该停的位置。 */
export function useMention(area: RefObject<HTMLTextAreaElement | null>, write: (text: string, caret: number) => void) {
  const near = use(PeopleContext);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [results, setResults] = useState<{ query: string; people: Author[] } | null>(null);
  const [chosen, setChosen] = useState(0);
  /** 按 Esc 关掉的那个 @，不再弹出来 */
  const [closed, setClosed] = useState(-1);
  /** 输入法正在选字时，从第几个字开始的；没在选字是 -1 */
  const composeFrom = useRef(-1);
  const query = spot?.query.toLowerCase();

  useEffect(() => {
    if (query === undefined) return;
    const known = found.get(query);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (known) return setResults({ query, people: known });
      look(query, controller.signal).then((people) => {
        found.set(query, people);
        setResults({ query, people });
      }, () => { /* 断网时只列出帖子里的人 */ });
    }, known ? 0 : 160);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  const matches = (person: Author) => !query || [person.username, person.nickname ?? ""].some((name) => name.toLowerCase().includes(query));
  const people = spot ? [...new Map([...near.filter(matches), ...(results?.people ?? []).filter(matches)].filter(({ username }) => MENTIONABLE.test(username)).map((person) => [person.id, person])).values()].slice(0, MAX_SHOWN) : [];
  const active = Math.min(chosen, people.length - 1);
  // 名字后面接着写了别的字，就不用再说“没找到”
  const nobody = !!query && query.length <= 12 && !people.length && results?.query === query && ![...found.values()].flat().some(({ username }) => query.startsWith(username.toLowerCase()));

  const update = () => {
    const element = area.current;
    const from = composeFrom.current;
    // 选着一段文字时不列。Safari 在拼音选字时，会把那几个字母算成选中的，要除外
    if (!element || (from < 0 && element.selectionStart !== element.selectionEnd)) return setSpot(null);
    const end = element.selectionEnd;
    const before = element.value.slice(0, end);
    const plain = from < 0 ? before : before.slice(0, from) + before.slice(from).replace(SPLITS, "");
    const typed = TYPING.exec(plain);
    if (!typed) return setSpot(null);
    const at = plain.length - typed[1].length - 1;
    if (at === closed) return setSpot(null);
    if (at !== spot?.at || typed[1] !== spot.query) setChosen(0);
    setSpot({ at, end, query: typed[1] });
  };
  const pick = ({ username }: Author) => {
    const element = area.current;
    if (!element || !spot) return;
    const { length } = element.value;
    const put = () => {
      const rest = element.value.slice(spot.end + element.value.length - length);
      const text = `@${username}${rest.startsWith(" ") ? "" : " "}`;
      setSpot(null);
      write(element.value.slice(0, spot.at) + text + rest, spot.at + username.length + 2);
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
  /** 按钮点的：在光标那里放一个 @。 */
  const start = () => {
    const element = area.current;
    if (!element) return;
    const { value, selectionStart: from, selectionEnd: to } = element;
    const lead = from && /[A-Za-z0-9_@/.]/.test(value[from - 1]) ? " @" : "@";
    element.focus();
    write(value.slice(0, from) + lead + value.slice(to), from + lead.length);
    setClosed(-1);
    setChosen(0);
    setSpot({ at: from + lead.length - 1, end: from + lead.length, query: "" });
  };
  /** 返回 true 表示这个键已经用掉了。 */
  const onKeyDown = (event: KeyboardEvent): boolean => {
    if (!spot || !people.length || event.nativeEvent.isComposing || event.metaKey || event.ctrlKey) return false;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) setChosen((active + step + people.length) % people.length);
    else if (event.key === "Enter" || event.key === "Tab") pick(people[active]);
    else if (event.key === "Escape") { setClosed(spot.at); setSpot(null); } else return false;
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
    list: spot && (people.length > 0 || nobody) ? <Suggestions people={people} active={active} query={spot.query} onPick={pick} /> : null,
  };
}

function Suggestions({ people, active, query, onPick }: { people: Author[]; active: number; query: string; onPick: (person: Author) => void }) {
  const t = useDictionary();
  if (!people.length) return <p role="status" className="px-4 pb-2.5 text-sm text-muted">{t.editor.mentionNone(query)}</p>;
  return (
    // 点的时候输入框不能失去光标，不然手机键盘会收起来。iPhone 的 Safari 只认 mousedown
    <ul role="listbox" aria-label={t.editor.mentionList} onMouseDown={(event) => event.preventDefault()} className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pt-0.5 pb-2.5">
      {people.map((person, index) => {
        const name = displayName(person, person.username);
        return (
          <li key={person.id} role="option" aria-selected={index === active} ref={index === active ? (element) => element?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined} onClick={() => onPick(person)}
            className="pop flex h-10 max-w-52 shrink-0 cursor-pointer items-center gap-2 rounded-drop bg-surface pr-4 pl-1.5 text-sm font-semibold transition-colors hover:bg-signal/30 aria-selected:bg-signal/42" style={{ animationDelay: `${index * 25}ms` }}>
            <Avatar src={person.headerUrl} name={name} className="size-7 text-xs" />
            <span className="min-w-0 truncate">{name}</span>
            {name !== person.username && <span className="min-w-0 truncate font-normal text-muted">{person.username}</span>}
          </li>
        );
      })}
    </ul>
  );
}
