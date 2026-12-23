import type { Metadata } from "next";
import { CommunityPage } from "@/components/community/community-page";
import { getDictionary } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.privacy, alternates: { canonical: "/privacy" } };
}

export default function PrivacyPage() {
  return <CommunityPage name="privacy" />;
}
