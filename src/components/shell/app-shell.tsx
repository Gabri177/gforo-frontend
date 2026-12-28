import { Suspense, type ReactNode } from "react";
import { GoogleMark, LoginHere } from "@/components/auth/login-here";
import { DailyBricks } from "@/components/brick/daily-bricks";
import { canUseGoogle } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";
import { Header, TabBar } from "./nav";
import { shellWidth } from "./styles";
import { UnreadProvider } from "./unread";

/** 除登录、注册外，所有页面共用的外框。 */
export async function AppShell({ children }: { children: ReactNode }) {
  const t = await getDictionary();
  return (
    <Suspense>
      <UnreadProvider>
        <DailyBricks />
        <LoginHere>
          <a href="#main" className="fixed -top-16 left-3 z-50 rounded-drop bg-ink px-4 py-2 font-semibold text-bg focus:top-3">{t.nav.skip}</a>
          <Suspense><GoogleHere /></Suspense>
          <Header />
          <div className={`${shellWidth} flex-1 pt-4 pb-24 md:pt-5 md:pb-10`}>{children}</div>
          <TabBar />
        </LoginHere>
      </UnreadProvider>
    </Suspense>
  );
}

const GoogleHere = async () => (await canUseGoogle()) && <GoogleMark />;
