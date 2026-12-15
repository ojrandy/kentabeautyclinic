"use client";

import { SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/empty-state";
import { useWhatsappUrl } from "@/components/layout/clinic-contact";

/** A wrong or unknown order link. It says nothing about any order. */
export default function OrderNotFound() {
  const t = useTranslations("order");
  const whatsappUrl = useWhatsappUrl();
  return (
    <main
      id="main"
      tabIndex={-1}
      data-not-found
      className="mx-auto w-full max-w-3xl flex-1 px-4 pt-12 pb-24 outline-none sm:px-6"
    >
      <EmptyState
        icon={<SearchX />}
        title={
          <span role="heading" aria-level={1}>
            {t("notFoundTitle")}
          </span>
        }
        description={t("notFoundText")}
        action={
          <a
            href={whatsappUrl(t("whatsappHelp"))}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "secondary" })}
          >
            {t("whatsapp")}
          </a>
        }
      />
    </main>
  );
}
