"use client";

import { AtSign, KeyRound, Mail, Unlink, UserRound } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Heading } from "@/components/ui/heading";
import { GoogleLogo, useGoogle } from "@/components/auth/google";
import { AvatarPicker } from "@/components/auth/avatar-picker";
import { EMAIL_CODE_ERRORS, EmailCodeInput, PasswordInput } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { Area, Field, Input } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { ImageUpload } from "@/components/ui/image-upload";
import { useActionError } from "@/components/use-action-error";
import { useDone } from "@/components/use-done";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { changeEmail, changePassword, changeUsername, saveProfile, sendEmailCode } from "@/lib/actions/account";
import { seeSignedIn, unlinkGoogle } from "@/lib/actions/google";
import { attempt } from "@/lib/attempt";
import { avatarUrl } from "@/lib/avatars";
import { isImageSrc } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { NAME_LENGTH, PROFILE_LIMITS } from "@/lib/profile";
import { hasText } from "@/lib/utils";
import { Mark } from "@/components/ui/mark";

export function ProfileForm(saved: { nickname: string; headerUrl: string; bio: string }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [done, flash] = useDone();
  const schema = useMemo(() => z.object({
    nickname: z.string().trim().refine(hasText, t.validation.required).max(PROFILE_LIMITS.nickname, t.validation.max(PROFILE_LIMITS.nickname)),
    headerUrl: z.string().trim().max(PROFILE_LIMITS.headerUrl, t.validation.max(PROFILE_LIMITS.headerUrl)).refine(isImageSrc, t.files.notImage),
    bio: z.string().trim().max(PROFILE_LIMITS.bio, t.validation.max(PROFILE_LIMITS.bio)),
  }), [t]);
  const { register, control, handleSubmit, setValue, reset, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), defaultValues: saved });
  const [headerUrl, bio] = useWatch({ control, name: ["headerUrl", "bio"] });
  useLeaveWarning(isDirty && !pending);
  const setAvatar = (url: string) => setValue("headerUrl", url, { shouldDirty: true, shouldValidate: true });

  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(saveProfile(values));
    if (!result.ok) return showError(result);
    reset(values);
    flash();
  }));

  return (
    <form onSubmit={submit} noValidate className="panel space-y-5 p-5 sm:p-6">
      <Heading icon={UserRound} tone={7}>{t.settings.profile}</Heading>
      <div>
        <AvatarPicker src={headerUrl.trim()} onChange={(number) => setAvatar(avatarUrl(number))}>
          <ImageUpload label={t.settings.uploadAvatar} square={512} onUploaded={setAvatar} />
        </AvatarPicker>
        {errors.headerUrl && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{errors.headerUrl.message}</p>}
      </div>
      <Field id="nickname" label={t.settings.nickname} hint={!errors.nickname && t.settings.nicknameHint} error={errors.nickname?.message}>
        <Input id="nickname" autoComplete="nickname" aria-invalid={!!errors.nickname} aria-describedby={errors.nickname ? "nickname-error" : "nickname-hint"} {...register("nickname")} />
      </Field>
      <Field id="bio" label={t.settings.bio} error={errors.bio?.message}>
        <Area id="bio" rows={3} placeholder={t.settings.bioHint} aria-invalid={!!errors.bio} aria-describedby={errors.bio && "bio-error"} {...register("bio")} />
        <p aria-hidden className="text-right text-xs text-muted tabular-nums">{bio.trim().length} / {PROFILE_LIMITS.bio}</p>
      </Field>
      <div className="flex justify-end"><span role="status" className="sr-only">{done && t.settings.saved}</span><Button type="submit" variant="signal" pending={pending} done={done && !isDirty} disabled={!isDirty}>{done && !isDirty ? t.settings.saved : t.settings.save}</Button></div>
    </form>
  );
}

