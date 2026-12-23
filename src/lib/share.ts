/** 复制一段文字。不是 https 的网站没有 clipboard，退回老办法。 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* 往下试老办法 */ }
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true;
  area.style.cssText = "position:fixed;top:0;opacity:0";
  // 弹出的菜单和窗口会把光标抢回去，所以放在它们里面
  (document.activeElement?.parentElement ?? document.body).append(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

/** 手机上打开系统自带的分享，电脑上直接复制链接。cancelled 是自己点了取消。 */
export async function shareLink(path: string, title: string): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  const url = new URL(path, location.origin).href;
  if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  return (await copyText(url)) ? "copied" : "failed";
}
