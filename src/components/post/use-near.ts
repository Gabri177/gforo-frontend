import { useEffect, useRef, useState, type RefObject } from "react";

/** 快要滑到了才是 true，之后一直是。列表里有很多视频时，不用一开始就全去取。 */
export function useNear<T extends Element>(): [RefObject<T | null>, boolean] {
  const target = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !target.current) return;
    const watcher = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNear(true); }, { rootMargin: "500px" });
    watcher.observe(target.current);
    return () => watcher.disconnect();
  }, [near]);
  return [target, near];
}
