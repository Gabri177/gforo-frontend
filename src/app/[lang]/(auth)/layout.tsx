import { Logo } from "@/components/shell/logo";
import { LangToggle, ThemeToggle } from "@/components/shell/toggles";

/** 登录、注册和找回密码共用的外框：中间一张卡片，别的都不放。卡片从同一个高度开始，切换时页签不会跳。 */
export default function AuthLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <div className="relative isolate flex flex-1 flex-col overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-1 h-[34vh] max-sm:h-[16vh]">
        <svg viewBox="0 0 1440 320" preserveAspectRatio="none" className="absolute inset-0 size-full text-signal"><path fill="currentColor" opacity="0.13" d="M0 96C210 10 400 20 640 92S1130 190 1440 60V320H0Z" /><path fill="currentColor" opacity="0.2" d="M0 190C260 250 470 120 740 158S1200 268 1440 176V320H0Z" /></svg>
      </div>
      <header className="site-header flex items-center gap-1 px-4 py-3 sm:px-8 sm:py-5"><Logo /><div className="flex-1" /><LangToggle /><ThemeToggle /></header>
      <main id="main" className="relative isolate mx-auto w-full max-w-[29rem] px-5 pt-4 pb-16 sm:mt-[5vh] sm:p-9">
        <div aria-hidden className="panel lifted absolute inset-0 -z-1 max-sm:hidden" />
        {children}
      </main>
      <div className="min-h-[8vh] flex-1" />
    </div>
  );
}
