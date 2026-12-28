"use client";

import { useState, type FormEvent } from "react";
import { Agreement } from "@/components/auth/agreement";
import { AvatarPicker } from "@/components/auth/avatar-picker";
import { useEntered } from "@/components/auth/place";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { useSubmit } from "@/components/use-submit";
import { joinWithGoogle } from "@/lib/actions/google";
import { attempt } from "@/lib/attempt";
import { avatarUrl } from "@/lib/avatars";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { PROFILE_LIMITS } from "@/lib/profile";
import { hasText } from "@/lib/utils";

const MAX = PROFILE_LIMITS.nickname;
const BLOCKED_WORD = 70037;

export function WelcomeForm({ name, next, popup, avatar: first }: { name: string; next: string; popup: boolean; avatar: number }) {
  const t = useDictionary();
  const entered = useEntered(next);
  const [nickname, setNickname] = useState(name);
  const [avatar, setAvatar] = useState(first);
  const [error, setError] = useState<{ name?: string; form?: string }>({});
  const [pending, run] = useSubmit();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!hasText(nickname.trim())) return setError({ name: t.validation.required });
    setError({});
    run(async () => {
      const result = await attempt(joinWithGoogle({ nickname: nickname.trim(), avatar }));
      if (result.ok) return popup ? location.replace(next) : entered();
      const message = errorText(t, result.code, result.detail);
      setError(result.code === BLOCKED_WORD ? { name: message } : { form: message });
    });
  };
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      <FormError message={error.form} />
      <AvatarPicker src={avatarUrl(avatar)} onChange={setAvatar} />
      <Field id="nickname" label={t.settings.nickname} hint={!error.name && t.settings.nicknameHint} error={error.name}>
        <Input id="nickname" name="nickname" value={nickname} onChange={(event) => setNickname(event.target.value)} maxLength={MAX} autoFocus autoComplete="nickname" aria-invalid={!!error.name} aria-describedby={error.name ? "nickname-error" : "nickname-hint"} />
      </Field>
      <Button type="submit" variant="signal" size="lg" pending={pending} className="w-full">{pending ? t.google.joining : t.google.join}</Button>
      <Agreement />
    </form>
  );
}
