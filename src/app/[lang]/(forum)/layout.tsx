import { AppShell } from "@/components/shell/app-shell";

export default function ForumLayout({ children }: LayoutProps<"/[lang]">) {
  return <AppShell>{children}</AppShell>;
}
