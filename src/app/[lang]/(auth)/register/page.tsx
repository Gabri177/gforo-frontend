import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthTabs } from "@/components/auth/auth-tabs";
import { AuthSkeleton } from "@/components/auth/heading";
import { Await } from "@/components/ui/await";
import { newCaptcha } from "@/lib/actions/auth";
import { canUseGoogle, getCurrentUser } from "@/lib/api/queries";
import { randomAvatar } from "@/lib/avatars";
import { getDictionary } from "@/lib/i18n/server";
import { safeNext } from "@/lib/session";
import { RegisterForm } from "@/components/auth/register-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).register.heading, robots: { index: false } };
}

export default async function RegisterPage({ searchParams }: PageProps<"/[lang]/register">) {
  const t = await getDictionary();
  return (
    <Await fallback={<><AuthTabs current="register" intro={t.register.intro} /><AuthSkeleton /></>}>
      <RegisterPanel searchParams={searchParams} />
    </Await>
  );
}

async function RegisterPanel({ searchParams }: Pick<PageProps<"/[lang]/register">, "searchParams">) {
  await connection();
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  const next = safeNext(query.next);
  if (user) redirect(next);
  const [captcha, google] = await Promise.all([newCaptcha(), canUseGoogle()]);
  const initialCaptcha = captcha.ok ? captcha.data : undefined;
  // key 的作用见登录页
  return <RegisterForm key={initialCaptcha?.captchaId} next={next} initialCaptcha={initialCaptcha} google={google} initialAvatar={randomAvatar()} />;
}
