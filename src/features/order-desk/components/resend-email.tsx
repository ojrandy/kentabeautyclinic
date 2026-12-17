"use client";

import { Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { resendOrderEmail } from "../server/actions";
import { DeskFailure } from "./desk-failure";
import { useDeskAction } from "./use-desk-action";

export function ResendEmail({ emailId }: { emailId: string }) {
  const t = useTranslations("admin.orders.emails");
  const { run, pending, failure } = useDeskAction(resendOrderEmail);

  return (
    <div className="grid gap-2">
      <DeskFailure message={failure} />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={pending}
        className="w-fit"
        onClick={() => run({ emailId }, t("queued"))}
      >
        <Send aria-hidden className="size-4" />
        {pending ? t("resending") : t("resend")}
      </Button>
    </div>
  );
}
