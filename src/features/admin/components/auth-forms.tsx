"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { PASSWORD_MIN, type EmailLink } from "../schemas";
import {
  requestPasswordReset,
  setPassword,
  signIn,
  type AuthState,
} from "../server/auth-actions";

type Failure = Extract<AuthState, { ok: false }>;

const failureOf = (state: AuthState) =>
  state && !state.ok ? (state as Failure) : null;

/** The form-level message. Takes focus so screen readers hear it at once. */
function FormFailure({ failure }: { failure: Failure | null }) {
  const t = useTranslations("admin.auth.errors");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), [failure]);
  if (!failure) return null;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      data-auth-failure={failure.code}
      className="flex gap-2 rounded-control bg-danger-soft p-4 font-semibold text-danger outline-none"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
      {t(failure.code)}
    </div>
  );
}

const FIELD_ERRORS = [
  "email",
  "passwordRequired",
  "passwordShort",
  "passwordLong",
  "mismatch",
] as const;
type FieldErrorKey = (typeof FIELD_ERRORS)[number];

function useFieldError(failure: Failure | null) {
  const t = useTranslations("admin.auth.errors");
  return (field: string) => {
    const key = failure?.fieldErrors?.[field];
    if (!key) return undefined;
    const known = FIELD_ERRORS.includes(key as FieldErrorKey);
    return t(known ? (key as FieldErrorKey) : "invalid_input", {
      min: PASSWORD_MIN,
    });
  };
}

export function SignInForm() {
  const t = useTranslations("admin.auth.signIn");
  const [state, action, pending] = useActionState(signIn, null);
  // Controlled, so a refused attempt keeps the address and clears only the password.
  const [email, setEmail] = useState("");
  const failure = failureOf(state);
  const fieldError = useFieldError(failure);

  return (
    <form action={action} noValidate className="grid gap-5">
      <FormFailure failure={failure} />
      <Input
        label={t("email")}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={fieldError("email")}
      />
      <Input
        label={t("password")}
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={fieldError("password")}
      />
      <Button type="submit" loading={pending} className="w-full">
        {t("submit")}
      </Button>
      <Link
        href="/admin/forgot-password"
        className="justify-self-center rounded-control px-2 py-2.5 font-semibold text-leaf underline-offset-4 hover:underline"
      >
        {t("forgot")}
      </Link>
    </form>
  );
}

export function ForgotPasswordForm() {
  const t = useTranslations("admin.auth.forgot");
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  const [email, setEmail] = useState("");
  const failure = failureOf(state);
  const fieldError = useFieldError(failure);

  if (state?.ok) {
    return (
      <div className="grid gap-6">
        <p
          role="status"
          className="flex gap-2 rounded-control bg-mint p-4 font-semibold text-leaf-deep"
        >
          <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
          {t("sent")}
        </p>
        <Link
          href="/admin/sign-in"
          className={buttonVariants({ variant: "secondary" })}
        >
          {t("back")}
        </Link>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="grid gap-5">
      <FormFailure failure={failure} />
      <Input
        label={t("email")}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={fieldError("email")}
      />
      <Button type="submit" loading={pending} className="w-full">
        {t("submit")}
      </Button>
      <Link
        href="/admin/sign-in"
        className="justify-self-center rounded-control px-2 py-2.5 font-semibold text-leaf underline-offset-4 hover:underline"
      >
        {t("back")}
      </Link>
    </form>
  );
}

type SetPasswordFormProps = {
  /** From the email link; absent when changing the password while signed in. */
  link?: EmailLink;
};

export function SetPasswordForm({ link }: SetPasswordFormProps) {
  const t = useTranslations("admin.auth.setPassword");
  const [state, action, pending] = useActionState(setPassword, null);
  const failure = failureOf(state);
  const fieldError = useFieldError(failure);
  // Once the link has signed the person in, retries go without it.
  const sendLink = link && !failure?.linkUsed;

  return (
    <form action={action} noValidate className="grid gap-5">
      <FormFailure failure={failure} />
      {sendLink &&
        ("code" in link ? (
          <input type="hidden" name="code" value={link.code} />
        ) : (
          <>
            <input type="hidden" name="tokenHash" value={link.tokenHash} />
            <input type="hidden" name="type" value={link.type} />
          </>
        ))}
      <Input
        label={t("password")}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN}
        hint={t("passwordHint", { min: PASSWORD_MIN })}
        error={fieldError("password")}
      />
      <Input
        label={t("confirm")}
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        error={fieldError("confirm")}
      />
      <Button type="submit" loading={pending} className="w-full">
        {t("submit")}
      </Button>
      {failure?.code === "link_expired" && (
        <Link
          href="/admin/forgot-password"
          className={buttonVariants({ variant: "secondary" })}
        >
          {t("requestNew")}
        </Link>
      )}
    </form>
  );
}
