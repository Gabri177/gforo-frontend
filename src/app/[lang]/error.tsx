"use client";

import { CloudOff } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { useDictionary } from "@/lib/i18n/client";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useDictionary();
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12">
      <Empty page pet="asleep" icon={CloudOff} tone={2} title={t.errors.title} action={<Button variant="signal" onClick={retry}>{t.errors.retry}</Button>}>{t.errors.body} {t.errors.unreachable}</Empty>
    </main>
  );
}
