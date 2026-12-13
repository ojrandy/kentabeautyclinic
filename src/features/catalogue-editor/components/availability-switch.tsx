"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { showToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";
import { setVariantAvailable } from "../server/actions";

/** Puts one size on or off sale at once, from the list. */
export function AvailabilitySwitch({
  variantId,
  available,
  size,
  name,
}: {
  variantId: string;
  available: boolean;
  size: string;
  name: string;
}) {
  const t = useTranslations("admin.catalogue");
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(available);

  function toggle() {
    const next = !shown;
    startTransition(async () => {
      setShown(next);
      const result = await setVariantAvailable({
        variantId,
        available: next,
      }).catch(() => null);
      if (result?.ok) {
        showToast({
          tone: "success",
          title: t("list.switched", {
            size,
            name,
            state: next ? t("list.onSale") : t("list.offSale"),
          }),
        });
      } else {
        showToast({
          tone: "error",
          title: t(
            `errors.${result && !result.ok ? result.code : "server_error"}`,
          ),
        });
      }
    });
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={shown}
      aria-busy={pending || undefined}
      aria-label={t("list.available", { size: `${name}, ${size}` })}
      data-availability={variantId}
      onClick={toggle}
      className="group relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center"
    >
      <span
        aria-hidden
        className={cn(
          "relative h-6 w-11 rounded-full transition-colors duration-fast motion-reduce:transition-none",
          shown ? "bg-leaf" : "bg-edge",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-soft transition-transform duration-fast motion-reduce:transition-none",
            shown && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}
