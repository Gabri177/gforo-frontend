import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthHeading, AuthSkeleton } from "@/components/auth/heading";
import { WelcomeForm } from "@/components/auth/welcome-form";
import { Await } from "@/components/ui/await";
import { readTrip } from "@/lib/api/google";
import { getCurrentUser } from "@/lib/api/queries";
import { randomAvatar } from "@/lib/avatars";
import { getDictionary } from "@/lib/i18n/server";

const EXPIRED = 70048;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).google.welcome, robots: { index: false } };
}

export default function WelcomePage() {
  return <Await fallback={<AuthSkeleton />}><Welcome /></Await>;
}

/** 第一次用谷歌来的人，起个名字就进来了。 */
async function Welcome() {
  await connection();
  const [t, trip, user] = await Promise.all([getDictionary(), readTrip(), getCurrentUser()]);
  if (user) redirect(trip?.way === "popup" ? "/auth/google/done?news=in" : trip?.next ?? "/");
  if (!trip?.ticket) redirect(`/auth/google/done?error=${EXPIRED}`);
  return (
    <>
      <AuthHeading title={t.google.welcome} intro={t.google.welcomeIntro(trip.email ?? "")} />
      <WelcomeForm key={trip.ticket} name={trip.name ?? ""} next={trip.way === "popup" ? "/auth/google/done?news=in" : trip.next} popup={trip.way === "popup"} avatar={randomAvatar()} />
    </>
  );
}
