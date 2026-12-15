"use client";

import { CloudOff, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/empty-state";
import { PAGE_CLASS } from "@/features/catalogue/components/page-class";
import { useWhatsappUrl } from "@/components/layout/clinic-contact";
import { cn } from "@/lib/utils/cn";

/** The catalogue could not load: say so, offer a retry and WhatsApp. */
export default function ShopError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const t = useTranslations("shop");
  const whatsappUrl = useWhatsappUrl();
  return (
    <main
      id="main"
      tabIndex={-1}
      data-shop-error
      className={cn(PAGE_CLASS, "flex-1 py-12 outline-none")}
    >
      <EmptyState
        icon={<CloudOff />}
        title={
          <span role="heading" aria-level={1}>
            {t("errorTitle")}
          </span>
        }
        description={t("errorText")}
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => retry()}>{t("retry")}</Button>
            <a
              href={whatsappUrl(t("whatsappOrder"))}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "secondary" })}
            >
              <MessageCircle aria-hidden className="size-5" />
              WhatsApp
            </a>
          </div>
        }
      />
    </main>
  );
}
