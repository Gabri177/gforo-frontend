import { SearchX } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { getDictionary } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getDictionary();
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12">
      <Empty page pet="looking" icon={SearchX} tone={2} title={t.errors.notFoundTitle} action={<Link href="/" className={buttonStyles({ variant: "signal" })}>{t.errors.home}</Link>}>{t.errors.notFoundBody}</Empty>
    </main>
  );
}