/** 登录用的三样东西，平时只显示现状，点“修改”再打开。 */
export function LoginDetails({ usernameDays, emailDays, username, email, hasPassword, googleEmail, google }: { /** 几天能改一次，0 是随时 */ usernameDays: number; emailDays: number; username: string; email: string; /** 用谷歌来的人，一开始没有密码 */ hasPassword: boolean; googleEmail: string | null; /** 后台打开了谷歌登录 */ google: boolean }) {
  const t = useDictionary();
  const [open, setOpen] = useState<"username" | "password" | "email" | null>(null);
  const close = () => setOpen(null);
  const rows = [
    { key: "username", label: t.login.username, value: username, icon: AtSign, tone: 3 },
    { key: "password", label: t.login.password, value: hasPassword ? "••••••••" : t.google.noPassword, icon: KeyRound, tone: 6 },
    { key: "email", label: t.register.email, value: email, icon: Mail, tone: 1 },
  ] as const;
  const shownRow = rows.find(({ key }) => key === open) ?? rows[0];
  const forms = {
    username: { title: t.settings.username, form: <UsernameForm current={username} days={usernameDays} onDone={close} /> },
    password: { title: hasPassword ? t.settings.password : t.google.setPassword, form: <PasswordForm hasPassword={hasPassword} onDone={close} /> },
    email: { title: t.settings.email, form: <EmailForm current={email} days={emailDays} onDone={close} /> },
  };
  return (
    <>
      <ul className="panel p-2">
        {rows.map(({ key, label, value, icon, tone }) => (
          <li key={key} className="flex items-center gap-3.5 px-3 py-3 sm:px-4">
            <Mark icon={icon} tone={tone} />
            <div className="min-w-0 flex-1"><p className="text-sm text-muted">{label}</p><p className="truncate font-medium" title={key === "password" ? undefined : value}>{value}</p></div>
            <Button size="sm" aria-label={forms[key].title} onClick={() => setOpen(key)}>{key === "password" && !hasPassword ? t.google.set : t.settings.change}</Button>
          </li>
        ))}
        {(google || googleEmail) && <GoogleRow email={googleEmail} hasPassword={hasPassword} canLink={google} onSetPassword={() => setOpen("password")} />}
      </ul>
      <Modal open={open !== null} onOpenChange={(next) => !next && close()} title={open ? forms[open].title : ""} icon={shownRow.icon} tone={shownRow.tone} className="max-w-md">{open && forms[open].form}</Modal>
    </>
  );
}

function FormShell({ onSubmit, pending, action, disabled, children }: { onSubmit: () => void; pending: boolean; action: string; disabled?: boolean; children: ReactNode }) {
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(); }} noValidate className="space-y-5">
      {children}
      <Button type="submit" variant="signal" size="lg" className="w-full" pending={pending} disabled={disabled}>{action}</Button>
    </form>
  );
}

const [MIN, MAX] = NAME_LENGTH;

/** 连上谷歌以后，密码和谷歌都能登录。没有密码的人要先设一个才能断开，不然就进不来了。 */
function GoogleRow({ email, hasPassword, canLink, onSetPassword }: { email: string | null; hasPassword: boolean; canLink: boolean; onSetPassword: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [leaving, setLeaving] = useState(false);
  const { waiting, start } = useGoogle({
    link: true,
    onNews: (news) => { if (news === "linked") run(async () => { await attempt(seeSignedIn()); toast.success(t.google.linked); }); },
  });
  const unlink = () => run(async () => {
    const result = await attempt(unlinkGoogle());
    setLeaving(false);
    if (!result.ok) return showError(result);
    toast.success(t.google.unlinked);
  });
  return (
    <li className="flex items-center gap-3.5 px-3 py-3 sm:px-4">
      <span className="pebble grid size-10 shrink-0 place-items-center bg-raised"><GoogleLogo /></span>
      <div className="min-w-0 flex-1"><p className="text-sm text-muted">{t.google.row}</p><p className="truncate font-medium" title={email ?? undefined}>{email ?? t.google.notLinked}</p></div>
      {email
        ? <Button size="sm" onClick={() => (hasPassword ? setLeaving(true) : onSetPassword())} aria-label={t.google.unlinkTitle}>{t.google.unlink}</Button>
        : canLink && <Button size="sm" pending={pending} onClick={() => start(() => "/settings")} aria-label={`${t.google.link}: ${t.google.row}`}>{waiting ? t.google.linking : t.google.link}</Button>}
      <ConfirmDialog open={leaving} onOpenChange={setLeaving} pending={pending} onConfirm={unlink} icon={Unlink} title={t.google.unlinkTitle} body={t.google.unlinkBody} action={t.google.unlink} />
    </li>
  );
}

function PasswordForm({ hasPassword, onDone }: { hasPassword: boolean; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => {
    const length = t.validation.length(MIN, MAX);
    return z.object({ oldPassword: hasPassword ? z.string().min(1, t.validation.required) : z.string(), newPassword: z.string().min(MIN, length).max(MAX, length) })
      .refine(({ oldPassword, newPassword }) => oldPassword !== newPassword, { path: ["newPassword"], message: t.settings.samePassword });
  }, [t, hasPassword]);
  const { register, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { oldPassword: "", newPassword: "" } });
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(changePassword(values));
    if (result.ok) { toast.success(hasPassword ? t.settings.passwordSaved : t.google.passwordSet); return onDone(); }
    // 旧密码长度不对时，后端不比对就直接说格式不对
    if (result.code === 40013 || (result.code === 40018 && !result.session)) setError("oldPassword", { message: t.settings.oldWrong }, { shouldFocus: true });
    else showError(result);
  }));
  return (
    <FormShell onSubmit={submit} pending={pending} action={hasPassword ? t.settings.password : t.google.setPassword}>
      {hasPassword ? <Field id="old-password" label={t.settings.oldPassword} error={errors.oldPassword?.message}>
        <PasswordInput id="old-password" autoComplete="current-password" aria-invalid={!!errors.oldPassword} aria-describedby={errors.oldPassword && "old-password-error"} {...register("oldPassword")} />
      </Field> : <p className="text-muted">{t.google.setPasswordIntro}</p>}
      <Field id="new-password" label={t.settings.newPassword} hint={!errors.newPassword && t.register.passwordHint} error={errors.newPassword?.message}>
        <PasswordInput id="new-password" autoComplete="new-password" aria-invalid={!!errors.newPassword} aria-describedby={errors.newPassword ? "new-password-error" : "new-password-hint"} {...register("newPassword")} />
      </Field>
    </FormShell>
  );
}

