"use client";

import { SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/empty-state";
import { PAGE_CLASS } from "@/features/catalogue/components/page-class";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

// A client component: with no params here, a server one would read the locale
// from headers and make every product page dynamic.
/** A product or set that does not exist, or is draft or archived. */
export default function ShopNotFound() {
  const t = useTranslations("shop");
  return (
    <main
      id="main"
      tabIndex={-1}
      data-not-found
      className={cn(PAGE_CLASS, "flex-1 py-12 outline-none")}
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
          <Link href="/shop" className={buttonVariants()}>
            {t("backToShop")}
          </Link>
        }
      />
    </main>
  );
}
