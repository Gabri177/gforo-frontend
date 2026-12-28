import type { Metadata } from "next";
import { connection } from "next/server";
import { GoogleDone } from "@/components/auth/google-done";
import { AuthSkeleton } from "@/components/auth/heading";
import { Await } from "@/components/ui/await";
import { readTrip } from "@/lib/api/google";
import { isGoogleNews } from "@/lib/google";
import { getDictionary } from "@/lib/i18n/server";

type Props = PageProps<"/[lang]/auth/google/done">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).google.row, robots: { index: false } };
}

export default function GoogleDonePage(props: Props) {
  return <Await fallback={<AuthSkeleton />}><Done {...props} /></Await>;
}

async function Done({ searchParams }: Props) {
  await connection();
  const [{ news, error }, trip] = await Promise.all([searchParams, readTrip()]);
  return <GoogleDone news={isGoogleNews(news) ? news : null} error={error === "taken" ? "taken" : Number(error) || 0} popup={trip?.way === "popup"} link={trip?.link ?? false} next={trip?.next ?? "/"} email={trip?.email ?? ""} />;
}
