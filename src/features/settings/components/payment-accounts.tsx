"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  fieldErrors,
  MOBILE_MONEY,
  paymentAccountSchema,
  type MobileMoneyMethod,
} from "../schemas";
import { savePaymentAccount } from "../server/actions";
import type { PaymentAccountRow } from "../server/queries";
import { FormFailure } from "./form-failure";
import { useFieldError, useSettingsAction } from "./use-settings-action";

export function PaymentAccounts({
  accounts,
}: {
  accounts: Record<MobileMoneyMethod, PaymentAccountRow | null>;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {MOBILE_MONEY.map((method) => (
        <AccountCard
          // A save reloads the card with the new version.
          key={`${method}:${accounts[method]?.updatedAt ?? "none"}`}
          method={method}
          account={accounts[method]}
        />
      ))}
    </div>
  );
}

function AccountCard({
  method,
  account,
}: {
  method: MobileMoneyMethod;
  account: PaymentAccountRow | null;
}) {
  const t = useTranslations("admin.settings.payments");
  const locale = useLocale();
  const name = t(`methods.${method}`);
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const save = useSettingsAction(savePaymentAccount);
  const errorOf = useFieldError(fields);
  const headingId = `account-${method}`;

  const status = !account ? (
    <Badge tone="neutral">{t("notSet")}</Badge>
  ) : account.active ? (
    <Badge tone="success">{t("on")}</Badge>
  ) : (
    <Badge tone="warning">{t("off")}</Badge>
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      method,
      number: String(form.get("number") ?? ""),
      accountName: String(form.get("accountName") ?? ""),
      active: form.get("active") === "on",
    };
    const password = String(form.get("password") ?? "");
    const checked = paymentAccountSchema.safeParse(values);
    const found = checked.success ? {} : fieldErrors(checked.error);
    if (!password) found.password = "password";
    setFields(found);
    if (Object.keys(found).length > 0) return;

    save.run(
      { values, password, updatedAt: account?.updatedAt ?? null },
      {
        success: ({ changed }) =>
          changed ? t("saved", { method: name }) : t("unchanged"),
        onFields: setFields,
        onDone: () => setEditing(false),
      },
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      data-payment-account={method}
      className="grid content-start gap-4 rounded-panel border border-line bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id={headingId}
          className="font-display text-xl font-semibold text-forest"
        >
          {name}
        </h2>
        {status}
      </div>

      {!editing && (
        <>
          {account ? (
            <dl className="grid gap-3">
              <div>
                <dt className="text-sm text-muted">{t("number")}</dt>
                <dd className="font-semibold tabular-nums">{account.number}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">{t("accountName")}</dt>
                <dd className="font-semibold">{account.accountName}</dd>
              </div>
              <p className="text-sm text-muted">
                {t("updated", {
                  date: new Intl.DateTimeFormat(locale, {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Africa/Douala",
                  }).format(new Date(account.updatedAt)),
                })}
              </p>
            </dl>
          ) : (
            <p>{t("notSetText", { method: name })}</p>
          )}
          <Button
            variant="secondary"
            className="w-fit"
            aria-label={
              account
                ? t("changeLabel", { method: name })
                : t("addLabel", { method: name })
            }
            onClick={() => setEditing(true)}
          >
            {account ? t("change") : t("add")}
          </Button>
        </>
      )}

      {editing && (
        <form onSubmit={submit} noValidate className="grid gap-4">
          <FormFailure message={save.message} />
          <Input
            name="number"
            label={t("number")}
            hint={t("numberHint")}
            inputMode="tel"
            autoComplete="off"
            defaultValue={account?.number ?? ""}
            error={errorOf("number")}
          />
          <Input
            name="accountName"
            label={t("accountName")}
            hint={t("accountNameHint")}
            autoComplete="off"
            defaultValue={account?.accountName ?? ""}
            error={errorOf("accountName")}
          />
          <Checkbox
            name="active"
            label={t("offer", { method: name })}
            hint={t("offerHint")}
            defaultChecked={account?.active ?? true}
          />
          <Input
            name="password"
            type="password"
            label={t("password")}
            hint={t("passwordHint")}
            autoComplete="current-password"
            error={errorOf("password")}
          />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={save.pending}>
              {t("save", { method: name })}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setFields({});
                save.clear();
              }}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
