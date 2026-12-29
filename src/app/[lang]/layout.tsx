import type { Metadata, Viewport } from "next";
import { Gabarito, Onest, Overpass_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { CommunityHere } from "@/components/community/community-here";
import { PageCurrent } from "@/components/shell/page-current";
import { LiquidFilters, ResultDrop } from "@/components/ui/liquid";
import { PressFeedback } from "@/components/ui/press";
import { LangProvider } from "@/lib/i18n/client";
import { LANGS } from "@/lib/i18n/dictionaries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { siteOrigin } from "@/lib/site";
import { HOUR_SCRIPT } from "@/lib/town/hour";
import "../globals.css";

// Onest 写正文，Gabarito 圆润厚实，用来写标志、大标题和楼层号。
const onest = Onest({ variable: "--font-onest", subsets: ["latin"] });
const gabarito = Gabarito({ variable: "--font-gabarito", subsets: ["latin"], adjustFontFallback: false });
const overpassMono = Overpass_Mono({ variable: "--font-overpass-mono", subsets: ["latin"], preload: false });

// 首次绘制前就定好深浅色，避免闪一下。
const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("gf_theme")}catch(e){}if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})()`;

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, origin] = await Promise.all([getDictionary(), siteOrigin()]);
  return {
    metadataBase: new URL(origin ?? "http://localhost:3000"),
    title: { default: `${t.site.name} · ${t.site.tagline}`, template: `%s · ${t.site.name}` },
    description: t.site.tagline,
    openGraph: { siteName: t.site.name, type: "website", images: ["/og.png"] },
    twitter: { card: "summary_large_image" },
    manifest: "/manifest.webmanifest",
    icons: { icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" }], apple: "/icons/apple.png" },
    appleWebApp: { title: t.site.name },
    // 不然 Safari 会把回复里的一串数字当成电话号码
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f4f4f1" }, { media: "(prefers-color-scheme: dark)", color: "#0f100e" }],
  viewportFit: "cover",
  // 安卓弹出键盘时缩小页面，贴在底部的回复框才不会被挡住
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const lang = await getLang();
  const t = await getDictionary();
  return (
    <html lang={t.htmlLang} suppressHydrationWarning className={`${onest.variable} ${gabarito.variable} ${overpassMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + HOUR_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col antialiased">
        <LiquidFilters />
        <LangProvider lang={lang}><CommunityHere>{children}</CommunityHere></LangProvider>
        <PressFeedback />
        <PageCurrent />
        <Toaster
          position="top-center"
          // 落在顶栏下面，不挡住搜索、消息和发帖
          offset={{ top: 76 }}
          mobileOffset={{ top: 66, left: 12, right: 12 }}
          icons={{ success: <ResultDrop />, error: <ResultDrop failed /> }}
          toastOptions={{ style: { background: "transparent", color: "var(--bg)", border: "0", gap: "12px", fontFamily: "var(--font-sans)", fontSize: "15px" }, actionButtonStyle: { background: "var(--signal)", color: "var(--on-signal)", fontWeight: 700, height: "30px", paddingInline: "12px" } }}
        />
      </body>
    </html>
  );
}
