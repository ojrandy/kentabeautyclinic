"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatXaf } from "@/lib/utils/money";
import { setDeliveryQuote } from "../server/actions";
import { DeskFailure } from "./desk-failure";
import { useDeskAction } from "./use-desk-action";

export function QuoteForm({
  orderId,
  subtotalXaf,
}: {
  orderId: string;
  subtotalXaf: number;
}) {
  const t = useTranslations("admin.orders.quote");
  const locale = useLocale();
  const [fee, setFee] = useState("");
  const { run, pending, failure, fieldErrors } =
    useDeskAction(setDeliveryQuote);
  const amount = /^\d{1,8}$/.test(fee) ? Number(fee) : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    run({ orderId, feeXaf: fee }, t("done"));
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4" data-quote-form>
      <p className="text-muted">{t("intro")}</p>
      <DeskFailure message={failure} />
      <Input
        label={t("fee")}
        hint={t("hint")}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        value={fee}
        onChange={(event) => setFee(event.target.value.replace(/[^\d]/g, ""))}
        error={fieldErrors.feeXaf}
        className="sm:max-w-xs"
      />
      {amount !== null && amount <= 10_000_000 && (
        <p aria-live="polite" className="font-semibold tabular-nums">
          {t("total", { total: formatXaf(subtotalXaf + amount, locale) })}
        </p>
      )}
      <Button type="submit" loading={pending} className="w-full sm:w-fit">
        {t("submit")}
      </Button>
    </form>
  );
}
