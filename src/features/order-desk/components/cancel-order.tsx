"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cancelOrder } from "../server/actions";
import { DeskFailure } from "./desk-failure";
import { useDeskAction } from "./use-desk-action";

export function CancelOrder({
  orderId,
  number,
}: {
  orderId: string;
  number: string;
}) {
  const t = useTranslations("admin.orders.cancel");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { run, pending, failure, fieldErrors } = useDeskAction(cancelOrder);

  return (
    <>
      <Button
        variant="ghost"
        className="w-full text-danger sm:w-fit"
        onClick={() => setOpen(true)}
      >
        {t("open")}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        dismissible={!pending}
        title={t("title", { number })}
        description={t("body")}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              {t("keep")}
            </Button>
            <Button
              variant="danger"
              loading={pending}
              onClick={() =>
                run({ orderId, reason }, t("done"), () => setOpen(false))
              }
            >
              {t("confirm")}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <DeskFailure message={failure} />
          <Textarea
            label={t("reason")}
            hint={t("reasonHint")}
            optional
            rows={3}
            maxLength={1000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            error={fieldErrors.reason}
          />
        </div>
      </Dialog>
    </>
  );
}
