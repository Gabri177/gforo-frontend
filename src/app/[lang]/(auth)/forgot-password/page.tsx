import type { Metadata } from "next";
import { connection } from "next/server";
import { AuthHeading, AuthSkeleton } from "@/components/auth/heading";
import { Await } from "@/components/ui/await";
import { newCaptcha } from "@/lib/actions/auth";
import { getDictionary } from "@/lib/i18n/server";
import { safeNext } from "@/lib/session";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).forgot.heading, robots: { index: false } };
}

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/[lang]/forgot-password">) {
  const t = await getDictionary();
  return (
    <Await fallback={<><AuthHeading title={t.forgot.heading} intro={t.forgot.intro} /><AuthSkeleton /></>}>
      <ForgotPasswordPanel searchParams={searchParams} />
    </Await>
  );
}

async function ForgotPasswordPanel({ searchParams }: Pick<PageProps<"/[lang]/forgot-password">, "searchParams">) {
  await connection();
  const [query, captcha] = await Promise.all([searchParams, newCaptcha()]);
  const initialCaptcha = captcha.ok ? captcha.data : undefined;
  // key 的作用见登录页
  return <ForgotPasswordForm key={initialCaptcha?.captchaId} next={safeNext(query.next)} initialCaptcha={initialCaptcha} />;
}
