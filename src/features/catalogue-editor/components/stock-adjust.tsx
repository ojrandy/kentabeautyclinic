"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";
import { controlStyles, FieldError, FieldHint } from "@/components/ui/field";
import { cn } from "@/lib/utils/cn";
import { adjustStock } from "../server/actions";
import { useCatalogueAction } from "./use-catalogue-action";

/**
 * Adds to or removes from stock now, outside the main save: an order may have
 * reserved some since the page opened, and a difference keeps both.
 */
export function StockAdjust({
  variantId,
  stock,
}: {
  variantId: string;
  stock: number;
}) {
  const t = useTranslations("admin.catalogue");
  const id = useId();
  const [value, setValue] = useState("");
  const { run, pending, message } = useCatalogueAction(adjustStock);
  const delta = /^-?\d{1,6}$/.test(value.trim()) ? Number(value.trim()) : NaN;

  return (
    <div className="grid gap-1.5" data-stock-adjust>
      <p className="font-semibold tabular-nums" data-stock={stock}>
        {t("editor.stockNow", { count: stock })}
      </p>
      <label htmlFor={id} className="text-sm font-semibold">
        {t("editor.adjust")}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(event) =>
            setValue(event.target.value.replace(/[^\d-]/g, ""))
          }
          aria-describedby={`${id}-hint`}
          className={cn(controlStyles, "w-28")}
        />
        <Button
          variant="secondary"
          loading={pending}
          onClick={() =>
            run(
              { variantId, delta },
              {
                onDone: ({ stock: now }) => {
                  setValue("");
                  showToast({
                    tone: "success",
                    title: t("editor.adjusted", { count: now }),
                  });
                },
              },
            )
          }
        >
          {t("editor.apply")}
        </Button>
      </div>
      <FieldHint id={id}>{t("editor.adjustHint")}</FieldHint>
      {message && <FieldError id={id}>{message}</FieldError>}
    </div>
  );
}
