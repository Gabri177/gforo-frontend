import type { ReactNode } from "react";
import { HotTopics } from "@/components/post/topics";
import { Await } from "@/components/ui/await";
import { HotPosts } from "./hot-posts";

type Props = { children: ReactNode; /** 放在右侧栏最上面的内容 */ aside?: ReactNode; /** 右侧栏里列不列热门话题 */ topics?: boolean };

/** 正文加右侧栏。窄屏时右侧栏排到正文后面。 */
export function Columns({ children, aside, topics = true }: Props) {
  return (
    <div data-columns className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_292px]">
      <main id="main" className="min-w-0">{children}</main>
      <aside className="no-scrollbar min-w-0 space-y-4 lg:sticky lg:top-22 lg:max-h-[calc(100dvh-6.5rem)] lg:self-start lg:overflow-y-auto">
        {aside}
        {topics && <Await><HotTopics /></Await>}
        <HotPosts />
      </aside>
    </div>
  );
}
