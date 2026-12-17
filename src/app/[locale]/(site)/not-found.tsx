"use client";

import { Compass, MessageCircle, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/empty-state";
import { Link } from "@/i18n/navigation";

// A client component, like the shop's: with no params here, a server one
// would read the locale from headers and make every page under it dynamic.
/** An address that matches no page on the public site. */
export default function SiteNotFound() {
  const t = useTranslations("pages.notFound");
  return (
    <main
      id="main"
      tabIndex={-1}
      data-not-found
      className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 pb-24 outline-none sm:px-6 lg:px-8"
    >
      <EmptyState
        icon={<Compass />}
        title={
          <span role="heading" aria-level={1}>
            {t("title")}
          </span>
        }
        description={t("text")}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/" className={buttonVariants()}>
              {t("home")}
            </Link>
            <Link
              href="/shop"
              className={buttonVariants({ variant: "secondary" })}
            >
              <ShoppingBag aria-hidden className="size-5" />
              {t("shop")}
            </Link>
            <Link
              href="/contact"
              className={buttonVariants({ variant: "secondary" })}
            >
              <MessageCircle aria-hidden className="size-5" />
              {t("contact")}
            </Link>
          </div>
        }
      />
    </main>
  );
}