function UsernameForm({ current, days, onDone }: { current: string; days: number; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => {
    const length = t.validation.length(MIN, MAX);
    return z.object({ username: z.string().trim().refine(hasText, t.validation.required).min(MIN, length).max(MAX, length) });
  }, [t]);
  const { register, control, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { username: current } });
  const username = useWatch({ control, name: "username" });
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(changeUsername(values.username));
    if (result.ok) { toast.success(t.settings.usernameSaved); return onDone(); }
    // 重名时后端有时查得出来，有时要等数据库拒绝，后一种给的是 40007
    const message = result.code === 40007 ? t.settings.usernameTaken : [40022, 40037, 40038].includes(result.code) ? errorText(t, result.code) : null;
    if (message) setError("username", { message }, { shouldFocus: true });
    else showError(result);
  }));
  return (
    <FormShell onSubmit={submit} pending={pending} action={t.settings.save} disabled={username.trim() === current}>
      <Field id="new-username" label={t.login.username} hint={!errors.username && t.settings.usernameHint(days)} error={errors.username?.message}>
        <Input id="new-username" autoComplete="username" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.username} aria-describedby={errors.username ? "new-username-error" : "new-username-hint"} {...register("username")} />
      </Field>
    </FormShell>
  );
}

function EmailForm({ current, days, onDone }: { current: string; days: number; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [sentTo, setSentTo] = useState("");
  const schema = useMemo(() => z.object({
    email: z.string().trim().pipe(z.email(t.validation.email)),
    code: z.string().trim().refine((code) => !sentTo || /^\d{6}$/.test(code), t.validation.emailCode),
  }), [t, sentTo]);
  const { register, control, handleSubmit, setError, setFocus, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", code: "" } });
  const email = useWatch({ control, name: "email" }).trim();
  // 发出验证码后又改了邮箱，就要重新发
  const confirming = sentTo !== "" && sentTo === email;
  const submit = handleSubmit((values) => run(async () => {
    if (!confirming) {
      const result = await attempt(sendEmailCode(values.email));
      if (!result.ok) return result.code === 40018 || result.code === 40036 || result.code === 40039 ? setError("email", { message: errorText(t, result.code) }, { shouldFocus: true }) : showError(result);
      setSentTo(values.email);
      toast.success(t.settings.codeSent(values.email));
      setTimeout(() => setFocus("code"));
      return;
    }
    const result = await attempt(changeEmail(values));
    if (result.ok) { toast.success(t.settings.emailSaved); return onDone(); }
    if (EMAIL_CODE_ERRORS.includes(result.code)) setError("code", { message: errorText(t, result.code) }, { shouldFocus: true });
    else showError(result);
  }));
  return (
    <FormShell onSubmit={submit} pending={pending} action={confirming ? t.settings.confirmEmail : t.settings.sendCode}>
      <p className="text-sm text-muted wrap-anywhere">{t.settings.emailNow(current)}</p>
      <Field id="new-email" label={t.settings.email} hint={!errors.email && t.settings.emailHint(days)} error={errors.email?.message}>
        <Input id="new-email" type="email" autoComplete="email" aria-invalid={!!errors.email} aria-describedby={errors.email ? "new-email-error" : "new-email-hint"} {...register("email")} />
      </Field>
      {confirming && (
        <Field id="email-code" label={t.register.code} hint={!errors.code && t.register.codeHint} error={errors.code?.message}>
          <EmailCodeInput id="email-code" aria-invalid={!!errors.code} aria-describedby={errors.code ? "email-code-error" : "email-code-hint"} {...register("code")} />
        </Field>
      )}
    </FormShell>
  );
}
