/** 网站的服务器启动时跑一次。 */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // 每打开一页，Next 收尾时都会 abort 一次，留下一个没人读过的错误。没读过的错误抓着当时的现场，
  // 几个人同时看时，前后几次访问就这样串成一串，内存只涨不落。读一下 stack，它就变成一段文字，不再抓着了。
  const { abort } = AbortController.prototype;
  AbortController.prototype.abort = function (this: AbortController, ...reason: [unknown?]) {
    abort.apply(this, reason);
    void (this.signal.reason as Error | null | undefined)?.stack;
  };
}
