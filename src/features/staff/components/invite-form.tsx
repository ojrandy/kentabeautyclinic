"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { inviteSchema, STAFF_ROLES } from "../schemas";
import { inviteStaff, type SignInLink } from "../server/actions";
import { LinkDialog } from "./link-dialog";
import { useStaffAction } from "./use-staff-action";

export function InviteForm() {
  const t = useTranslations("admin.staff");
  const errors = useTranslations("admin.staff.errors");
  const form = useRef<HTMLFormElement>(null);
  const invite = useStaffAction(inviteStaff);
  const [checked, setChecked] = useState<Record<string, string>>({});
  const [link, setLink] = useState<{ name: string; link: SignInLink } | null>(
    null,
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values = {
      fullName: String(data.get("fullName") ?? ""),
      email: String(data.get("email") ?? ""),
      role: String(data.get("role") ?? "staff"),
    };
    const parsed = inviteSchema.safeParse(values);
    if (!parsed.success) {
      const found: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? "");
        if (field && !(field in found)) found[field] = issue.message;
      }
      setChecked(found);
      return;
    }
    setChecked({});
    invite.run(parsed.data, {
      onDone: (made) => {
        setLink({ name: parsed.data.fullName, link: made });
        form.current?.reset();
      },
    });
  }

  const errorOf = (field: string) =>
    checked[field]
      ? errors(checked[field] as "required" | "tooLong" | "email")
      : invite.fieldError(field);

  return (
    <section
      aria-labelledby="invite-heading"
      className="grid content-start gap-4 rounded-panel border border-line bg-white p-5"
    >
      <h2
        id="invite-heading"
        className="font-display text-xl font-semibold text-forest"
      >
        {t("invite.title")}
      </h2>
      <p className="text-sm text-muted">{t("invite.text")}</p>
      {invite.message && (
        <p role="alert" className="rounded-control bg-danger-soft p-3 font-semibold text-danger">
          {invite.message}
        </p>
      )}
      <form
        ref={form}
        onSubmit={submit}
        noValidate
        className="grid gap-4"
        data-invite-form
      >
        <Input
          name="fullName"
          label={t("invite.fullName")}
          autoComplete="off"
          error={errorOf("fullName")}
        />
        <Input
          name="email"
          type="email"
          label={t("invite.email")}
          hint={t("invite.emailHint")}
          autoComplete="off"
          error={errorOf("email")}
        />
        <Select name="role" label={t("invite.role")} defaultValue="staff">
          {STAFF_ROLES.map((role) => (
            <option key={role} value={role}>
              {t(`roles.${role}`)}
            </option>
          ))}
        </Select>
        <Button type="submit" className="w-fit" loading={invite.pending}>
          {t("invite.submit")}
        </Button>
      </form>
      <LinkDialog
        name={link?.name ?? ""}
        link={link?.link ?? null}
        onClose={() => setLink(null)}
      />
    </section>
  );
}
