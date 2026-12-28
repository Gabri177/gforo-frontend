import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthTabs } from "@/components/auth/auth-tabs";
import { AuthSkeleton } from "@/components/auth/heading";
import { Await } from "@/components/ui/await";
import { newCaptcha } from "@/lib/actions/auth";
import { canUseGoogle, getCurrentUser } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";
import { safeNext } from "@/lib/session";
import { LoginForm } from "@/components/auth/login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).login.heading, robots: { index: false } };
}

export default async function LoginPage({ searchParams }: PageProps<"/[lang]/login">) {
  const t = await getDictionary();
  return (
    <>
      <AuthTabs current="login" intro={t.login.intro} />
      <Await fallback={<AuthSkeleton />}>
        <LoginPanel searchParams={searchParams} />
      </Await>
    </>
  );
}

async function LoginPanel({ searchParams }: Pick<PageProps<"/[lang]/login">, "searchParams">) {
  await connection();
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  const next = safeNext(query.next);
  if (user) redirect(next);
  const [captcha, google] = await Promise.all([newCaptcha(), canUseGoogle()]);
  // Next 会保留离开过的页面。用新验证码的 id 当 key，再次进来就是新表单，不会拿着过期的验证码。
  const initialCaptcha = captcha.ok ? captcha.data : undefined;
  return <LoginForm key={initialCaptcha?.captchaId} next={next} initialCaptcha={initialCaptcha} google={google} />;
}
