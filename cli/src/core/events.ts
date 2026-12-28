type Listener<Args extends unknown[]> = (...args: Args) => void;

/** 最小的订阅：on 返回一个函数，叫一下就不再听。一个听的人出错，不影响别的人。 */
export class Emitter<Events extends { [name: string]: unknown[] }> {
  private readonly heard: { [K in keyof Events]?: Set<Listener<Events[K]>> } = {};

  on<K extends keyof Events>(name: K, listener: Listener<Events[K]>): () => void {
    const set = (this.heard[name] ??= new Set());
    set.add(listener);
    return () => { set.delete(listener); };
  }

  protected emit<K extends keyof Events>(name: K, ...args: Events[K]): void {
    for (const listener of [...(this.heard[name] ?? [])]) {
      try {
        listener(...args);
      } catch (error) {
        queueMicrotask(() => { throw error; });
      }
    }
  }
}
