"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { advanceOrder } from "../server/actions";
import type { OrderStatus, Step } from "../statuses";
import { DeskFailure } from "./desk-failure";
import { useDeskAction } from "./use-desk-action";

/** The order's one next step. It sends the status shown, so a double tap moves once. */
export function NextStep({
  orderId,
  from,
  to,
}: {
  orderId: string;
  from: OrderStatus;
  to: Step;
}) {
  const t = useTranslations("admin.orders");
  const { run, pending, failure } = useDeskAction(advanceOrder);
  return (
    <div className="grid gap-3">
      {to === "confirmed" && (
        <p className="text-muted">{t("advance.confirmedHint")}</p>
      )}
      <DeskFailure message={failure} />
      <Button
        loading={pending}
        className="w-full sm:w-fit"
        data-next-step={to}
        onClick={() =>
          run(
            { orderId, from },
            t("advance.done", { status: t(`statuses.${to}`) }),
          )
        }
      >
        {t(`advance.${to}`)}
      </Button>
    </div>
  );
}
