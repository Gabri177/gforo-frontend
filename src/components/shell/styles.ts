// 单独一个文件，因为服务端组件不能从 "use client" 文件里取常量。
/** 只有图标的圆形按钮。 */
export const iconButtonStyles =
  "grid size-10 shrink-0 place-items-center pebble text-muted transition-colors hover:bg-ink/6 hover:text-ink";
/** 顶部导航和正文对齐用的同一个宽度。 */
export const shellWidth = "mx-auto w-full max-w-[1080px] px-3 sm:px-4 md:px-5";
/** 点开的菜单，和里面的一行。 */
export const menuStyles = "panel sheet z-40 min-w-52 p-1.5 text-ink shadow-lift";
export const menuItemStyles =
  "flex cursor-pointer items-center gap-3 rounded-stream px-3.5 py-2.5 text-[15px] font-medium outline-none data-highlighted:bg-ink/7";
