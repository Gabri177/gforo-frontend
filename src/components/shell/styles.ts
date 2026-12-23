// 单独一个文件，因为服务端组件不能从 "use client" 文件里取常量。
/** 只有图标的圆形按钮。 */
export const iconButtonStyles =
  "grid size-10 shrink-0 place-items-center pebble text-muted transition-colors hover:bg-ink/6 hover:text-ink";
/** 顶部导航和正文对齐用的同一个宽度。 */
export const shellWidth = "mx-auto w-full max-w-[1080px] px-3 sm:px-4 md:px-5";
