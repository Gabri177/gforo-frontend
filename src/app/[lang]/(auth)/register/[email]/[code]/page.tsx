import type { Metadata } from "next";
import { MailCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Mark } from "@/components/ui/mark";
import { AuthHeading, AuthSkeleton } from "@/components/auth/heading";
import { Await } from "@/components/ui/await";
import { getDictionary } from "@/lib/i18n/server";
import { ActivateForm } from "@/components/auth/activate-form";

type Props = PageProps<"/[lang]/register/[email]/[code]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).register.activateHeading, robots: { index: false } };
}

/**
 * 激活邮件里的链接，网址格式由后端的 EmailBuilder 决定，改动时两边要一致。
 * 打开链接只填好验证码，点按钮才激活：有些邮箱会先替用户打开链接检查安全，不能让它把验证码用掉。
 */
export default async function ActivatePage({ params }: Props) {
  const t = await getDictionary();
  return (
    <Await fallback={<><AuthHeading mark={<Mark icon={MailCheck} tone={5} className="size-11" />} title={t.register.activateHeading} intro="…" /><AuthSkeleton /></>}>
      <ActivatePanel params={params} />
    </Await>
  );
}

async function ActivatePanel({ params }: Pick<Props, "params">) {
  const [t, { email: rawEmail, code }] = await Promise.all([getDictionary(), params]);
  const email = z.email().max(100).safeParse(decode(rawEmail));
  if (!email.success) notFound();
  return (
    <ActivateForm
      email={email.data}
      code={/^\d{6}$/.test(code) ? code : ""}
      next="/"
      title={t.register.activateHeading}
      intro={t.register.activateIntro(email.data)}
    />
  );
}

/** 动态路由的参数还带着网址编码，“@”会是“%40”。 */
function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}
